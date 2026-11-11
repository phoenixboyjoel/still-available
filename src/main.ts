import { Atlas } from './art/atlas.ts';
import { ITEM_ART } from './art/items.ts';
import { Batch } from './render/batch.ts';
import { PixelRenderer } from './render/pixel-renderer.ts';
import type { Quality } from './render/pixel-renderer.ts';
import { DeskScreen } from './screens/desk.ts';
import { finishPacking, leaveDive, place, pull, pullInfo, shoo, startDive } from './sim/dive.ts';
import { act, flip, flipOptions, newGame, nextDay, optionsFor, setPrice, spawn } from './sim/game.ts';
import { agenda, drive, meetAct, meetOptions, schedule, slotOptions, startMeeting } from './sim/meetup.ts';
import { makeRandomSeedString } from './sim/prng.ts';
import { worth } from './sim/stock.ts';
import type { FlipAction } from './sim/types.ts';
import { Ui } from './ui/ui.ts';
import type { Input } from './ui/ui.ts';

const params = new URLSearchParams(location.search);
const canvas = document.getElementById('game') as HTMLCanvasElement;

const atlas = new Atlas();
for (const [name, draw] of Object.entries(ITEM_ART)) atlas.add(name, draw());

const batch = new Batch(atlas);
const renderer = new PixelRenderer(canvas, batch);
const q = params.get('q');
// Low-core machines start on medium; ?q= overrides, F2 cycles.
renderer.quality = q === 'low' || q === 'medium' || q === 'high' ? q : (navigator.hardwareConcurrency ?? 8) <= 4 ? 'medium' : 'high';

const state = newGame(params.get('seed') ?? makeRandomSeedString());
const input: Input = { mx: -1, my: -1, clicked: false, keys: [] };
const ui = new Ui(batch, input);
const desk = new DeskScreen(state, ui, batch, renderer);

canvas.addEventListener('mousemove', (e) => {
  const p = renderer.toScreen(e.clientX, e.clientY);
  input.mx = p.x; input.my = p.y;
});
canvas.addEventListener('mousedown', (e) => {
  const p = renderer.toScreen(e.clientX, e.clientY);
  input.mx = p.x; input.my = p.y;
  input.clicked = true;
});
window.addEventListener('keydown', (e) => {
  if (e.key === 'F2') {
    const order: Quality[] = ['low', 'medium', 'high'];
    renderer.quality = order[(order.indexOf(renderer.quality) + 1) % 3];
    e.preventDefault();
    return;
  }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  input.keys.push(e.key);
  if (e.key === ' ') e.preventDefault();
});

let last = performance.now();
let frames = 0;
let fps = 0;
let fpsClock = 0;
function runFrame(dt: number, now: number): void {
  desk.update(dt);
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

// Debug hook for bots and the console. Not a public API.
Object.assign(window, {
  game: {
    state, desk, renderer, input,
    get fps() { return fps; },
    /** Click at 480x270 screen coordinates on the next frame. */
    click(x: number, y: number) { input.mx = x; input.my = y; input.clicked = true; },
    key(k: string) { input.keys.push(k); },
    /** Run the game forward by hand. Bots use this: a hidden tab pauses requestAnimationFrame. */
    advance(seconds: number) { for (let i = 0; i < Math.ceil(seconds * 60); i++) runFrame(1 / 60, performance.now()); },
    /** Put a given archetype in front of you: game.spawn('gearEvangelist', 'speakers'). */
    spawn: (archetype: string, item: string) => spawn(state, archetype, item),
    options: (threadId: number) => optionsFor(state, state.threads.find((t) => t.id === threadId)!),
    act: (threadId: number, key: string) => act(state, threadId, key),
    /** Your stock: game.price(uid, 80), game.flip(uid, 'clean'), game.work(uid) lists what is possible. */
    price: (uid: number, price: number | null) => setPrice(state, uid, price),
    flip: (uid: number, action: FlipAction) => flip(state, uid, action),
    work: (uid: number) => flipOptions(state, state.inventory.find((o) => o.uid === uid)!),
    worth,
    /** Town: game.slots(threadId), game.schedule(threadId, 'asap'), game.drive('river'), game.meet(meetupId), game.meetAct('pay'). */
    slots: (threadId: number) => slotOptions(state, state.threads.find((t) => t.id === threadId)!),
    schedule: (threadId: number, key: string) => schedule(state, threadId, key),
    agenda: () => agenda(state),
    drive: (zone: string) => drive(state, zone),
    meet: (meetupId: number) => startMeeting(state, meetupId),
    meetOptions: () => meetOptions(state),
    meetAct: (key: string) => meetAct(state, key),
    /** Saturday: game.dive(), game.pile(), game.pull(id), game.shoo(), game.leave(), game.place(id, x, y, rot), game.pack(). */
    dive: () => startDive(state),
    pile: () => (state.dive?.pile ?? []).map((p) => ({ id: p.id, kind: p.kind, what: p.goods?.itemId ?? p.junk, z: p.z, cells: p.cells, ...pullInfo(state, p.id) })),
    pull: (id: number) => pull(state, id),
    shoo: () => shoo(state),
    leave: () => leaveDive(state),
    place: (id: number, x: number, y: number, rot = 0) => place(state, id, x, y, rot),
    pack: () => finishPacking(state),
    /** Skip to tomorrow morning, for getting to the weekend. */
    sleep: () => nextDay(state),
  },
});
