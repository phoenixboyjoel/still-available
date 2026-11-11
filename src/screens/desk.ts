import { drawFace } from '../art/faces.ts';
import { C } from '../art/palette.ts';
import { ITEMS } from '../content/items.ts';
import { AMBIENT, Batch, FLAT, RELIEF } from '../render/batch.ts';
import type { PixelRenderer } from '../render/pixel-renderer.ts';
import { act, clockText, dayOver, nextDay, openThread, optionsFor } from '../sim/game.ts';
import { DAY_NAMES, TICKS_PER_DAY } from '../sim/types.ts';
import type { GameState, Person, TacticOption, Thread } from '../sim/types.ts';
import { Ui, wrap } from '../ui/ui.ts';

const LEFT = { x: 6, w: 84 };
const MID = { x: 96, w: 254 };
const RIGHT = { x: 356, w: 118 };
const CHAT_CHARS = 36;
/** Seconds the other side "types" before their reply shows. Flavour only; game time is in the sim. */
const REPLY_DELAY = 0.9;

interface Compose { thread: number; option: TacticOption; typed: number }

/** The whole first-build screen: status column, fake browser, portrait monitor, thread tabs. */
export class DeskScreen {
  private tab: 'feed' | 'chat' = 'feed';
  private activeThread: number | null = null;
  private compose: Compose | null = null;
  /** How many log lines of each thread are visible yet, and when the next ones land. */
  private shown = new Map<number, number>();
  private revealAt = 0;
  private time = 0;

  constructor(private state: GameState, private ui: Ui, private batch: Batch, private renderer: PixelRenderer) {}

  /** For the debug hook and bots. */
  get view() { return { tab: this.tab, activeThread: this.activeThread, composing: this.compose !== null }; }

  private thread(): Thread | null {
    return this.state.threads.find((t) => t.id === this.activeThread) ?? null;
  }

  private faceSprite(p: Person): string {
    const name = `face:${p.face}`;
    if (!this.batch.atlas.has(name)) this.batch.atlas.add(name, drawFace(p.face));
    return name;
  }

  private itemSprite(itemId: string): string {
    return ITEMS[itemId].art;
  }

  update(dt: number): void {
    this.time += dt;
    const ui = this.ui;
    const b = this.batch;
    ui.hint = '';

    // Reveal queued replies once the "typing" pause is over.
    const t = this.thread();
    if (t && (this.shown.get(t.id) ?? 0) < t.log.length && this.time >= this.revealAt) {
      this.shown.set(t.id, t.log.length);
      if (t.outcome === 'blocked') this.renderer.flash = 1;
    }

    this.handleTyping();

    b.begin();
    b.setLights(0.74, [
      { x: 40, y: -30, z: 120, radius: 560, power: 0.55 },  // desk lamp, top-left
      { x: 415, y: 62, z: 40, radius: 130, power: 0.45 },   // portrait monitor glow
      { x: 223, y: 300, z: 60, radius: 160, power: 0.2 },   // bounce from the desk
    ]);
    b.rect(0, 0, 480, 270, C.teal1);
    b.rect(2, 2, 476, 266, C.teal0);
    b.rect(3, 3, 474, 264, C.teal1);

    this.drawStatus();
    this.drawBrowser();
    this.drawTabs();
    this.drawPortrait();
  }

  private handleTyping(): void {
    const c = this.compose;
    if (!c) return;
    const inp = this.ui.input;
    let strokes = inp.keys.filter((k) => k.length === 1 || k === 'Enter' || k === ' ').length;
    if (inp.keys.includes('Escape')) { this.compose = null; return; }
    // Clicking the message box types too, so the game is playable with a mouse alone.
    if (inp.clicked && this.ui.over(MID.x + 4, 184, MID.w - 8, 44)) strokes += 3;
    if (strokes === 0) return;
    c.typed = Math.min(c.option.line.length, c.typed + strokes * 3);
    if (c.typed >= c.option.line.length) {
      const before = this.thread()?.log.length ?? 0;
      act(this.state, c.thread, c.option.tactic);
      this.shown.set(c.thread, before + 1); // your line shows now, theirs after the pause
      this.revealAt = this.time + REPLY_DELAY;
      this.compose = null;
    }
  }

  private drawStatus(): void {
    const { ui, state } = this;
    const x = LEFT.x, w = LEFT.w;
    ui.redPanel(x, 6, 40, 28);
    ui.labelCentre('DAY', x, 40, 10, C.yellow);
    ui.labelCentre(DAY_NAMES[state.day % 7], x, 40, 21, C.cream);
    ui.redPanel(x + 44, 6, 40, 28);
    ui.labelCentre('WEEK', x + 44, 40, 10, C.yellow);
    ui.labelCentre(String(Math.floor(state.day / 7) + 1), x + 44, 40, 21, C.cream);

    ui.lcd(x, 38, w, 26);
    ui.labelCentre(clockText(state.tick), x, w, 44, C.plum1, 2);
    // Day progress: one notch per hour.
    const used = Math.min(1, state.tick / TICKS_PER_DAY);
    this.batch.rect(x + 3, 60, w - 6, 2, C.teal1, FLAT);
    this.batch.rect(x + 3, 60, Math.round((w - 6) * used), 2, C.red2, FLAT);

    ui.lcd(x, 68, w, 16);
    ui.label('CASH', x + 4, 73, C.teal0);
    ui.labelRight(`$${state.cash}`, x + w - 4, 73, C.plum1);
    ui.lcd(x, 87, w, 16, C.lcd);
    ui.label('RENT', x + 4, 92, C.red1);
    ui.labelRight(`$${state.rent}`, x + w - 4, 92, C.red0);

    // Relic slots: empty until step 6.
    for (let i = 0; i < 4; i++) {
      const sx = x + (i % 2) * 43, sy = 108 + Math.floor(i / 2) * 43;
      ui.panel(sx, sy, 41, 41, C.red0, C.red1, C.plum2);
      ui.panel(sx + 13, sy + 13, 15, 15, C.plum2, C.plum3, C.plum1);
      if (ui.over(sx, sy, 41, 41)) ui.hint = 'Relic slot. Empty for now.';
    }

    ui.lcd(x, 196, w, 68);
    ui.label('STOCK', x + 4, 200, C.teal0);
    if (state.inventory.length === 0) ui.label('nothing yet', x + 4, 212, C.teal1);
    state.inventory.slice(-2).forEach((it, i) => {
      ui.label(ITEMS[it.itemId].name.slice(0, 12), x + 4, 212 + i * 22, C.plum1);
      ui.label(`paid $${it.paid}`, x + 4, 222 + i * 22, C.teal0);
    });
    if (state.inventory.length > 2) ui.labelRight(`+${state.inventory.length - 2}`, x + w - 4, 200, C.teal0);
  }

  private drawBrowser(): void {
    const { ui, batch: b } = this;
    const x = MID.x, w = MID.w;
    ui.panel(x, 6, w, 228, C.red1, C.red3, C.red0);
    // Title bar and address field.
    b.rect(x + 3, 9, w - 6, 13, C.red0);
    ui.label('PALBOOK BAZAAR', x + 6, 12, C.orange);
    ui.lcd(x + 96, 10, w - 102, 11, C.cream);
    ui.label(this.tab === 'feed' ? 'palbook.biz/bazaar' : 'palbook.biz/inbox', x + 100, 12, C.grey0);
    // Page.
    b.rect(x + 3, 23, w - 6, 208, C.black);
    b.rect(x + 4, 24, w - 8, 206, C.lcd);

    if (dayOver(this.state)) { this.drawDayOver(); return; }
    if (this.tab === 'feed') this.drawFeed();
    else this.drawChat();
  }

  private drawDayOver(): void {
    const { ui } = this;
    ui.labelCentre('22:00', MID.x, MID.w, 80, C.plum1, 2);
    ui.labelCentre('The day is over.', MID.x, MID.w, 106, C.teal0);
    ui.labelCentre('Open chats go cold overnight.', MID.x, MID.w, 118, C.teal1);
    if (ui.button(MID.x + 87, 140, 80, 16, 'SLEEP')) {
      nextDay(this.state);
      this.tab = 'feed';
      this.activeThread = null;
      this.compose = null;
    }
  }

  private drawFeed(): void {
    const { ui, batch: b, state } = this;
    const x = MID.x + 8;
    ui.label('TODAY NEAR YOU', x, 28, C.teal0);
    state.listings.forEach((l, i) => {
      const y = 40 + i * 62;
      const item = ITEMS[l.itemId];
      ui.panel(x, y, MID.w - 16, 58, C.cream, C.cream, C.teal2);
      ui.lcd(x + 4, y + 4, 40, 40, C.teal2);
      b.sprite(this.itemSprite(l.itemId), x + 8, y + 8, RELIEF);
      ui.label(item.name.toUpperCase(), x + 50, y + 5, C.plum1);
      ui.labelRight(`$${l.person.ask}`, x + MID.w - 22, y + 5, C.red1);
      wrap(l.blurb, 30).slice(0, 2).forEach((line, j) => ui.label(line, x + 50, y + 17 + j * 10, C.teal0));
      ui.label(l.person.name, x + 50, y + 44, C.grey0);
      ui.label(`SIZE ${item.size}`, x + 4, y + 47, C.teal1);
      const th = state.threads.find((t) => t.id === l.threadId);
      const text = th ? (th.outcome === 'open' ? 'OPEN CHAT' : th.outcome.toUpperCase()) : 'MESSAGE';
      const hint = th ? 'Go back to this conversation.' : 'Ask if it is still available. Costs 15 minutes.';
      if (ui.button(x + MID.w - 86, y + 40, 66, 14, text, true, hint)) {
        const thread = openThread(state, l.id);
        if (thread) {
          if (!this.shown.has(thread.id)) { this.shown.set(thread.id, 1); this.revealAt = this.time + REPLY_DELAY; }
          this.activeThread = thread.id;
          this.tab = 'chat';
        }
      }
    });
  }

  private drawChat(): void {
    const { ui, batch: b, state } = this;
    const t = this.thread();
    const x = MID.x + 6, w = MID.w - 12;
    if (!t) { ui.labelCentre('No conversation open.', MID.x, MID.w, 100, C.teal1); return; }
    const p = t.person;

    // Header.
    b.rect(x - 2, 24, w + 4, 14, C.teal2);
    ui.label(p.name, x + 2, 28, C.cream);
    ui.labelRight(`${ITEMS[t.itemId].name}  $${p.price}`, x + w - 2, 28, C.cream);

    // Log, drawn bottom-up so the newest line is always visible.
    const visible = t.log.slice(0, this.shown.get(t.id) ?? t.log.length);
    const waiting = visible.length < t.log.length;
    let y = 172;
    if (waiting) {
      const dots = '.'.repeat(1 + (Math.floor(this.time * 4) % 3));
      b.rect(x, y - 12, 30, 11, C.teal3);
      ui.label(dots, x + 4, y - 11, C.teal0);
      y -= 14;
    }
    for (let i = visible.length - 1; i >= 0 && y > 46; i--) {
      const m = visible[i];
      const lines = wrap(m.text, m.from === 'system' ? 38 : CHAT_CHARS - 4);
      const bh = lines.length * 9 + 4;
      const bw = Math.max(...lines.map((l) => l.length)) * 6 + 8;
      y -= bh + 2;
      if (y < 40) break;
      if (m.from === 'system') {
        lines.forEach((l, j) => ui.labelCentre(l, x, w, y + 2 + j * 9, C.red1));
        continue;
      }
      const bx = m.from === 'you' ? x + w - bw : x;
      b.rect(bx, y, bw, bh, C.black);
      b.rect(bx + 1, y + 1, bw - 2, bh - 2, m.from === 'you' ? C.teal2 : C.cream);
      lines.forEach((l, j) => ui.label(l, bx + 4, y + 3 + j * 9, m.from === 'you' ? C.cream : C.plum1));
    }

    // Reply area.
    b.rect(x - 2, 176, w + 4, 54, C.teal2);
    if (t.outcome !== 'open' && !waiting) {
      const note = { deal: 'DEAL DONE', ghosted: 'GHOSTED', blocked: 'BLOCKED', walked: 'YOU WALKED', open: '' }[t.outcome];
      ui.labelCentre(note, x, w, 188, t.outcome === 'deal' ? C.yellow : C.cream, 2);
      if (ui.button(x + w / 2 - 40, 210, 80, 14, 'BACK TO FEED')) this.tab = 'feed';
      return;
    }
    if (this.compose) {
      const c = this.compose;
      ui.lcd(x, 184, w, 44, C.cream);
      const typed = c.option.line.slice(0, c.typed);
      const caret = Math.floor(this.time * 3) % 2 === 0 ? '_' : ' ';
      wrap(typed + caret, CHAT_CHARS + 2).slice(0, 3).forEach((l, j) => ui.label(l, x + 4, 188 + j * 9, C.plum1));
      ui.label('MASH KEYS TO TYPE  -  ESC CANCELS', x + 4, 217, C.teal2);
      return;
    }
    if (waiting) { ui.labelCentre(`${p.name} is typing`, x, w, 198, C.cream); return; }
    const opts = optionsFor(state, t);
    opts.forEach((o, i) => {
      const col = i % 4, row = Math.floor(i / 4);
      const bw = 58, bx = x + col * (bw + 2), by = 180 + row * 17;
      const short = { lowball: 'LOW', fair: 'FAIR', split: 'SPLIT' }[o.tactic as string];
      const text = short && o.offer !== null ? `${short} $${o.offer}` : o.label;
      const hint = o.enabled ? `"${o.line}"` : `Not now: ${o.why}.`;
      if (ui.button(bx, by, bw, 15, text.slice(0, 9), o.enabled, hint)) this.compose = { thread: t.id, option: o, typed: 0 };
    });
    ui.label('Pick a reply. Each one costs 15 minutes.', x + 2, 218, C.cream);
  }

  private drawTabs(): void {
    const { ui, state } = this;
    const y = 238;
    if (ui.button(MID.x, y, 44, 26, 'FEED', true, 'Listings near you.')) { this.tab = 'feed'; this.compose = null; }
    state.threads.slice(-4).forEach((t, i) => {
      const x = MID.x + 48 + i * 52;
      const active = this.tab === 'chat' && this.activeThread === t.id;
      ui.panel(x, y, 50, 26, active ? C.red2 : C.red0, active ? C.red3 : C.red1, C.plum2);
      ui.label(t.person.name.slice(0, 7), x + 4, y + 4, C.cream);
      const tag = { open: `$${t.person.price}`, deal: 'DEAL', ghosted: 'GHOST', blocked: 'BLOCK', walked: 'LEFT' }[t.outcome];
      ui.label(tag, x + 4, y + 15, t.outcome === 'open' ? C.yellow : C.grey1);
      if (ui.over(x, y, 50, 26)) {
        ui.hint = `Chat with ${t.person.name}.`;
        if (ui.input.clicked) { this.activeThread = t.id; this.tab = 'chat'; this.compose = null; }
      }
    });
  }

  private drawPortrait(): void {
    const { ui, batch: b } = this;
    const x = RIGHT.x, w = RIGHT.w;
    const t = this.tab === 'chat' ? this.thread() : null;
    ui.redPanel(x, 6, w, 14);
    ui.labelCentre(t ? t.person.name.toUpperCase() : 'NO SIGNAL', x, w, 10, C.cream);

    ui.redPanel(x, 23, w, 84);
    ui.gauge(x + 5, 29, 9, 72, t ? (t.person.mood + 3) / 6 : 0, C.orange);
    ui.gauge(x + w - 14, 29, 9, 72, t ? t.person.patience / 7 : 0, C.lcd);
    b.rect(x + 22, 29, 74, 72, C.black);
    if (t) {
      b.sprite(this.faceSprite(t.person), x + 27, 33, RELIEF);
      if (t.outcome === 'blocked' || t.outcome === 'ghosted') {
        // Signal lost: static bars over the face.
        for (let i = 0; i < 64; i += 4) if ((i * 7 + Math.floor(this.time * 12)) % 3 === 0) b.rect(x + 27, 33 + i, 64, 2, C.teal0, FLAT);
      }
    } else {
      b.rect(x + 27, 33, 64, 64, C.teal0, AMBIENT);
      for (let i = 0; i < 64; i += 3) b.rect(x + 27, 33 + i, 64, 1, C.teal1, FLAT);
    }
    if (ui.over(x + 3, 27, 13, 76)) ui.hint = 'MOOD. Empty means they are done with you.';
    if (ui.over(x + w - 16, 27, 13, 76)) ui.hint = 'PATIENCE. Messages left before they stop replying.';

    // Item card.
    ui.lcd(x, 110, w, 44, C.lcd);
    if (t) {
      b.sprite(this.itemSprite(t.itemId), x + 6, 116, RELIEF);
      ui.label(ITEMS[t.itemId].name.slice(0, 12), x + 42, 116, C.plum1);
      ui.label(`ASKED $${t.person.ask}`, x + 42, 128, C.teal0);
      ui.label(`NOW   $${t.person.price}`, x + 42, 138, C.red1);
    } else ui.labelCentre('pick a listing', x, w, 128, C.teal0);

    // Context text.
    ui.redPanel(x, 157, w, 107);
    ui.lcd(x + 5, 162, w - 10, 97, C.teal3);
    const hint = ui.hint || (t ? 'Hover a reply to read what you would say.' : 'Rent is due Sunday. Buy low now, sell high later.');
    wrap(hint, 17).slice(0, 9).forEach((l, i) => ui.label(l, x + 9, 167 + i * 10, C.plum1));
  }
}
