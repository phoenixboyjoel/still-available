import { drawFace } from '../art/faces.ts';
import { C } from '../art/palette.ts';
import { ARCHETYPES } from '../content/archetypes.ts';
import { ITEMS } from '../content/items.ts';
import { AMBIENT, Batch, FLAT, RELIEF } from '../render/batch.ts';
import type { PixelRenderer } from '../render/pixel-renderer.ts';
import { act, clockText, dayOver, nextDay, openThread, optionsFor } from '../sim/game.ts';
import { DAY_NAMES, TICKS_PER_DAY } from '../sim/types.ts';
import type { GameState, Outcome, Person, TacticOption, Thread, Tone } from '../sim/types.ts';
import { Ui, wrap } from '../ui/ui.ts';

const LEFT = { x: 6, w: 84 };
const MID = { x: 96, w: 254 };
const RIGHT = { x: 356, w: 118 };
const CHAT_CHARS = 36;
/** Seconds the other side "types" before their reply shows. Flavour only; game time is in the sim. */
const REPLY_DELAY = 0.8;

const OUTCOME_TAG: Record<Outcome, string> = {
  open: '', deal: 'DEAL', ghosted: 'GHOSTED', blocked: 'BLOCKED', walked: 'WALKED', scammed: 'SCAMMED', reported: 'REPORTED', gone: 'SOLD',
};
const TONE_COLOUR: Record<Tone, number> = { plain: C.grey0, good: C.teal0, bad: C.red1, rare: C.navy };

type Page = 'feed' | 'inbox' | 'chat' | 'profile';
interface Compose { thread: number; option: TacticOption; typed: number }

/** The desk: status column, fake browser, portrait monitor, thread tabs. */
export class DeskScreen {
  private page: Page = 'feed';
  private activeThread: number | null = null;
  private compose: Compose | null = null;
  /** How many log lines of each thread the player has seen, and when the next ones land. */
  private shown = new Map<number, number>();
  private revealAt = 0;
  private waitStart = 0;
  private time = 0;

  constructor(private state: GameState, private ui: Ui, private batch: Batch, private renderer: PixelRenderer) {}

  /** For the debug hook and bots. */
  get view() { return { page: this.page, activeThread: this.activeThread, composing: this.compose !== null }; }

  private thread(): Thread | null {
    return this.state.threads.find((t) => t.id === this.activeThread) ?? null;
  }

  private unread(t: Thread): boolean {
    return (this.shown.get(t.id) ?? 0) < t.log.length && t.id !== this.activeThread;
  }

  private faceSprite(p: Person): string {
    const name = `face:${p.face}`;
    if (!this.batch.atlas.has(name)) this.batch.atlas.add(name, drawFace(p.face, ARCHETYPES[p.archetype].face));
    return name;
  }

  private go(page: Page): void {
    this.page = page;
    this.compose = null;
  }

  private openChat(t: Thread, fresh = false): void {
    // A thread you are opening is read at once, unless you just sent the first message.
    if (fresh) { this.shown.set(t.id, 1); this.startWait(t); }
    else if (this.activeThread !== t.id || this.time >= this.revealAt) this.shown.set(t.id, t.log.length);
    this.activeThread = t.id;
    this.go('chat');
  }

  /** Tell: an unhappy person takes longer, and starts and stops typing. */
  private startWait(t: Thread): void {
    this.waitStart = this.time;
    this.revealAt = this.time + REPLY_DELAY + (t.person.mood < 0 ? 0.9 : 0);
  }

  update(dt: number): void {
    this.time += dt;
    const ui = this.ui;
    const b = this.batch;
    ui.hint = '';

    const t = this.thread();
    if (t && this.page === 'chat' && (this.shown.get(t.id) ?? 0) < t.log.length && this.time >= this.revealAt) {
      this.shown.set(t.id, t.log.length);
      if (t.outcome === 'blocked' || t.outcome === 'scammed') this.renderer.flash = 1;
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
    let strokes = inp.keys.filter((k) => k.length === 1 || k === 'Enter').length;
    if (inp.keys.includes('Escape')) { this.compose = null; return; }
    // Clicking the message box types too, so the game is playable with a mouse alone.
    if (inp.clicked && this.ui.over(MID.x + 4, 180, MID.w - 8, 48)) strokes += 3;
    if (strokes === 0) return;
    c.typed = Math.min(c.option.line.length, c.typed + strokes * 3);
    if (c.typed >= c.option.line.length) {
      const t = this.thread();
      const before = t?.log.length ?? 0;
      act(this.state, c.thread, c.option.key);
      this.shown.set(c.thread, before + 1); // your line shows now, theirs after the pause
      if (t) this.startWait(t);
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
    ui.labelRight(`REP ${state.rep > 0 ? '+' : ''}${state.rep}`, x + w - 4, 200, state.rep < 0 ? C.red1 : C.teal0);
    if (state.inventory.length === 0) ui.label('nothing', x + 4, 212, C.teal1);
    state.inventory.slice(-5).forEach((it, i) => ui.label(ITEMS[it.itemId].name.slice(0, 12), x + 4, 212 + i * 10, C.plum1));
    if (ui.over(x, 196, w, 68)) ui.hint = 'What you own. Buyers message you about it. REP is your seller rating.';
  }

  private drawBrowser(): void {
    const { ui, batch: b } = this;
    const x = MID.x, w = MID.w;
    ui.panel(x, 6, w, 228, C.red1, C.red3, C.red0);
    b.rect(x + 3, 9, w - 6, 13, C.red0);
    ui.label('PALBOOK BAZAAR', x + 6, 12, C.orange);
    ui.lcd(x + 96, 10, w - 102, 11, C.cream);
    const url = { feed: 'bazaar', inbox: 'inbox', chat: 'inbox/chat', profile: 'people' }[this.page];
    ui.label(`palbook.biz/${url}`, x + 100, 12, C.grey0);
    b.rect(x + 3, 23, w - 6, 208, C.black);
    b.rect(x + 4, 24, w - 8, 206, C.lcd);

    if (dayOver(this.state) && this.page !== 'profile') { this.drawDayOver(); return; }
    if (this.page === 'feed') this.drawFeed();
    else if (this.page === 'inbox') this.drawInbox();
    else if (this.page === 'profile') this.drawProfile();
    else this.drawChat();
  }

  private drawDayOver(): void {
    const { ui } = this;
    ui.labelCentre('22:00', MID.x, MID.w, 80, C.plum1, 2);
    ui.labelCentre('The day is over.', MID.x, MID.w, 106, C.teal0);
    ui.labelCentre('Open chats go cold overnight.', MID.x, MID.w, 118, C.teal1);
    if (ui.button(MID.x + 87, 140, 80, 16, 'SLEEP')) {
      nextDay(this.state);
      this.activeThread = null;
      this.go('feed');
    }
  }

  private drawFeed(): void {
    const { ui, batch: b, state } = this;
    const x = MID.x + 8, w = MID.w - 16;
    ui.label('TODAY NEAR YOU', x, 27, C.teal0);
    state.listings.forEach((l, i) => {
      const y = 37 + i * 48;
      const item = ITEMS[l.itemId];
      ui.panel(x, y, w, 46, C.cream, C.cream, C.teal2);
      ui.lcd(x + 3, y + 3, 38, 38, C.teal2);
      b.sprite(item.art, x + 6, y + 6, RELIEF);
      ui.label(item.name.toUpperCase(), x + 46, y + 4, l.isPrivate ? C.navy : C.plum1);
      ui.labelRight(`$${l.person.ask}`, x + w - 5, y + 4, C.red1);
      wrap(l.blurb, 31).slice(0, 2).forEach((line, j) => ui.label(line, x + 46, y + 14 + j * 9, C.teal0));
      ui.label(l.isPrivate ? `${l.person.name} - JUST FOR YOU` : l.person.name, x + 46, y + 34, l.isPrivate ? C.navy : C.grey0);
      const th = state.threads.find((t) => t.id === l.threadId);
      const text = th ? (th.outcome === 'open' ? 'OPEN CHAT' : OUTCOME_TAG[th.outcome]) : 'MESSAGE';
      const hint = th ? 'Go back to this conversation.' : `Size ${item.size}. Ask if it is still available. Costs 15 minutes.`;
      if (ui.button(x + w - 62, y + 30, 58, 13, text, true, hint)) {
        const fresh = !th;
        const thread = openThread(state, l.id);
        if (thread) this.openChat(thread, fresh);
      }
    });
  }

  private drawInbox(): void {
    const { ui, batch: b, state } = this;
    const x = MID.x + 8, w = MID.w - 16;
    ui.label('INBOX', x, 27, C.teal0);
    if (state.threads.length === 0) ui.labelCentre('No messages yet.', MID.x, MID.w, 100, C.teal1);
    state.threads.slice(-11).reverse().forEach((t, i) => {
      const y = 38 + i * 17;
      const hot = ui.over(x, y, w, 16);
      b.rect(x, y, w, 16, C.black);
      b.rect(x + 1, y + 1, w - 2, 14, hot ? C.yellow : C.cream);
      if (this.unread(t)) b.rect(x + 3, y + 5, 5, 5, C.red2, FLAT);
      ui.label(t.person.name.slice(0, 11), x + 11, y + 4, C.plum1);
      ui.label(t.person.role === 'seller' ? 'BUY' : 'SELL', x + 80, y + 4, t.person.role === 'seller' ? C.teal1 : C.red1);
      ui.label(ITEMS[t.itemId].name.slice(0, 14), x + 108, y + 4, C.teal0);
      ui.labelRight(t.outcome === 'open' ? `$${t.person.price}` : OUTCOME_TAG[t.outcome], x + w - 4, y + 4, t.outcome === 'open' ? C.red1 : C.grey0);
      if (hot) {
        ui.hint = t.person.role === 'seller' ? `You are buying a ${ITEMS[t.itemId].name}.` : `They want your ${ITEMS[t.itemId].name}.`;
        if (ui.input.clicked) this.openChat(t);
      }
    });
  }

  private drawProfile(): void {
    const { ui, batch: b } = this;
    const t = this.thread();
    const x = MID.x + 10;
    if (!t) { this.go('feed'); return; }
    const p = t.person;
    b.rect(MID.x + 4, 24, MID.w - 8, 22, C.teal2);
    ui.label(p.name, x, 28, C.cream, 2);
    ui.labelRight(`JOINED ${p.joined}`, MID.x + MID.w - 10, 28, C.cream);
    ui.labelRight(p.stars > 0 ? `${'*'.repeat(p.stars)} ${p.stars}/5` : 'NO RATINGS', MID.x + MID.w - 10, 37, C.yellow);
    let y = 52;
    wrap(`"${p.bio}"`, 38).forEach((l) => { ui.label(l, x, y, C.plum1); y += 10; });
    y += 4;
    ui.label('ALSO LISTED', x, y, C.teal1); y += 10;
    if (p.alsoSelling.length === 0) { ui.label('nothing. no listings at all.', x, y, C.teal0); y += 10; }
    p.alsoSelling.forEach((n) => { ui.label(`- ${n}`, x, y, C.teal0); y += 10; });
    y += 4;
    ui.label('ON THEIR PAGE', x, y, C.teal1); y += 10;
    // Which hint is the hot button is not marked, and the order is not a tell.
    const hints = p.face % 2 === 0 ? [p.hot.hint, p.soft.hint] : [p.soft.hint, p.hot.hint];
    for (const h of hints) {
      wrap(h, 38).forEach((l) => { ui.label(l, x, y, C.plum1); y += 10; });
      y += 3;
    }
    if (ui.button(MID.x + 87, 212, 80, 14, 'BACK TO CHAT')) this.go('chat');
  }

  private drawChat(): void {
    const { ui, batch: b, state } = this;
    const t = this.thread();
    const x = MID.x + 6, w = MID.w - 12;
    if (!t) { ui.labelCentre('No conversation open.', MID.x, MID.w, 100, C.teal1); return; }
    const p = t.person;

    b.rect(x - 2, 24, w + 4, 14, C.teal2);
    ui.label(p.name, x + 2, 28, C.cream);
    ui.label(p.role === 'seller' ? 'YOU ARE BUYING' : 'YOU ARE SELLING', x + 76, 28, C.lcd);
    if (ui.button(x + w - 50, 25, 50, 12, 'PROFILE', true, 'Read their page. People tell on themselves.')) { this.go('profile'); return; }

    // Log, drawn bottom-up so the newest line is always visible.
    const visible = t.log.slice(0, this.shown.get(t.id) ?? t.log.length);
    const waiting = visible.length < t.log.length;
    let y = 174;
    if (waiting) {
      // Tell: when they are unhappy the typing bubble drops out for a while mid-wait.
      const span = this.revealAt - this.waitStart;
      const f = (this.time - this.waitStart) / Math.max(0.01, span);
      const hesitating = p.mood < 0 && f > 0.35 && f < 0.7;
      if (!hesitating) {
        b.rect(x, y - 12, 30, 11, C.teal3);
        ui.label('.'.repeat(1 + (Math.floor(this.time * 4) % 3)), x + 4, y - 11, C.teal0);
      }
      ui.labelRight(`seen ${clockText(state.tick)}`, x + w, y - 10, C.teal1);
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
        lines.forEach((l, j) => ui.labelCentre(l, x, w, y + 2 + j * 9, TONE_COLOUR[m.tone ?? 'plain']));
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
      ui.labelCentre(t.outcome === 'deal' ? 'DEAL DONE' : OUTCOME_TAG[t.outcome], x, w, 188, t.outcome === 'deal' || t.outcome === 'reported' ? C.yellow : C.cream, 2);
      if (ui.button(x + w / 2 - 40, 210, 80, 14, 'BACK TO FEED')) this.go('feed');
      return;
    }
    if (this.compose) {
      const c = this.compose;
      ui.lcd(x, 180, w, 48, C.cream);
      const caret = Math.floor(this.time * 3) % 2 === 0 ? '_' : ' ';
      wrap(c.option.line.slice(0, c.typed) + caret, CHAT_CHARS + 2).slice(0, 3).forEach((l, j) => ui.label(l, x + 4, 184 + j * 9, C.plum1));
      ui.label('MASH KEYS TO TYPE  -  ESC CANCELS', x + 4, 217, C.teal2);
      return;
    }
    if (waiting) { ui.labelCentre(`${p.name} is typing`, x, w, 198, C.cream); return; }

    const opts = optionsFor(state, t);
    const pick = (o: TacticOption): void => { this.compose = { thread: t.id, option: o, typed: 0 }; };
    if (t.pending?.kind === 'question') {
      // Answers are a plain list: rarity stays hidden until you commit to one.
      opts.forEach((o, i) => {
        const ry = (opts.length > 5 ? 176 : 178) + i * 9;
        const hot = ui.over(x, ry, w, 9);
        if (hot) { b.rect(x, ry, w, 9, C.yellow); ui.hint = 'Any right answer earns respect. A deeper cut earns more.'; }
        ui.label(`> ${o.line}`, x + 3, ry + 1, hot ? C.plum1 : C.cream);
        if (hot && ui.input.clicked) pick(o);
      });
      return;
    }
    if (t.pending?.kind === 'tangent') {
      opts.forEach((o, i) => {
        const hint = i === 0 ? `Let them talk. Costs ${o.ticks * 15} minutes, earns respect.` : 'Save the time. They will not love it.';
        if (ui.button(x + i * 122, 190, 120, 18, o.label, o.enabled, o.enabled ? hint : `Not now: ${o.why}.`)) pick(o);
      });
      ui.labelCentre('They are off on one.', x, w, 214, C.cream);
      return;
    }
    opts.forEach((o, i) => {
      const bx = x - 1 + (i % 4) * 61, by = 179 + Math.floor(i / 4) * 17;
      const cost = o.ticks > 1 ? ` (${o.ticks * 15} min)` : '';
      const hint = o.enabled ? `"${o.line}"${cost}` : `Not now: ${o.why}.`;
      if (ui.button(bx, by, 60, 15, o.label, o.enabled, hint)) pick(o);
    });
  }

  private drawTabs(): void {
    const { ui, state } = this;
    const y = 238;
    if (ui.button(MID.x, y, 44, 26, 'FEED', true, 'Listings near you.')) this.go('feed');
    const unread = state.threads.filter((t) => this.unread(t)).length;
    if (ui.button(MID.x + 46, y, 48, 26, unread ? `INBOX ${unread}` : 'INBOX', true, 'Every conversation, newest first.')) this.go('inbox');
    state.threads.slice(-3).forEach((t, i) => {
      const x = MID.x + 96 + i * 53;
      const active = this.page === 'chat' && this.activeThread === t.id;
      ui.panel(x, y, 52, 26, active ? C.red2 : C.red0, active ? C.red3 : C.red1, C.plum2);
      ui.label(t.person.name.slice(0, 7), x + 4, y + 4, C.cream);
      ui.label(t.outcome === 'open' ? `$${t.person.price}` : OUTCOME_TAG[t.outcome].slice(0, 7), x + 4, y + 15, t.outcome === 'open' ? C.yellow : C.grey1);
      if (this.unread(t)) this.batch.rect(x + 44, y + 4, 5, 5, C.yellow, FLAT);
      if (ui.over(x, y, 52, 26)) {
        ui.hint = `Chat with ${t.person.name}.`;
        if (ui.input.clicked) this.openChat(t);
      }
    });
  }

  private drawPortrait(): void {
    const { ui, batch: b } = this;
    const x = RIGHT.x, w = RIGHT.w;
    const t = this.page === 'chat' || this.page === 'profile' ? this.thread() : null;
    ui.redPanel(x, 6, w, 14);
    ui.labelCentre(t ? t.person.name.toUpperCase() : 'NO SIGNAL', x, w, 10, C.cream);

    // Gauges read in coarse thirds: a feel for it, not the number.
    const coarse = (f: number): number => Math.round(Math.max(0, Math.min(1, f)) * 3) / 3;
    ui.redPanel(x, 23, w, 84);
    ui.gauge(x + 5, 29, 9, 72, t ? coarse((t.person.mood + 3) / 6) : 0, C.orange);
    ui.gauge(x + w - 14, 29, 9, 72, t ? coarse(t.person.patience / 6) : 0, C.lcd);
    b.rect(x + 22, 29, 74, 72, C.black);
    if (t) {
      b.sprite(this.faceSprite(t.person), x + 27, 33, RELIEF);
      if (t.outcome === 'blocked' || t.outcome === 'ghosted' || t.outcome === 'reported') {
        // Signal lost: static bars over the face.
        for (let i = 0; i < 64; i += 4) if ((i * 7 + Math.floor(this.time * 12)) % 3 === 0) b.rect(x + 27, 33 + i, 64, 2, C.teal0, FLAT);
      }
    } else {
      b.rect(x + 27, 33, 64, 64, C.teal0, AMBIENT);
      for (let i = 0; i < 64; i += 3) b.rect(x + 27, 33 + i, 64, 1, C.teal1, FLAT);
    }
    if (ui.over(x + 3, 27, 13, 76)) ui.hint = 'MOOD, roughly. Empty means they are done with you.';
    if (ui.over(x + w - 16, 27, 13, 76)) ui.hint = 'PATIENCE, roughly. Short replies mean it is running out.';

    ui.lcd(x, 110, w, 44, C.lcd);
    if (t) {
      b.sprite(ITEMS[t.itemId].art, x + 6, 116, RELIEF);
      ui.label(ITEMS[t.itemId].name.slice(0, 12), x + 42, 116, C.plum1);
      ui.label(`LISTED $${t.person.ask}`, x + 42, 128, C.teal0);
      ui.label(`${t.person.role === 'seller' ? 'ASKS ' : 'OFFERS'} $${t.person.price}`.slice(0, 12), x + 42, 138, C.red1);
    } else ui.labelCentre('pick a listing', x, w, 128, C.teal0);

    ui.redPanel(x, 157, w, 107);
    ui.lcd(x + 5, 162, w - 10, 97, C.teal3);
    const idle = t ? 'Hover a reply to read what you would say.' : 'Rent is due Sunday. Buy low, sell high, and check your inbox.';
    wrap(ui.hint || idle, 17).slice(0, 9).forEach((l, i) => ui.label(l, x + 9, 167 + i * 10, C.plum1));
  }
}
