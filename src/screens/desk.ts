import { drawFace } from '../art/faces.ts';
import { C } from '../art/palette.ts';
import { ARCHETYPES } from '../content/archetypes.ts';
import { CONDITION_LABEL, STAT_HINTS, STAT_LABELS } from '../content/flipping.ts';
import { ITEMS } from '../content/items.ts';
import { LANDLORD_NAME, LANDLORD_NOTES } from '../content/lines/landlord.ts';
import { TACTIC_LABELS } from '../content/lines/player.ts';
import { REGULARS, regularLook } from '../content/regulars.ts';
import { RARITY_NAMES, RELICS } from '../content/relics.ts';
import { RELIC_SLOTS, RENT } from '../content/run.ts';
import { HOME, ROADS, ZONES } from '../content/town.ts';
import { UPGRADES } from '../content/upgrades.ts';
import { DIVE, SATURDAY } from '../content/weekend.ts';
import { AMBIENT, Batch, FLAT, RELIEF } from '../render/batch.ts';
import { diveBlock, startDive } from '../sim/dive.ts';
import { act, canMove, clockText, dayOver, flip, flipOptions, moveItem, openThread, optionsFor, pawn, pawnBlock, pawnPrice, setPrice, wait } from '../sim/game.ts';
import { agenda, drive, driveBlock, meetAct, meetBlock, meetOptions, meetupFor, reachable, schedule, slotOptions, startMeeting, travelTicks, zoneName } from '../sim/meetup.ts';
import { activeCombos } from '../sim/relics.ts';
import { aThing, describe, guess, inStall, interest, quality, sight, space, spaceUsed } from '../sim/stock.ts';
import { DAY_NAMES, STAT_IDS, TICK_MINUTES, TICKS_PER_DAY } from '../sim/types.ts';
import { buyUpgrade, nextUpgrade, upgradeBlock, upgradeLevel } from '../sim/upgrades.ts';
import { endDay, rentDueTonight, takeRelic } from '../sim/week.ts';
import type { GameState, ItemState, Meetup, Outcome, OwnedItem, Person, TacticOption, Thread, Tone } from '../sim/types.ts';
import { Ui, wrap } from '../ui/ui.ts';
import { DiveView } from './dive.ts';
import { ScrubView } from './scrub.ts';
import { scrubResult } from '../sim/scrub.ts';
import type { Feel } from './feel.ts';

const LEFT = { x: 6, w: 84 };
const MID = { x: 96, w: 254 };
const RIGHT = { x: 356, w: 118 };
const CHAT_CHARS = 36;
/** Seconds the other side "types" before their reply shows. Flavour only; game time is in the sim. */
const REPLY_DELAY = 0.8;

const OUTCOME_TAG: Record<Outcome, string> = {
  open: '', agreed: 'MEETUP', deal: 'DEAL', ghosted: 'GHOSTED', blocked: 'BLOCKED', walked: 'WALKED', scammed: 'SCAMMED', reported: 'REPORTED', gone: 'SOLD',
};
const TONE_COLOUR: Record<Tone, number> = { plain: C.grey0, good: C.teal0, bad: C.red1, rare: C.navy };

const FEED_ROWS = 4;
const QUALITY_WORDS = ['BARE', 'OK', 'GOOD', 'GREAT'];

type Page = 'feed' | 'inbox' | 'chat' | 'profile' | 'stock' | 'item' | 'clean' | 'gear' | 'map' | 'meet' | 'dive';
/** Pages that stay up once the day is over: your stock, and a cleaning job showing how it came out. */
const AFTER_HOURS: Page[] = ['profile', 'stock', 'item', 'clean'];
interface Compose { thread: number; option: TacticOption; typed: number }

/** The desk: status column, fake browser, portrait monitor, thread tabs. */
export class DeskScreen {
  private page: Page = 'feed';
  private activeThread: number | null = null;
  private compose: Compose | null = null;
  private feedPage = 0;
  private activeItem: number | null = null;
  /** The price you are about to list each item at, before you commit to it. */
  private drafts = new Map<number, number>();
  /** How many log lines of each thread the player has seen, and when the next ones land. */
  private shown = new Map<number, number>();
  private revealAt = 0;
  private waitStart = 0;
  private time = 0;
  private diveView: DiveView;
  private scrubView: ScrubView;
  private dt = 0;
  /** Each person's mood as of the last line of theirs you read, to see which way it moved. */
  private moods = new Map<number, number>();
  /** The "leave the desk?" box is up. Everything under it is drawn but cannot be clicked. */
  private leaving = false;

  constructor(
    private state: GameState, private ui: Ui, private batch: Batch,
    /**
     * `morning`: a new day has started, a good moment to save. `ended`: the run just finished. `over`: the player
     * has read the result. `quit`: the player is leaving a run that is still going; `quitNote` says what that keeps.
     */
    private hooks: {
      morning: () => void; ended: () => void; over: () => void; quit: () => void; quitNote: () => string;
      /** What this save file has learned about one of the cast, from any run. */
      knows: (regular: string) => { hates: boolean; loves: boolean } | null;
    },
    private feel: Feel,
  ) {
    this.diveView = new DiveView(ui, batch);
    this.scrubView = new ScrubView(ui, batch, feel);
  }

  /** For the debug hook and bots. */
  get view() {
    const s = this.state;
    // Something has the whole screen: the leaving box, the night, a relic to pick, the end of the run.
    const modal = this.leaving || s.phase !== 'play' || (dayOver(s) && !s.meeting && !s.dive && !AFTER_HOURS.includes(this.page));
    return { page: this.page as string, activeThread: this.activeThread, activeItem: this.activeItem, composing: this.compose !== null, modal };
  }

  private owned(): OwnedItem | null {
    return this.state.inventory.find((o) => o.uid === this.activeItem) ?? null;
  }

  /** Everything you can tell about an item, as one paragraph for the notice panel. */
  private itemHint(g: ItemState, owned: boolean): string {
    const [lo, hi] = guess(this.state, g, owned);
    const about = lo === hi ? `Worth $${lo}.` : `Worth about $${lo} to $${hi}.`;
    return `${describe(this.state, g, owned).join(' ')} ${about} Size ${ITEMS[g.itemId].size}.`;
  }

  private thread(): Thread | null {
    return this.state.threads.find((t) => t.id === this.activeThread) ?? null;
  }

  private unread(t: Thread): boolean {
    return (this.shown.get(t.id) ?? 0) < t.log.length && t.id !== this.activeThread;
  }

  private faceSprite(p: Person): string {
    const name = `face:${p.face}`;
    if (!this.batch.atlas.has(name)) this.batch.atlas.add(name, drawFace(p.face, { ...ARCHETYPES[p.archetype].face, ...regularLook(p.regular) }));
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
    this.dt = dt;
    const ui = this.ui;
    const b = this.batch;
    ui.hint = '';

    const meeting = this.state.meeting;
    if (meeting) {
      this.activeThread = meeting.threadId;
      this.page = 'meet';
      this.compose = null;
      this.shown.set(meeting.threadId, this.thread()?.log.length ?? 0);
    } else if (this.page === 'meet') this.page = 'map';
    if (this.state.dive) { this.page = 'dive'; this.compose = null; }
    else if (this.page === 'dive') this.page = 'map';
    // Walked off in the middle of cleaning something: the job ends as it stands.
    if (this.page !== 'clean') this.endClean();
    const t = this.thread();
    if (t && this.page === 'chat' && (this.shown.get(t.id) ?? 0) < t.log.length && this.time >= this.revealAt) {
      this.shown.set(t.id, t.log.length);
      // Their reply lands: the ding, and whatever it turned out to be.
      this.feel.fire(t.outcome === 'blocked' ? 'blocked' : t.outcome === 'scammed' ? 'scammed' : t.outcome === 'ghosted' ? 'ghosted'
        : t.outcome === 'agreed' ? 'agreed' : t.outcome === 'reported' ? 'reported' : 'message');
    }
    if (t && (this.page === 'chat' || this.page === 'meet') && (this.shown.get(t.id) ?? 0) >= t.log.length) {
      const before = this.moods.get(t.id);
      if (before !== undefined && before !== t.person.mood) this.feel.mood(t.person.mood > before ? 'up' : 'down');
      this.moods.set(t.id, t.person.mood);
    }
    this.feel.update(dt, this.state, this.page === 'chat' ? this.activeThread : null);

    const running = this.state.phase === 'play' || this.state.phase === 'relic';
    if (!running) this.leaving = false;
    else if (!this.compose && ui.input.keys.includes('Escape')) this.leaving = !this.leaving;
    // While the box is up the desk underneath is only a picture: no clicks, no typing.
    const click = ui.input.clicked;
    if (this.leaving) ui.input.clicked = false;
    else this.handleTyping();

    b.begin();
    b.setLights(0.74, [
      { x: 40, y: -30, z: 120, radius: 560, power: 0.55 },  // desk lamp, top-left
      { x: 415, y: 62, z: 40, radius: 130, power: 0.45 },   // portrait monitor glow
      { x: 223, y: 300, z: 60, radius: 160, power: 0.2 },   // bounce from the desk
    ]);
    b.rect(0, 0, 480, 270, C.plum3);
    b.rect(2, 2, 476, 266, C.black);
    b.rect(3, 3, 474, 264, C.plum2);

    this.drawStatus();
    this.drawBrowser();
    this.drawTabs();
    this.drawPortrait();
    this.feel.draw(ui, b);
    if (this.leaving) {
      ui.input.clicked = click;
      this.drawLeaving();
    }
  }

  /** Asked before going back to the title, because part of a day can be lost. */
  private drawLeaving(): void {
    const { ui, batch: b } = this;
    const x = MID.x + 22, y = 84, w = 210, h = 92;
    ui.hint = '';
    b.rect(x - 2, y - 2, w + 4, h + 4, C.black, FLAT);
    ui.panel(x, y, w, h, C.red1, C.red3, C.red0);
    b.rect(x + 3, y + 3, w - 6, h - 6, C.cream, FLAT);
    ui.labelCentre('LEAVE THE DESK?', x, w, y + 9, C.red1);
    wrap(this.hooks.quitNote(), 32).slice(0, 3).forEach((line, i) => ui.labelCentre(line, x, w, y + 24 + i * 10, C.plum1));
    if (ui.button(x + 8, y + h - 26, 94, 18, 'TO THE TITLE')) { this.leaving = false; this.endClean(); this.hooks.quit(); return; }
    if (ui.button(x + w - 102, y + h - 26, 94, 18, 'KEEP PLAYING')) this.leaving = false;
  }

  private handleTyping(): void {
    const c = this.compose;
    if (!c) return;
    const inp = this.ui.input;
    if (inp.keys.includes('Escape')) { this.compose = null; return; }
    // Clicking the message box does what the keys do, so the game is playable with a mouse alone.
    const boxClick = inp.clicked && this.ui.over(MID.x + 4, 180, MID.w - 8, 48);
    const written = c.typed >= c.option.line.length;
    if (!written) {
      const strokes = inp.keys.filter((k) => k.length === 1).length + (boxClick ? 3 : 0);
      if (strokes === 0) return;
      this.feel.key();
      c.typed = Math.min(c.option.line.length, c.typed + strokes * 3);
      return;
    }
    // The line is written. It goes when you say so: Enter, or a click on the box.
    if (inp.keys.includes('Enter') || boxClick) {
      const t = this.thread();
      const before = t?.log.length ?? 0;
      act(this.state, c.thread, c.option.key);
      this.shown.set(c.thread, before + 1); // your line shows now, theirs after the pause
      if (t) this.startWait(t);
      this.feel.sent();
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
    if (ui.over(x, 38, w, 26) && !dayOver(state) && state.phase === 'play') {
      // An hour, or less if someone is due before then: waiting never walks you past a meetup.
      const due = agenda(state).filter((m) => m.day === state.day && m.tick > state.tick).map((m) => m.tick - state.tick);
      ui.hint = 'Click the clock to let an hour go by, or less if someone is due. Buyers write while you wait.';
      if (ui.input.clicked) wait(state, Math.max(1, Math.min(Math.round(60 / TICK_MINUTES), ...due)));
    }
    const used = Math.min(1, state.tick / TICKS_PER_DAY);
    this.batch.rect(x + 3, 60, w - 6, 2, C.teal1, FLAT);
    this.batch.rect(x + 3, 60, Math.round((w - 6) * used), 2, C.red2, FLAT);

    ui.lcd(x, 68, w, 16);
    ui.label('CASH', x + 4, 73, C.teal0);
    ui.labelRight(`$${this.feel.cash}`, x + w - 4, 73, this.feel.cashRolling ? C.red1 : C.plum1);
    ui.lcd(x, 87, w, 16, C.lcd);
    ui.label('RENT', x + 4, 92, C.red1);
    ui.labelRight(`$${state.rent}`, x + w - 4, 92, C.red0);

    for (let i = 0; i < RELIC_SLOTS; i++) {
      const sx = x + (i % 3) * 28, sy = 107 + Math.floor(i / 3) * 29;
      const relic = RELICS[state.relics[i]];
      ui.panel(sx, sy, 28, 28, C.red0, C.red1, C.plum2);
      if (relic) this.batch.sprite(relic.art, sx + 4, sy + 4, RELIEF);
      else ui.panel(sx + 9, sy + 9, 10, 10, C.plum2, C.plum3, C.plum1);
      const combos = relic ? activeCombos(state).filter((c) => c.needs.includes(relic.id)).map((c) => ` COMBO ${c.name}: ${c.text}`).join('') : '';
      if (relic && combos) this.batch.rect(sx + 22, sy + 2, 4, 4, C.yellow, FLAT);
      if (ui.over(sx, sy, 28, 28)) ui.hint = relic ? `${relic.name}. ${relic.text}${combos}` : 'Relic slot. Empty. Make rent and the landlord hands one over.';
    }

    ui.lcd(x, 196, w, 68);
    ui.label('REP', x + 4, 200, C.teal0);
    ui.labelRight(`${state.rep > 0 ? '+' : ''}${state.rep}`, x + w - 4, 200, state.rep < 0 ? C.red1 : C.plum1);
    if (ui.over(x, 198, w, 11)) ui.hint = 'REP is your seller rating. More of it, more buyers. Blocks cost it.';
    STAT_IDS.forEach((id, i) => {
      const y = 211 + i * 10;
      ui.label(STAT_LABELS[id], x + 4, y, C.plum1);
      for (let k = 0; k < 3; k++) this.batch.rect(x + w - 22 + k * 6, y + 1, 4, 5, k < state.stats[id].level ? C.red2 : C.teal1, FLAT);
      if (ui.over(x, y - 1, w, 10)) ui.hint = STAT_HINTS[id];
    });
    (['shelf', 'trunk'] as const).forEach((where, i) => {
      const y = 242 + i * 10;
      const used = spaceUsed(state, where);
      ui.label(where === 'shelf' ? 'SHELF' : 'TRUNK', x + 4, y, C.teal0);
      ui.labelRight(`${used}/${space(state, where)}`, x + w - 4, y, used >= space(state, where) ? C.red1 : C.plum1);
      if (ui.over(x, y - 1, w, 10)) ui.hint = "Room for stock. Small 1, medium 2, large 4. Large things don't fit in the trunk.";
    });
  }

  private drawBrowser(): void {
    const { ui, batch: b } = this;
    const x = MID.x, w = MID.w;
    ui.panel(x, 6, w, 228, C.red1, C.red3, C.red0);
    b.rect(x + 3, 9, w - 6, 13, C.red0);
    ui.label('PALBOOK BAZAAR', x + 6, 12, C.orange);
    ui.lcd(x + 96, 10, w - 118, 11, C.cream);
    // The window's close button: back to the title screen, after asking.
    if ((this.state.phase === 'play' || this.state.phase === 'relic') && ui.button(x + w - 19, 10, 14, 11, 'X', true, 'Close the browser: back to the title screen. It asks first.')) this.leaving = true;
    const url = { feed: 'bazaar', inbox: 'inbox', chat: 'inbox/chat', profile: 'people', stock: 'selling', item: 'selling/item', clean: 'selling/clean', gear: 'upgrades', map: 'maps', meet: 'maps/here', dive: 'maps/bins' }[this.page];
    // On rent night and after, the landlord has the screen, whatever page was open before.
    ui.label(`palbook.biz/${this.state.phase === 'play' ? url : 'home'}`, x + 100, 12, C.grey0);
    b.rect(x + 3, 23, w - 6, 208, C.black);
    b.rect(x + 4, 24, w - 8, 206, C.lcd);

    if (this.state.phase === 'relic') { this.drawRelicPick(); return; }
    if (this.state.phase !== 'play') { this.drawRunOver(); return; }
    if (this.page === 'meet') { this.drawMeet(); return; }
    if (this.page === 'dive') { this.diveView.draw(this.state, this.time, (g) => this.itemHint(g, true)); return; }
    if (dayOver(this.state) && !AFTER_HOURS.includes(this.page)) { this.drawDayOver(); return; }
    if (this.page === 'feed') this.drawFeed();
    else if (this.page === 'inbox') this.drawInbox();
    else if (this.page === 'profile') this.drawProfile();
    else if (this.page === 'stock') this.drawStock();
    else if (this.page === 'item') this.drawItem();
    else if (this.page === 'clean') this.drawClean();
    else if (this.page === 'gear') this.drawGear();
    else if (this.page === 'map') this.drawMap();
    else this.drawChat();
  }

  private drawDayOver(): void {
    const { ui, state } = this;
    const x = MID.x + 30, right = MID.x + MID.w - 30;
    const led = state.ledger;
    ui.labelCentre(`${DAY_NAMES[state.day % 7]} IS OVER`, MID.x, MID.w, 32, C.plum1, 2);
    const diff = state.cash - led.startCash;
    const hours = `${Math.floor((led.driven * TICK_MINUTES) / 60)}h ${String((led.driven * TICK_MINUTES) % 60).padStart(2, '0')}m`;
    const tomorrow = agenda(state).filter((m) => m.day === state.day + 1);
    const left = 6 - (state.day % 7);
    const rows: [string, string, number][] = [
      ['CASH', `$${led.startCash} > $${state.cash}  (${diff >= 0 ? '+' : '-'}$${Math.abs(diff)})`, diff >= 0 ? C.teal0 : C.red1],
      ['BOUGHT', `${led.bought} for $${led.spent}`, C.plum1],
      ['SOLD', `${led.sold} for $${led.earned}`, C.plum1],
      ['ON THE ROAD', hours, C.plum1],
      ['NO-SHOWS', String(led.noShows), led.noShows ? C.red1 : C.plum1],
      ['STOOD THEM UP', String(led.missed), led.missed ? C.red1 : C.plum1],
      ['STOCK', `${state.inventory.length} items, ${state.inventory.filter((o) => o.price !== null).length} listed`, C.plum1],
      ['TOMORROW', tomorrow.length ? `${tomorrow.length} meetup${tomorrow.length > 1 ? 's' : ''}, first ${clockText(tomorrow[0].tick)}` : 'nothing booked', C.plum1],
      ['RENT', left === 0 ? `$${state.rent} due TONIGHT` : `$${state.rent} due in ${left} day${left === 1 ? '' : 's'}`, state.cash >= state.rent ? C.teal0 : C.red1],
    ];
    rows.forEach(([k, v, c], i) => {
      ui.label(k, x, 58 + i * 12, C.teal1);
      ui.labelRight(v, right, 58 + i * 12, c);
    });
    const due = rentDueTonight(state);
    const short = state.rent - state.cash;
    if (due) {
      const hock = state.inventory.reduce((n, o) => n + pawnPrice(state, o), 0);
      const pawnable = short > 0 && hock >= short;
      ui.labelCentre(pawnable ? `You're $${short} short of the rent.` : 'The landlord is at the door.', MID.x, MID.w, 170, pawnable ? C.red1 : C.plum1);
      ui.labelCentre(pawnable ? 'Pawn something in STOCK.' : short > 0 ? `You're $${short} short.` : `$${state.rent}, and you have it.`, MID.x, MID.w, 180, short > 0 ? C.red1 : C.teal0);
    } else {
      ui.labelCentre('Unanswered chats go cold overnight.', MID.x, MID.w, 170, C.teal0);
      ui.labelCentre('Anything agreed is booked for 9:00.', MID.x, MID.w, 180, C.teal0);
    }
    const text = !due ? 'SLEEP' : short > 0 ? 'OPEN THE DOOR' : `PAY $${state.rent}`;
    const hint = !due ? '' : short > 0 ? 'Short of the rent, this is the end of the run.' : 'Hand it over. He has something for tenants who pay.';
    if (ui.button(MID.x + 77, 194, 100, 18, text, true, hint)) {
      endDay(state);
      this.activeThread = null;
      this.go('feed');
      if (state.phase === 'play') this.hooks.morning();
      else if (state.phase !== 'relic') this.hooks.ended();
    }
  }

  /** Payday: the rent is gone and three relics are on the table. */
  private drawRelicPick(): void {
    const { ui, batch: b, state } = this;
    ui.labelCentre('RENT PAID', MID.x, MID.w, 28, C.plum1, 2);
    ui.labelCentre(`$${state.cash} LEFT.  NEXT SUNDAY: $${state.rent}.`, MID.x, MID.w, 47, C.red1);
    wrap(`${LANDLORD_NAME}: "${LANDLORD_NOTES.paid}"`, 39).slice(0, 2).forEach((l, i) => ui.labelCentre(l, MID.x, MID.w, 58 + i * 9, C.teal0));
    (state.offer ?? []).forEach((id, i) => {
      const r = RELICS[id];
      const x = MID.x + 6 + i * 81, y = 80, w = 79;
      const hot = ui.over(x, y, w, 146);
      ui.panel(x, y, w, 146, hot ? C.cream : C.lcd, C.cream, C.teal2);
      b.rect(x + 19, y + 5, 41, 41, C.black);
      b.rect(x + 20, y + 6, 39, 39, C.teal2);
      b.sprite(r.art, x + 20, y + 6, RELIEF, 2);
      ui.labelCentre(RARITY_NAMES[r.rarity], x, w, y + 49, r.rarity === 'common' ? C.teal1 : r.rarity === 'uncommon' ? C.blue : r.rarity === 'rare' ? C.red2 : C.orange);
      wrap(r.name.toUpperCase(), 12).slice(0, 2).forEach((l, j) => ui.labelCentre(l, x, w, y + 60 + j * 9, C.plum1));
      wrap(r.text, 12).slice(0, 5).forEach((l, j) => ui.label(l, x + 4, y + 81 + j * 9, C.teal0));
      if (hot) ui.hint = `${r.name}. ${r.text}`;
      if (ui.button(x + 10, y + 128, w - 20, 14, 'TAKE IT', true, `${r.name}. ${r.text}`)) {
        takeRelic(state, id);
        this.activeThread = null;
        this.go('feed');
        this.hooks.morning();
      }
    });
  }

  /** The run is over, one way or the other: what it came to. */
  private drawRunOver(): void {
    const { ui, state } = this;
    const won = state.phase === 'won';
    const x = MID.x + 30, right = MID.x + MID.w - 30;
    const t = state.totals;
    ui.labelCentre(won ? 'PAID IN FULL' : 'EVICTED', MID.x, MID.w, 29, won ? C.teal0 : C.red1, 2);
    const last = [...state.news].reverse().find((n) => n.text.startsWith(LANDLORD_NAME));
    wrap(last ? `"${last.text.slice(LANDLORD_NAME.length + 2)}"` : '', 39).slice(0, 3).forEach((l, i) => ui.labelCentre(l, MID.x, MID.w, 49 + i * 9, C.plum1));
    const hours = `${Math.floor((t.driven * TICK_MINUTES) / 60)}h ${String((t.driven * TICK_MINUTES) % 60).padStart(2, '0')}m`;
    const rows: [string, string, number][] = [
      ['WEEKS PAID', `${state.weeksPaid} of ${RENT.length}`, C.plum1],
      ['LASTED', `${state.day + 1} day${state.day === 0 ? '' : 's'}`, C.plum1],
      won ? ['CASH LEFT', `$${state.cash}`, C.teal0] : ['SHORT BY', `$${state.rent - state.cash}  (had $${state.cash})`, C.red1],
      ['BOUGHT', `${t.bought} for $${t.spent}`, C.plum1],
      ['SOLD', `${t.sold} for $${t.earned}`, C.plum1],
      ['ON THE ROAD', hours, C.plum1],
      ['NO-SHOWS', String(t.noShows), C.plum1],
      ['STOOD THEM UP', String(t.missed), C.plum1],
      ['LEFT ON THE SHELF', `${state.inventory.length} item${state.inventory.length === 1 ? '' : 's'}`, C.plum1],
      ['RELICS', String(state.relics.length), C.plum1],
      ['SEED', state.seed, C.navy],
    ];
    rows.forEach(([k, v, c], i) => {
      ui.label(k, x, 80 + i * 11, C.teal1);
      ui.labelRight(v, right, 80 + i * 11, c);
    });
    if (ui.button(MID.x + 67, 207, 120, 18, 'BACK TO THE START', true, 'To the title screen. The seed above replays this exact week.')) this.hooks.over();
  }

  private drawMap(): void {
    const { ui, batch: b, state } = this;
    const x = MID.x + 8, w = MID.w - 16, y = 36;
    const here = ZONES.find((z) => z.id === state.zone) ?? ZONES[0];
    ui.label('TOWN', x, 27, C.teal0);
    ui.labelRight(`YOU ARE IN ${here.name}`, x + w, 27, C.teal1);
    b.rect(x, y, w, 128, C.black);
    b.rect(x + 1, y + 1, w - 2, 126, C.teal3);
    // The river, then the roads.
    for (let i = 0; i < 126; i += 2) b.rect(x + 66 + Math.round(Math.sin(i / 18) * 9) + Math.round(i * 0.12), y + 1 + i, 9, 2, C.sky);
    for (const [from, to] of ROADS) {
      const a = ZONES.find((z) => z.id === from)!, c = ZONES.find((z) => z.id === to)!;
      const n = Math.max(Math.abs(c.x - a.x), Math.abs(c.y - a.y)) / 3;
      for (let i = 0; i <= n; i++) b.rect(x + Math.round(a.x + ((c.x - a.x) * i) / n), y + Math.round(a.y + ((c.y - a.y) * i) / n), 2, 2, C.grey1);
    }
    const today = agenda(state).filter((m) => m.day === state.day);
    for (const z of ZONES) {
      const zx = x + z.x, zy = y + z.y;
      const hot = ui.over(zx - 9, zy - 8, 20, 18);
      const due = today.filter((m) => m.zone === z.id);
      b.rect(zx - 5, zy - 5, 11, 11, C.black);
      b.rect(zx - 4, zy - 4, 9, 9, z.id === HOME ? C.red2 : hot ? C.yellow : C.cream, AMBIENT);
      if (z.id === HOME) b.rect(zx - 2, zy - 2, 5, 5, C.cream, FLAT);
      ui.labelCentre(z.name, zx - 40, 80, zy + 8, C.plum1);
      if (due.length) { b.rect(zx + 5, zy - 11, 7, 9, C.black); b.rect(zx + 6, zy - 10, 5, 7, C.yellow, FLAT); ui.label('!', zx + 6, zy - 10, C.red1); }
      if (z.id === DIVE.zone && state.day % 7 === SATURDAY && state.divedOn !== state.day) { b.rect(zx + 5, zy + 1, 9, 7, C.black); b.rect(zx + 6, zy + 2, 7, 5, C.teal1, FLAT); b.rect(zx + 6, zy + 2, 7, 1, C.teal3, FLAT); }
      if (z.id === state.zone && Math.floor(this.time * 2) % 2 === 0) { b.rect(zx - 12, zy - 3, 7, 5, C.black); b.rect(zx - 11, zy - 2, 5, 3, C.red2, FLAT); }
      if (hot) {
        const block = driveBlock(state, z.id);
        const who = due.map((m) => `${state.threads.find((t) => t.id === m.threadId)?.person.name ?? '?'} at ${clockText(m.tick)}`).join(', ');
        ui.hint = block ? `${z.name}. ${who || 'Nothing booked here.'}` : `Drive to ${z.name}: ${travelTicks(state, state.zone, z.id) * TICK_MINUTES} minutes. ${who}`;
        if (ui.input.clicked && !block) drive(state, z.id);
      }
    }

    ui.label('MEETUPS', x, 168, C.teal1);
    const list = agenda(state);
    if (list.length === 0) ui.label('None booked. Agree a price in a chat.', x, 180, C.teal0);
    const bins = state.day % 7 === SATURDAY && state.divedOn !== state.day;
    if (bins) this.drawBinsRow(x, 178, w);
    list.slice(0, bins ? 2 : 3).forEach((m, i) => this.drawAgendaRow(m, x, 178 + (i + (bins ? 1 : 0)) * 17, w));
  }

  /** Saturday only: the dumpsters, listed with the meetups. */
  private drawBinsRow(x: number, y: number, w: number): void {
    const { ui, batch: b, state } = this;
    b.rect(x, y, w, 16, C.black);
    b.rect(x + 1, y + 1, w - 2, 14, C.yellow);
    ui.label('SAT', x + 4, y + 4, C.plum1);
    ui.label(zoneName(DIVE.zone), x + 28, y + 4, C.teal0);
    ui.label('THE BINS', x + 114, y + 4, C.plum1);
    const hours = `${(DIVE.ticks * TICK_MINUTES) / 60} hours`;
    if (ui.over(x, y, w - 62, 16)) ui.hint = `The dumpsters are full. Dig through them for free stock. Takes ${hours}. Once today.`;
    const block = diveBlock(state);
    if (block === '') {
      if (ui.button(x + w - 60, y + 1, 58, 14, 'DIVE IN', true, `Climb in. Takes ${hours} of the day.`)) startDive(state);
    } else if (state.zone !== DIVE.zone && driveBlock(state, DIVE.zone) === '') {
      const mins = travelTicks(state, state.zone, DIVE.zone) * TICK_MINUTES;
      if (ui.button(x + w - 60, y + 1, 58, 14, `GO ${mins}M`, true, `Drive to ${zoneName(DIVE.zone)}. ${mins} minutes.`)) drive(state, DIVE.zone);
    } else ui.button(x + w - 60, y + 1, 58, 14, 'LATER', false, `Not now: ${block}.`);
  }

  private drawAgendaRow(m: Meetup, x: number, y: number, w: number): void {
    const { ui, batch: b, state } = this;
    const t = state.threads.find((th) => th.id === m.threadId);
    if (!t) return;
    const today = m.day === state.day;
    const late = today && !reachable(state, m);
    b.rect(x, y, w, 16, C.black);
    b.rect(x + 1, y + 1, w - 2, 14, C.cream);
    ui.label(today ? clockText(m.tick) : 'TMRW', x + 4, y + 4, late ? C.red1 : C.plum1);
    ui.label(zoneName(m.zone).slice(0, 11), x + 40, y + 4, C.teal0);
    ui.label(t.person.name.slice(0, 9), x + 112, y + 4, C.plum1);
    if (ui.over(x, y, w - 62, 16)) {
      const what = t.person.role === 'seller' ? `Buying ${aThing(t.itemId)} for $${t.dealPrice}.` : `Selling your ${ITEMS[t.itemId].name} for $${t.dealPrice}.`;
      ui.hint = `${what} ${m.pickup ? 'They come to you.' : 'You go to them.'}${late ? " You can't make it in time." : ''}`;
    }
    const block = meetBlock(state, m);
    const far = today && state.zone !== m.zone;
    if (block === '') {
      const early = state.tick < m.tick ? ` You'll wait until ${clockText(m.tick)}.` : '';
      if (ui.button(x + w - 60, y + 1, 58, 14, 'MEET', true, `Go to the door.${early}`)) startMeeting(state, m.id);
    } else if (far && driveBlock(state, m.zone) === '') {
      const mins = travelTicks(state, state.zone, m.zone) * TICK_MINUTES;
      if (ui.button(x + w - 60, y + 1, 58, 14, `GO ${mins}M`, true, `Drive to ${zoneName(m.zone)}. ${mins} minutes.`)) drive(state, m.zone);
    } else ui.button(x + w - 60, y + 1, 58, 14, today ? 'WAIT' : 'LATER', false, `Not now: ${block}.`);
  }

  private drawMeet(): void {
    const { ui, batch: b, state } = this;
    const meeting = state.meeting;
    const t = this.thread();
    const x = MID.x + 6, w = MID.w - 12;
    if (!meeting || !t) return;
    const m = state.meetups.find((mm) => mm.id === meeting.meetupId);
    const said = t.log.slice(meeting.from);
    const nobody = !said.some((l) => l.from === 'them');

    // The scene: a wall, a floor, them on the left, the thing on a table.
    b.rect(x - 2, 24, w + 4, 82, C.teal1);
    for (let i = 0; i < w + 4; i += 12) b.rect(x - 2 + i, 24, 1, 62, C.teal0);
    b.rect(x - 2, 86, w + 4, 20, C.teal0);
    ui.label(zoneName(m?.zone ?? state.zone), x + 84, 27, C.lcd);
    ui.labelRight(clockText(state.tick), x + w - 2, 27, C.lcd);
    if (!nobody) {
      b.rect(x + 14, 88, 60, 18, C.plum2, AMBIENT);
      const nudge = this.feel.faceOffset();
      b.sprite(this.faceSprite(t.person), x + 12 + nudge.x, 30 + nudge.y, RELIEF);
    }
    b.rect(x + 112, 96, 112, 5, C.brown1, AMBIENT);
    b.rect(x + 118, 101, 4, 5, C.brown0);
    b.rect(x + 214, 101, 4, 5, C.brown0);
    const shownItem = meeting.stage === 'juicer' && meeting.juicer ? meeting.juicer.goods.itemId : t.itemId;
    const gone = t.person.role === 'buyer' && !state.inventory.some((o) => o.uid === t.stockUid);
    if (!gone) b.sprite(ITEMS[shownItem].art, x + 136, 36, RELIEF, 2);

    // What has been said since you got here, newest at the bottom.
    const lines: { text: string; colour: number }[] = [];
    for (const l of said) {
      const colour = l.from === 'system' ? TONE_COLOUR[l.tone ?? 'plain'] : l.from === 'you' ? C.teal1 : C.plum1;
      const text = l.from === 'them' ? `"${l.text}"` : l.text;
      for (const piece of wrap(text, 39)) lines.push({ text: piece, colour });
    }
    lines.slice(-7).forEach((l, i) => ui.label(l.text, x + 2, 110 + i * 9, l.colour));

    b.rect(x - 2, 176, w + 4, 54, C.teal2);
    const opts = meetOptions(state);
    const bw = opts.length === 1 ? 120 : Math.floor((w + 2) / opts.length) - 1;
    opts.forEach((o, i) => {
      const bx = opts.length === 1 ? x + (w - bw) / 2 : x - 1 + i * (bw + 1);
      if (ui.button(bx, 182, bw, 18, o.label, o.enabled, o.enabled ? o.hint : `Not now: ${o.why}.`)) meetAct(state, o.key);
    });
    const what = t.person.role === 'seller' ? 'BUYING' : 'SELLING';
    ui.label(`${what} ${ITEMS[t.itemId].name.toUpperCase()}  $${meeting.price}`, x + 2, 208, C.cream);
    ui.labelRight(`CASH $${state.cash}`, x + w - 2, 208, C.cream);
    ui.label(`TRUNK ${spaceUsed(state, 'trunk')}/${space(state, 'trunk')}`, x + 2, 218, C.lcd);
  }

  private drawFeed(): void {
    const { ui, batch: b, state } = this;
    const x = MID.x + 8, w = MID.w - 16;
    ui.label('TODAY NEAR YOU', x, 27, C.teal0);
    const pages = Math.max(1, Math.ceil(state.listings.length / FEED_ROWS));
    this.feedPage = Math.min(this.feedPage, pages - 1);
    if (pages > 1) {
      ui.labelRight(`${this.feedPage + 1}/${pages}`, x + w - 34, 27, C.teal1);
      if (ui.button(x + w - 30, 25, 14, 11, '<', this.feedPage > 0)) this.feedPage -= 1;
      if (ui.button(x + w - 14, 25, 14, 11, '>', this.feedPage < pages - 1)) this.feedPage += 1;
    }
    state.listings.slice(this.feedPage * FEED_ROWS, (this.feedPage + 1) * FEED_ROWS).forEach((l, i) => {
      const y = 37 + i * 48;
      const item = ITEMS[l.itemId];
      ui.panel(x, y, w, 46, C.cream, C.cream, C.teal2);
      ui.lcd(x + 3, y + 3, 38, 38, C.teal2);
      b.sprite(item.art, x + 6, y + 6, RELIEF);
      if (ui.over(x, y, w, 46)) ui.hint = this.itemHint(l.goods, false);
      ui.label(item.name.toUpperCase(), x + 46, y + 4, l.isPrivate ? C.navy : C.plum1);
      // What the listing says, unless you can see better.
      const seen = sight(state, l.goods, false).cond && l.goods.cond !== l.goods.listed;
      ui.label(seen ? `${CONDITION_LABEL[l.goods.cond]}!` : CONDITION_LABEL[l.goods.listed], x + 126, y + 4, seen ? C.red1 : C.teal1);
      ui.labelRight(`$${l.person.ask}`, x + w - 5, y + 4, C.red1);
      // Two lines of blurb, close together, so the second one clears the button under it.
      wrap(l.blurb, 31).slice(0, 2).forEach((line, j) => ui.label(line, x + 46, y + 13 + j * 8, C.teal0));
      ui.label(l.isPrivate ? `${l.person.name} - JUST FOR YOU` : l.person.name, x + 46, y + 35, l.isPrivate ? C.navy : C.grey0);
      const th = state.threads.find((t) => t.id === l.threadId);
      const text = th ? (th.outcome === 'open' ? 'OPEN CHAT' : OUTCOME_TAG[th.outcome]) : 'MESSAGE';
      const hint = th ? 'Go back to this conversation.' : "Ask if it's still available. Costs 15 minutes.";
      if (ui.button(x + w - 62, y + 31, 58, 12, text, true, hint)) {
        const fresh = !th;
        const thread = openThread(state, l.id);
        if (thread) this.openChat(thread, fresh);
      }
    });
  }

  private drawStock(): void {
    const { ui, batch: b, state } = this;
    const x = MID.x + 8, w = MID.w - 16;
    ui.label('MY STUFF', x, 27, C.teal0);
    ui.label('CLICK ONE TO PRICE', x + 60, 27, C.teal1);
    if (ui.button(x + w - 56, 25, 56, 12, 'UPGRADES', true, 'Things you buy once and keep for the whole run.')) { this.go('gear'); return; }
    if (state.inventory.length === 0) ui.labelCentre('Nothing to sell. Buy something first.', MID.x, MID.w, 100, C.teal1);
    state.inventory.slice(0, 11).forEach((o, i) => {
      const y = 38 + i * 17;
      const hot = ui.over(x, y, w, 16);
      b.rect(x, y, w, 16, C.black);
      b.rect(x + 1, y + 1, w - 2, 14, hot ? C.yellow : C.cream);
      const chats = state.threads.filter((t) => t.outcome === 'open' && t.stockUid === o.uid).length;
      if (chats > 0) b.rect(x + 3, y + 5, 5, 5, C.red2, FLAT);
      ui.label(ITEMS[o.itemId].name, x + 11, y + 4, C.plum1);
      ui.label(CONDITION_LABEL[o.cond], x + 88, y + 4, C.teal0);
      ui.label(o.where === 'trunk' ? 'TRUNK' : inStall(state, o) ? 'STALL' : o.dirty ? 'DIRTY' : o.defects.length ? 'FAULT' : '', x + 124, y + 4, inStall(state, o) ? C.navy : C.red1);
      ui.labelRight(o.price === null ? 'NOT LISTED' : `$${o.price}`, x + w - 4, y + 4, o.price === null ? C.grey0 : C.red1);
      if (hot) {
        ui.hint = this.itemHint(o, true);
        if (ui.input.clicked) { this.activeItem = o.uid; this.go('item'); }
      }
    });
  }

  /** The shop: upgrades bought with cash, kept for the run. */
  private drawGear(): void {
    const { ui, batch: b, state } = this;
    const x = MID.x + 8, w = MID.w - 16;
    ui.label('UPGRADES', x, 27, C.teal0);
    ui.label('YOURS FOR THE RUN', x + 60, 27, C.teal1);
    if (ui.button(x + w - 40, 25, 40, 12, 'BACK')) { this.go('stock'); return; }
    Object.values(UPGRADES).forEach((u, i) => {
      const y = 39 + i * 32;
      const level = upgradeLevel(state, u.id);
      const next = nextUpgrade(state, u.id);
      b.rect(x, y, w, 31, C.black);
      b.rect(x + 1, y + 1, w - 2, 29, C.cream);
      ui.label(u.name.toUpperCase(), x + 4, y + 3, C.plum1);
      u.levels.forEach((_, k) => b.rect(x + 96 + k * 7, y + 4, 5, 5, k < level ? C.red2 : C.teal1, FLAT));
      wrap(next ? next.text : 'You have all of it.', 28).slice(0, 2).forEach((line, k) => ui.label(line, x + 4, y + 12 + k * 9, C.teal0));
      if (!next) { ui.labelRight('OWNED', x + w - 8, y + 12, C.red1); return; }
      const why = upgradeBlock(state, u.id);
      const hint = why === '' ? "It takes no time and it's yours until the run ends." : `Not yet: ${why}.`;
      if (ui.button(x + w - 60, y + 7, 56, 17, `BUY $${next.price}`, why === '', hint)) buyUpgrade(state, u.id);
    });
  }

  private drawItem(): void {
    const { ui, batch: b, state } = this;
    const o = this.owned();
    const x = MID.x + 8, w = MID.w - 16;
    if (!o) { this.go('stock'); return; }
    const item = ITEMS[o.itemId];
    const [lo, hi] = guess(state, o, true);

    ui.lcd(x, 27, 38, 38, C.teal2);
    b.sprite(item.art, x + 3, 30, RELIEF);
    ui.label(item.name.toUpperCase(), x + 44, 28, C.plum1, 2);
    ui.label(`${CONDITION_LABEL[o.cond]}  SIZE ${item.size}  PAID $${o.paid}`, x + 44, 45, C.teal0);
    ui.label(lo === hi ? `WORTH $${lo}` : `WORTH ABOUT $${lo}-$${hi}`, x + 44, 55, C.red1);
    if (ui.over(x + 44, 54, 150, 10)) ui.hint = 'Your guess at what it sells for. It narrows as you learn this kind of thing.';
    describe(state, o, true).slice(1, 4).forEach((line, i) => ui.label(line, x, 70 + i * 10, C.plum1));

    // --- Listing ---
    ui.label('YOUR LISTING', x, 102, C.teal1);
    const listed = o.price !== null;
    const draft = o.price ?? this.drafts.get(o.uid) ?? Math.max(5, Math.round((lo + hi) / 10) * 5);
    ui.lcd(x, 112, 64, 20, C.cream);
    ui.labelCentre(`$${draft}`, x, 64, 116, listed ? C.red1 : C.grey0, 2);
    [-25, -5, 5, 25].forEach((d, i) => {
      if (ui.button(x + 68 + i * 28, 114, 26, 16, `${d > 0 ? '+' : ''}${d}`, draft + d >= 1, 'Change the price. Free.')) {
        if (listed) setPrice(state, o.uid, draft + d);
        else this.drafts.set(o.uid, draft + d);
      }
    });
    if (!listed) {
      if (ui.button(x + 182, 114, 56, 16, 'LIST IT', true, 'Put it up for sale at this price. Buyers message you as the day goes on.')) setPrice(state, o.uid, draft);
    } else if (ui.button(x + 182, 114, 56, 16, 'TAKE DOWN', true, 'Stop selling it for now.')) {
      this.drafts.set(o.uid, draft);
      setPrice(state, o.uid, null);
    }
    const rate = interest(state, o);
    const chats = state.threads.filter((t) => t.outcome === 'open' && t.stockUid === o.uid).length;
    ui.label(`LISTING ${QUALITY_WORDS[quality(o)]}`, x, 137, C.teal0);
    if (ui.over(x, 136, 90, 10)) ui.hint = 'Clean it, take new photos and rewrite the title. Each one brings more buyers.';
    if (listed) {
      const word = rate <= 0 ? 'NONE' : rate < 0.6 ? 'LOW' : rate < 1.5 ? 'SOME' : 'HIGH';
      ui.label(`INTEREST ${word}`, x + 92, 137, rate < 0.6 ? C.red1 : C.teal0);
      if (ui.over(x + 92, 136, 90, 10)) ui.hint = 'How many people are likely to message. Price, listing quality and your Rep all count.';
      if (chats > 0) ui.labelRight(`${chats} ASKING`, x + w, 137, C.red1);
    }

    // --- Work ---
    ui.label('WORK ON IT', x, 151, C.teal1);
    const work = flipOptions(state, o);
    if (work.length === 0) ui.label('Nothing left to do to it.', x, 164, C.teal0);
    work.slice(0, 6).forEach((f, i) => {
      const cost = `${f.ticks * TICK_MINUTES} minutes${f.parts ? `, $${f.parts} in parts` : ''}.`;
      const hint = f.enabled ? `${f.hint} ${cost}` : `Not now: ${f.why}.`;
      if (!ui.button(x + (i % 2) * 120, 161 + Math.floor(i / 2) * 16, 118, 14, f.label, f.enabled, hint)) return;
      // Cleaning is done by hand, on its own page; everything else just happens.
      if (f.action === 'clean') { this.scrubView.start(o); this.go('clean'); } else flip(state, o.uid, f.action);
    });

    if (ui.button(x, 213, 60, 14, 'BACK')) this.go('stock');
    const to = o.where === 'shelf' ? 'trunk' : 'shelf';
    const can = canMove(state, o, to) && !dayOver(state) && state.zone === HOME;
    const moveHint = can ? `Carry it out to the car, or back in. ${TICK_MINUTES} minutes. You can't work on things in the trunk.`
      : state.zone === HOME ? "It doesn't fit there." : "You're not at home.";
    if (ui.button(x + 64, 213, 80, 14, to === 'trunk' ? 'TO TRUNK' : 'TO SHELF', can, moveHint)) moveItem(state, o.uid, to);
    const why = pawnBlock(state);
    const cash = pawnPrice(state, o);
    const pawnHint = why ? `Not now: ${why}.` : `The pawn shop takes it tonight for $${cash}, no questions. It's gone for good.`;
    if (ui.button(x + w - 90, 213, 90, 14, `PAWN IT $${cash}`, why === '', pawnHint) && pawn(state, o.uid)) this.go('stock');
  }

  /** Send the cleaning command for the job on the pad, with how well it was done, and show the verdict. */
  private endClean(): void {
    const v = this.scrubView;
    if (v.uid === null) return;
    if (!v.touched) { v.drop(); return; }
    const share = v.share;
    if (!flip(this.state, v.uid, 'clean', share)) { v.drop(); return; }
    const result = scrubResult(share);
    this.feel.fire(result === 'spotless' ? 'spotless' : result === 'clean' ? 'cleaned' : 'grimy');
    v.finish(result);
  }

  private drawClean(): void {
    const v = this.scrubView;
    const o = this.state.inventory.find((i) => i.uid === v.uid);
    const ticks = (o && flipOptions(this.state, o).find((f) => f.action === 'clean')?.ticks) || 0;
    const act = v.draw(this.dt, this.time, ticks);
    if (act === 'done') this.endClean();
    else if (act === 'quick') { if (o) flip(this.state, o.uid, 'clean'); v.drop(); this.go('item'); }
    else if (act === 'back') { v.drop(); this.go('item'); }
    else if (act === 'close') this.go('item');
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
      ui.label(ITEMS[t.itemId].name.slice(0, 8), x + 108, y + 4, C.teal0);
      if (t.outcome === 'open' && t.replyBy !== null) ui.label(`BY ${clockText(t.replyBy)}`, x + 160, y + 4, t.replyBy - state.tick <= 2 ? C.red1 : C.teal1);
      ui.labelRight(t.outcome === 'open' ? `$${t.person.price}` : OUTCOME_TAG[t.outcome], x + w - 4, y + 4, t.outcome === 'open' ? C.red1 : C.grey0);
      if (hot) {
        ui.hint = t.person.role === 'seller' ? `You're buying ${aThing(t.itemId)}.` : `They want your ${ITEMS[t.itemId].name}.`;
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
    // What you have learned about this person, in this run or any other. It is yours to keep.
    const cast = p.regular ? REGULARS[p.regular] : null;
    if (cast) {
      const k = this.hooks.knows(cast.id);
      const say = (t: string): string => TACTIC_LABELS[p.role][t as keyof (typeof TACTIC_LABELS)['seller']];
      const notes = [k?.hates ? `Hates ${say(cast.hates)}.` : '', k?.loves ? `Loves ${say(cast.loves)}.` : ''].filter((n) => n !== '');
      y = Math.min(y, 190);
      ui.label('YOUR NOTES', x, y, C.red1);
      ui.label(notes.length ? notes.join('  ') : 'Nothing yet. What you learn, you keep.', x, y + 10, notes.length ? C.red0 : C.teal0);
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
    if (t.outcome === 'open' && t.replyBy !== null) {
      const urgent = t.replyBy - state.tick <= 2;
      ui.label(`REPLY BY ${clockText(t.replyBy)}`, x + 76, 28, urgent ? C.yellow : C.lcd);
      if (ui.over(x + 76, 26, 90, 11)) ui.hint = "Leave them waiting past this and they lose patience. Out of patience, they're gone.";
    } else ui.label(p.role === 'seller' ? 'YOU ARE BUYING' : 'YOU ARE SELLING', x + 76, 28, C.lcd);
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
    if (t.outcome === 'agreed' && !waiting) {
      const booked = meetupFor(state, t.id);
      if (booked) {
        const when = booked.day === state.day ? clockText(booked.tick) : `TOMORROW ${clockText(booked.tick)}`;
        ui.labelCentre(`${booked.pickup ? 'THEY COME TO YOU' : zoneName(booked.zone)}  ${when}`, x, w, 186, C.yellow);
        ui.labelCentre(`$${t.dealPrice} changes hands there.`, x, w, 198, C.cream);
        if (ui.button(x + w / 2 - 40, 210, 80, 14, 'OPEN MAP')) this.go('map');
        return;
      }
      const slots = slotOptions(state, t);
      const where = t.person.role === 'buyer' && !t.delivery ? 'They come to you. Be home.' : `You drive to ${zoneName(t.person.zone)}.`;
      ui.labelCentre(`WHEN? ${where}`, x, w, 179, C.cream);
      slots.forEach((sl, i) => {
        if (ui.button(x + (i % 2) * 122, 190 + Math.floor(i / 2) * 18, 120, 16, sl.label, true, 'Fix the time. Miss it and it costs you Rep.')) schedule(state, t.id, sl.key);
      });
      return;
    }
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
      const written = c.typed >= c.option.line.length;
      const blink = Math.floor(this.time * 2.5) % 2 === 0;
      ui.label(written ? 'ENTER SENDS IT  -  ESC CANCELS' : 'MASH KEYS TO TYPE  -  ESC CANCELS', x + 4, 217, written && blink ? C.red1 : C.teal2);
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
        const hint = i === 0 ? `Let them talk. Costs ${o.ticks * TICK_MINUTES} minutes, earns respect.` : "Save the time. They won't love it.";
        if (ui.button(x + i * 122, 190, 120, 18, o.label, o.enabled, o.enabled ? hint : `Not now: ${o.why}.`)) pick(o);
      });
      ui.labelCentre("They're off on one.", x, w, 214, C.cream);
      return;
    }
    opts.forEach((o, i) => {
      const bx = x - 1 + (i % 4) * 61, by = 179 + Math.floor(i / 4) * 17;
      const cost = o.ticks > 1 ? ` (${o.ticks * TICK_MINUTES} min)` : '';
      const hint = o.enabled ? `"${o.line}"${cost}` : `Not now: ${o.why}.`;
      if (ui.button(bx, by, 60, 15, o.label, o.enabled, hint)) pick(o);
    });
  }

  private drawTabs(): void {
    const { ui, state } = this;
    const y = 238;
    if (ui.button(MID.x, y, 32, 26, 'FEED', true, 'Listings near you.')) this.go('feed');
    const selling = state.inventory.filter((o) => o.price !== null).length;
    if (ui.button(MID.x + 34, y, 36, 26, 'STOCK', true, `What you own. ${selling} of ${state.inventory.length} listed for sale.`)) this.go('stock');
    const unread = state.threads.filter((t) => this.unread(t)).length;
    if (ui.button(MID.x + 72, y, 48, 26, unread ? `INBOX ${unread}` : 'INBOX', true, 'Every conversation, newest first.')) this.go('inbox');
    const due = agenda(state).some((m) => m.day === state.day && state.tick >= m.tick - 4);
    const flash = due && Math.floor(this.time * 2) % 2 === 0;
    if (ui.button(MID.x + 122, y, 28, 26, flash ? 'MAP!' : 'MAP', true, due ? 'Someone is expecting you soon.' : 'The town, and where you have to be.')) this.go('map');
    // The two newest chats still going, plus the one on screen. A chat that is over lives in the inbox.
    state.threads.filter((t) => t.outcome === 'open' || t.outcome === 'agreed' || (this.page === 'chat' && this.activeThread === t.id)).slice(-2).forEach((t, i) => {
      const x = MID.x + 152 + i * 51;
      const active = this.page === 'chat' && this.activeThread === t.id;
      ui.panel(x, y, 50, 26, active ? C.red2 : C.red0, active ? C.red3 : C.red1, C.plum2);
      ui.label(t.person.name.slice(0, 7), x + 4, y + 4, C.cream);
      ui.label(t.outcome === 'open' ? `$${t.person.price}` : OUTCOME_TAG[t.outcome].slice(0, 7), x + 4, y + 15, t.outcome === 'open' ? C.yellow : C.grey1);
      if (this.unread(t)) this.batch.rect(x + 42, y + 4, 5, 5, C.yellow, FLAT);
      if (ui.over(x, y, 50, 26)) {
        ui.hint = `Chat with ${t.person.name}.`;
        if (ui.input.clicked) this.openChat(t);
      }
    });
  }

  private drawPortrait(): void {
    const { ui, batch: b, state } = this;
    const x = RIGHT.x, w = RIGHT.w;
    const t = this.page === 'chat' || this.page === 'profile' || this.page === 'meet' ? this.thread() : null;
    const mine = this.page === 'item' || this.page === 'clean' ? this.owned() : null;
    const dug = this.page === 'dive' ? this.diveView.hover : null;
    ui.redPanel(x, 6, w, 14);
    ui.labelCentre(t ? t.person.name.toUpperCase() : 'NO SIGNAL', x, w, 10, C.cream);

    // Gauges read coarsely: a feel for it, not the number. Charm sharpens them.
    const steps = 3 + state.stats.charm.level * 2;
    const coarse = (f: number): number => Math.round(Math.max(0, Math.min(1, f)) * steps) / steps;
    ui.redPanel(x, 23, w, 84);
    ui.gauge(x + 5, 29, 9, 72, t ? coarse((t.person.mood + 3) / 6) : 0, C.orange);
    ui.gauge(x + w - 14, 29, 9, 72, t ? coarse(t.person.patience / 6) : 0, C.lcd);
    b.rect(x + 22, 29, 74, 72, C.black);
    if (t) {
      const nudge = this.feel.faceOffset();
      b.sprite(this.faceSprite(t.person), x + 27 + nudge.x, 33 + nudge.y, RELIEF);
      if (t.outcome === 'blocked' || t.outcome === 'ghosted' || t.outcome === 'reported') {
        // Signal lost: static bars over the face.
        for (let i = 0; i < 64; i += 4) if ((i * 7 + Math.floor(this.time * 12)) % 3 === 0) b.rect(x + 27, 33 + i, 64, 2, C.teal0, FLAT);
      }
    } else {
      b.rect(x + 27, 33, 64, 64, C.teal0, AMBIENT);
      for (let i = 0; i < 64; i += 3) b.rect(x + 27, 33 + i, 64, 1, C.teal1, FLAT);
    }
    if (ui.over(x + 3, 27, 13, 76)) ui.hint = "MOOD, roughly. Empty means they're done with you.";
    if (ui.over(x + w - 16, 27, 13, 76)) ui.hint = "PATIENCE, roughly. Short replies mean it's running out.";

    ui.lcd(x, 110, w, 44, C.lcd);
    if (t) {
      b.sprite(ITEMS[t.itemId].art, x + 6, 116, RELIEF);
      ui.label(ITEMS[t.itemId].name.slice(0, 12), x + 42, 116, C.plum1);
      ui.label(`LISTED $${t.person.ask}`, x + 42, 128, C.teal0);
      ui.label(`${t.person.role === 'seller' ? 'ASKS ' : 'OFFERS'} $${t.person.price}`.slice(0, 12), x + 42, 138, C.red1);
      const stock = state.inventory.find((o) => o.uid === t.stockUid);
      if (ui.over(x, 110, w, 44)) {
        if (t.goods && t.outcome === 'open') ui.hint = this.itemHint(t.goods, false);
        else if (stock) ui.hint = this.itemHint(stock, true);
      }
    } else if (mine) {
      b.sprite(ITEMS[mine.itemId].art, x + 6, 116, RELIEF);
      ui.label(ITEMS[mine.itemId].name.slice(0, 12), x + 42, 116, C.plum1);
      ui.label('YOURS', x + 42, 128, C.teal0);
      ui.label(mine.price === null ? 'NOT LISTED' : `LISTED $${mine.price}`.slice(0, 12), x + 42, 138, C.red1);
    } else if (dug) {
      b.sprite(ITEMS[dug.itemId].art, x + 6, 116, RELIEF);
      ui.label(ITEMS[dug.itemId].name.slice(0, 12), x + 42, 116, C.plum1);
      ui.label('IN THE BINS', x + 42, 128, C.teal0);
      ui.label(`SIZE ${ITEMS[dug.itemId].size}`, x + 42, 138, C.red1);
    } else ui.labelCentre(this.page === 'dive' ? 'free to a good home' : 'pick a listing', x, w, 128, C.teal0);

    ui.redPanel(x, 157, w, 107);
    ui.lcd(x + 5, 162, w - 10, 97, C.teal3);
    if (ui.hint) { wrap(ui.hint, 17).slice(0, 9).forEach((l, i) => ui.label(l, x + 9, 167 + i * 10, C.plum1)); return; }
    // Nothing under the mouse: the notice board. Today's news, newest first.
    const today = state.news.filter((n) => n.day === state.day).reverse();
    if (t || today.length === 0 || this.page === 'dive') {
      const nothingUp = state.inventory.length > 0 && state.inventory.every((o) => o.price === null);
      const idle = this.page === 'dive' ? (state.dive?.phase === 'pack' ? 'Pick a thing up, then click a spot in the trunk. R turns it.' : "Click a thing to pull it out. Hover first: what's lying on it makes it cost more.")
        : this.page === 'meet' ? 'Hover a choice to see what it means.' : t ? 'Hover a reply to read what you would say.'
        : nothingUp ? "Nobody knows you're selling. Open STOCK, pick something and list it."
          : 'Rent is due Sunday. Buy low, sell high, and check your inbox.';
      wrap(idle, 17).slice(0, 9).forEach((l, i) => ui.label(l, x + 9, 167 + i * 10, C.plum1));
      return;
    }
    let row = 0;
    for (const n of today) {
      const lines = wrap(n.text, 17);
      if (row + lines.length > 9) break;
      for (const l of lines) { ui.label(l, x + 9, 167 + row * 10, n === today[0] ? C.plum1 : C.teal0); row += 1; }
    }
  }
}
