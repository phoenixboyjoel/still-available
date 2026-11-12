import { Atlas } from './art/atlas.ts';
import { GameAudio } from './audio/audio.ts';
import { ITEM_ART } from './art/items.ts';
import { RELIC_ART } from './art/relics.ts';
import { collect, collectionCounts, emptyLog, restoreLog, serialiseLog } from './collection.ts';
import { Batch } from './render/batch.ts';
import { PixelRenderer } from './render/pixel-renderer.ts';
import type { Quality } from './render/pixel-renderer.ts';
import { CollectionScreen } from './screens/collection.ts';
import { DeskScreen } from './screens/desk.ts';
import { Feel } from './screens/feel.ts';
import { TitleScreen } from './screens/title.ts';
import { finishPacking, leaveDive, place, pull, pullInfo, shoo, startDive } from './sim/dive.ts';
import { act, flip, flipOptions, newGame, nextDay, optionsFor, setPrice, spawn } from './sim/game.ts';
import { agenda, drive, meetAct, meetOptions, schedule, slotOptions, startMeeting } from './sim/meetup.ts';
import { makeRandomSeedString } from './sim/prng.ts';
import { grantRelic } from './sim/relics.ts';
import { restore, serialise } from './sim/save.ts';
import { worth } from './sim/stock.ts';
import type { FlipAction, GameState } from './sim/types.ts';
import { buyUpgrade, nextUpgrade, upgradeBlock, upgradeLevel } from './sim/upgrades.ts';
import { endDay, takeRelic } from './sim/week.ts';
import { UPGRADES } from './content/upgrades.ts';
import { clearRun, loadLogText, loadMuted, loadRun, quarantineRun, SLOTS, storeLogText, storeMuted, storeRun } from './storage.ts';
import { Ui } from './ui/ui.ts';
import type { Input } from './ui/ui.ts';

const params = new URLSearchParams(location.search);
const canvas = document.getElementById('game') as HTMLCanvasElement;

const atlas = new Atlas();
for (const [name, draw] of Object.entries({ ...ITEM_ART, ...RELIC_ART })) atlas.add(name, draw());

const batch = new Batch(atlas);
const renderer = new PixelRenderer(canvas, batch);
const q = params.get('q');
// Low-core machines start on medium; ?q= overrides, F2 cycles.
renderer.quality = q === 'low' || q === 'medium' || q === 'high' ? q : (navigator.hardwareConcurrency ?? 8) <= 4 ? 'medium' : 'high';

const input: Input = { mx: -1, my: -1, clicked: false, keys: [] };
const ui = new Ui(batch, input);
const audio = new GameAudio();
audio.setMuted(loadMuted());
const feel = new Feel(audio, renderer);

/** A run started from `?seed=` is a test run: it skips the title and never touches the saved one. */
const fixedSeed = params.get('seed');
let state: GameState | null = null;
let desk: DeskScreen | null = null;

/** Whether this visit keeps anything: saves and the collection log. A `?seed=` test run keeps nothing. */
const keep = fixedSeed === null;

function savedRun(slot: number): GameState | null {
  const text = loadRun(slot);
  if (text === null) return null;
  const run = restore(text);
  if (!run) quarantineRun(slot);
  return run;
}

/** Everything you have ever had your hands on. A test run fills a scratch copy and throws it away. */
const log = keep ? restoreLog(loadLogText()) : emptyLog();
const saveLog = (): void => { if (keep) storeLogText(serialiseLog(log)); };
/** Seconds since the collection last looked at the run. */
let sinceCollect = 0;

let showCollection = false;
const collection = new CollectionScreen(ui, batch, () => log, () => { showCollection = false; });

const title = new TitleScreen(ui, batch, makeRandomSeedString(), Array.from({ length: SLOTS }, (_, i) => (keep ? savedRun(i) : null)), {
  resume: (slot) => { const run = title.slots[slot]; if (run) play(run, false, slot); },
  start: (slot, seed) => play(newGame(seed), true, slot),
  erase: (slot) => { if (keep) clearRun(slot); title.slots[slot] = null; },
  collection: () => { showCollection = true; },
  collected: () => { const n = collectionCounts(log); return `${n.items.have + n.people.have + n.relics.have}/${n.items.of + n.people.of + n.relics.of}`; },
  reroll: makeRandomSeedString,
  muted: () => audio.muted,
});

/** Whether the run can be written down as it stands. Not in the middle of a meetup, a dive or a relic pick. */
const savable = (run: GameState): boolean => run.phase === 'play' && !run.meeting && !run.dive;

function play(run: GameState, fresh: boolean, slot: number): void {
  state = run;
  desk = new DeskScreen(run, ui, batch, {
    morning: () => {
      if (keep) storeRun(slot, serialise(run));
      if (collect(log, run)) saveLog();
    },
    // A finished run cannot be resumed, even if the tab is closed on the result screen.
    ended: () => {
      if (keep) clearRun(slot);
      collect(log, run);
      if (run.phase === 'won') log.wins += 1; else log.evictions += 1;
      saveLog();
    },
    over: () => {
      state = null;
      desk = null;
      title.slots[slot] = null;
      title.seed = makeRandomSeedString();
    },
    quitNote: () => (!keep ? 'This is a test run. Nothing is kept.'
      : savable(run) ? 'Your run is saved right where you are.'
        : "You're in the middle of something, so you'll pick up from this morning."),
    quit: () => {
      if (keep && savable(run)) storeRun(slot, serialise(run));
      if (collect(log, run)) saveLog();
      state = null;
      desk = null;
      // Read it back, so the title shows exactly what CONTINUE will give you.
      title.slots[slot] = keep ? savedRun(slot) : null;
    },
  }, feel);
  if (fresh) { log.runs += 1; saveLog(); }
  if (fresh && keep) storeRun(slot, serialise(run));
}
if (fixedSeed !== null) play(newGame(fixedSeed), true, 0);

canvas.addEventListener('mousemove', (e) => {
  const p = renderer.toScreen(e.clientX, e.clientY);
  input.mx = p.x; input.my = p.y;
});
canvas.addEventListener('mousedown', (e) => {
  audio.unlock();
  const p = renderer.toScreen(e.clientX, e.clientY);
  input.mx = p.x; input.my = p.y;
  input.clicked = true;
});
window.addEventListener('keydown', (e) => {
  audio.unlock();
  if (e.key === 'F4') {
    audio.setMuted(!audio.muted);
    storeMuted(audio.muted);
    e.preventDefault();
    return;
  }
  if (e.key === 'F2') {
    const order: Quality[] = ['low', 'medium', 'high'];
    renderer.quality = order[(order.indexOf(renderer.quality) + 1) % 3];
    e.preventDefault();
    return;
  }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  input.keys.push(e.key);
  if (e.key === ' ' || e.key === 'Backspace') e.preventDefault();
});

let last = performance.now();
let frames = 0;
let fps = 0;
let fpsClock = 0;
function runFrame(dt: number, now: number): void {
  if (desk && state) {
    desk.update(dt);
    // The collection looks at the run once a second; what it writes down stays true however often it looks.
    if ((sinceCollect += dt) >= 1) { sinceCollect = 0; if (collect(log, state)) saveLog(); }
  } else if (showCollection) collection.update(dt);
  else title.update(dt);
  if (ui.pressed) { audio.play('click'); ui.pressed = false; }
  renderer.render(now / 1000, dt);
  input.clicked = false;
  input.keys.length = 0;
}
function frame(now: number): void {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  fpsClock += dt; frames++;
  if (fpsClock >= 1) { fps = frames / fpsClock; frames = 0; fpsClock = 0; }
  runFrame(dt, now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

/** The run in progress, for the debug hook. Throws on the title screen, where there is none. */
function run(): GameState {
  if (!state) throw new Error('no run in progress: start one from the title screen or use ?seed=NAME');
  return state;
}

// Debug hook for bots and the console. Not a public API.
Object.assign(window, {
  game: {
    get state() { return state; },
    get desk() { return desk; },
    renderer, input, title, audio, feel,
    /** The collection log, and game.openCollection() to look at it from the title screen. */
    log,
    openCollection() { showCollection = true; },
    get fps() { return fps; },
    /** Click at 480x270 screen coordinates on the next frame. */
    click(x: number, y: number) { input.mx = x; input.my = y; input.clicked = true; },
    key(k: string) { input.keys.push(k); },
    /** Run the game forward by hand. Bots use this: a hidden tab pauses requestAnimationFrame. */
    advance(seconds: number) { for (let i = 0; i < Math.ceil(seconds * 60); i++) runFrame(1 / 60, performance.now()); },
    /** Put a given archetype in front of you: game.spawn('gearEvangelist', 'speakers'). */
    spawn: (archetype: string, item: string) => spawn(run(), archetype, item),
    options: (threadId: number) => optionsFor(run(), run().threads.find((t) => t.id === threadId)!),
    act: (threadId: number, key: string) => act(run(), threadId, key),
    /** Your stock: game.price(uid, 80), game.flip(uid, 'clean'), game.work(uid) lists what is possible. */
    price: (uid: number, price: number | null) => setPrice(run(), uid, price),
    flip: (uid: number, action: FlipAction) => flip(run(), uid, action),
    work: (uid: number) => flipOptions(run(), run().inventory.find((o) => o.uid === uid)!),
    worth,
    /** Town: game.slots(threadId), game.schedule(threadId, 'asap'), game.drive('river'), game.meet(meetupId), game.meetAct('pay'). */
    slots: (threadId: number) => slotOptions(run(), run().threads.find((t) => t.id === threadId)!),
    schedule: (threadId: number, key: string) => schedule(run(), threadId, key),
    agenda: () => agenda(run()),
    drive: (zone: string) => drive(run(), zone),
    meet: (meetupId: number) => startMeeting(run(), meetupId),
    meetOptions: () => meetOptions(run()),
    meetAct: (key: string) => meetAct(run(), key),
    /** Saturday: game.dive(), game.pile(), game.pull(id), game.shoo(), game.leave(), game.place(id, x, y, rot), game.pack(). */
    dive: () => startDive(run()),
    pile: () => (run().dive?.pile ?? []).map((p) => ({ id: p.id, kind: p.kind, what: p.goods?.itemId ?? p.junk, z: p.z, cells: p.cells, ...pullInfo(run(), p.id) })),
    pull: (id: number) => pull(run(), id),
    shoo: () => shoo(run()),
    leave: () => leaveDive(run()),
    place: (id: number, x: number, y: number, rot = 0) => place(run(), id, x, y, rot),
    pack: () => finishPacking(run()),
    /** Skip to tomorrow morning with no rent taken, for getting to the weekend. */
    sleep: () => nextDay(run()),
    /** The week: game.endDay() goes to bed properly (rent on Sunday), game.take(id) picks a relic, game.relic(id) just hands you one. */
    endDay: () => endDay(run()),
    take: (id: string) => takeRelic(run(), id),
    relic: (id: string) => grantRelic(run(), id),
    /** Upgrades: game.buy(id) pays for the next level, game.shop() lists what is on offer and why not. */
    buy: (id: string) => buyUpgrade(run(), id),
    shop: () => Object.keys(UPGRADES).map((id) => ({ id, level: upgradeLevel(run(), id), next: nextUpgrade(run(), id), block: upgradeBlock(run(), id) })),
  },
});
