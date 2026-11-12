import { C } from '../art/palette.ts';
import { collectionCounts } from '../collection.ts';
import type { CollectionLog } from '../collection.ts';
import { ARCHETYPES } from '../content/archetypes.ts';
import { drawFace } from '../art/faces.ts';
import { ITEMS } from '../content/items.ts';
import { TACTIC_LABELS } from '../content/lines/player.ts';
import { REGULARS, regularFace, regularLook } from '../content/regulars.ts';
import { ZONES } from '../content/town.ts';
import { RELICS } from '../content/relics.ts';
import { RENT } from '../content/run.ts';
import { UPGRADES } from '../content/upgrades.ts';
import { FLAT, RELIEF } from '../render/batch.ts';
import type { Batch } from '../render/batch.ts';
import type { Ui } from '../ui/ui.ts';

const COLS = 14;
const CELL = 33;

/** The collection log, drawn: every item, person and relic there is, with the ones you have met filled in. */
export class CollectionScreen {
  private page: 'things' | 'people' = 'things';
  constructor(private ui: Ui, private b: Batch, private log: () => CollectionLog, private back: () => void) {}

  update(_dt: number): void {
    const { ui, b } = this;
    const log = this.log();
    const n = collectionCounts(log);
    ui.hint = '';
    b.begin();
    b.setLights(0.78, [{ x: 240, y: -40, z: 120, radius: 560, power: 0.5 }]);
    b.rect(0, 0, 480, 270, C.teal1);
    b.rect(2, 2, 476, 266, C.teal0);
    b.rect(3, 3, 474, 264, C.lcd);

    ui.label('COLLECTION', 9, 9, C.red1);
    ui.label(this.page === 'things' ? `THINGS ${n.items.have}/${n.items.of}` : `PEOPLE ${n.regulars.have}/${n.regulars.of}`, 96, 9, C.plum1);
    const other = this.page === 'things' ? `PEOPLE ${n.regulars.have}/${n.regulars.of}` : `THINGS ${n.items.have}/${n.items.of}`;
    if (ui.button(300, 6, 118, 14, other, true, this.page === 'things' ? 'Everyone you have met, and what you know about them.' : 'Back to the things, relics and records.')) this.page = this.page === 'things' ? 'people' : 'things';
    if (this.page === 'people') {
      if (ui.button(424, 6, 47, 14, 'BACK') || ui.input.keys.includes('Escape')) { this.back(); return; }
      this.drawPeople(log);
      return;
    }
    if (ui.button(424, 6, 47, 14, 'BACK')) { this.back(); return; }
    if (ui.input.keys.includes('Escape')) { this.back(); return; }

    // Every item there is, junk first. Fourteen across, four down.
    Object.values(ITEMS).forEach((item, i) => {
      const x = 9 + (i % COLS) * CELL, y = 24 + Math.floor(i / COLS) * CELL;
      const got = log.items[item.id];
      b.rect(x, y, 32, 32, C.black);
      b.rect(x + 1, y + 1, 30, 30, got ? C.cream : C.teal0, FLAT);
      if (got) b.sprite(item.art, x, y, RELIEF);
      else ui.label('?', x + 13, y + 12, C.teal1);
      if (!ui.over(x, y, 32, 32)) return;
      b.rect(x, y, 32, 1, C.yellow, FLAT); b.rect(x, y + 31, 32, 1, C.yellow, FLAT);
      b.rect(x, y, 1, 32, C.yellow, FLAT); b.rect(x + 31, y, 1, 32, C.yellow, FLAT);
      const kind = ['', 'Junk', 'Good stuff', 'A grail'][item.tier];
      ui.hint = !got ? `Not found yet. ${kind}.`
        : `${item.name.toUpperCase()}. ${kind}. ${got.sold ? `Best you ever got for one: $${got.best}.` : 'Never sold one.'}`;
    });

    // The people.
    const top = 160;
    ui.label(`TYPES ${n.people.have}/${n.people.of}`, 9, top, C.red1);
    Object.values(ARCHETYPES).forEach((a, i) => {
      const y = top + 12 + i * 10;
      const p = log.people[a.id];
      ui.label(p ? a.label.toUpperCase() : '???', 9, y, p ? C.plum1 : C.teal1);
      if (p) {
        const did = [p.dealt ? 'DEAL' : '', p.blocked ? 'BLOCKED YOU' : '', p.reported ? 'REPORTED' : '', p.scammed ? 'GOT YOU' : ''].filter((s) => s !== '');
        ui.label((did.length ? did.join(', ') : 'MET').slice(0, 24), 104, y, C.teal0);
      }
      if (ui.over(9, y - 1, 240, 10)) ui.hint = p ? 'What has happened between you and one of these, in any run.' : 'Someone you have not run into yet.';
    });

    // Relics, upgrades and the record book.
    const rx = 262;
    ui.label(`RELICS ${n.relics.have}/${n.relics.of}`, rx, top, C.red1);
    Object.values(RELICS).forEach((r, i) => {
      const x = rx + (i % 5) * 23, y = top + 12 + Math.floor(i / 5) * 23;
      const got = log.relics.includes(r.id);
      b.rect(x, y, 22, 22, C.black);
      b.rect(x + 1, y + 1, 20, 20, got ? C.red0 : C.teal0, FLAT);
      if (got) b.sprite(r.art, x + 1, y + 1, RELIEF);
      else ui.label('?', x + 8, y + 7, C.teal1);
      if (ui.over(x, y, 22, 22)) ui.hint = got ? `${r.name}. ${r.text}` : 'A relic you have never held.';
    });
    ui.label(`UPGRADES ${n.upgrades.have}/${n.upgrades.of}`, rx, top + 62, C.red1);
    if (ui.over(rx, top + 61, 110, 10)) {
      const names = Object.values(UPGRADES).filter((u) => log.upgrades.includes(u.id)).map((u) => u.name);
      ui.hint = names.length ? `Bought at least once: ${names.join(', ')}.` : 'Upgrades you have ever bought. None yet.';
    }

    const bx = 386;
    ui.label('RECORDS', bx, top, C.red1);
    const rows: [string, string][] = [
      ['RUNS', String(log.runs)], ['WON', String(log.wins)], ['EVICTED', String(log.evictions)],
      ['BEST WEEK', `${log.bestWeeks}/${RENT.length}`], ['MOST CASH', `$${log.bestCash}`],
    ];
    rows.forEach(([k, v], i) => {
      ui.label(k, bx, top + 12 + i * 10, C.teal0);
      ui.labelRight(v, 471, top + 12 + i * 10, C.plum1);
    });

    ui.labelCentre(ui.hint ? ui.hint.slice(0, 78) : 'HOVER ANYTHING TO READ ABOUT IT', 0, 480, 258, C.plum1);
  }

  /** The cast: forty-eight names, and under them what you know about whoever the mouse is on. */
  private drawPeople(log: CollectionLog): void {
    const { ui, b } = this;
    const cast = Object.values(REGULARS);
    let shown = cast.find((r) => log.regulars[r.id]) ?? null;
    cast.forEach((r, i) => {
      const x = 9 + Math.floor(i / 12) * 116, y = 26 + (i % 12) * 11;
      const k = log.regulars[r.id];
      const hot = ui.over(x, y - 1, 114, 11);
      if (hot) { b.rect(x - 2, y - 2, 114, 11, C.yellow, FLAT); if (k) shown = r; }
      ui.label(k ? r.name.toUpperCase() : '???', x, y, k ? C.plum1 : C.teal1);
      // Two pips: what they hate and what they love, filled once you have seen it.
      if (k) { b.rect(x + 96, y + 1, 5, 5, k.hates ? C.red2 : C.teal1, FLAT); b.rect(x + 103, y + 1, 5, 5, k.loves ? C.yellow : C.teal1, FLAT); }
      if (hot && !k) ui.hint = 'Someone you have not met yet.';
    });
    b.rect(9, 162, 462, 1, C.teal0, FLAT);
    if (!shown) { ui.labelCentre('NOBODY YET. GO AND MEET SOME PEOPLE.', 0, 480, 200, C.teal0); return; }
    const r: (typeof cast)[number] = shown;
    const k = log.regulars[r.id];
    const a = ARCHETYPES[r.archetype];
    const face = `face:${regularFace(r.id)}`;
    if (!b.atlas.has(face)) b.atlas.add(face, drawFace(regularFace(r.id), { ...a.face, ...regularLook(r.id) }));
    b.rect(9, 168, 66, 66, C.black);
    b.sprite(face, 10, 169, RELIEF);
    ui.label(r.name.toUpperCase(), 84, 168, C.red1, 2);
    ui.labelRight(`${a.label.toUpperCase()}  -  ${ZONES.find((z) => z.id === r.zone)?.name ?? ''}`, 471, 172, C.teal0);
    ui.label(`"${r.bio}"`.slice(0, 62), 84, 188, C.plum1);
    const say = (t: string): string => TACTIC_LABELS[a.role][t as keyof (typeof TACTIC_LABELS)['seller']];
    ui.label(`${a.role === 'seller' ? 'SELLS' : 'WANTS'}: ${r.cats.length ? r.cats.join(', ').toUpperCase() : 'ANYTHING'}`, 84, 202, C.teal0);
    ui.label(`HATES: ${k.hates ? say(r.hates) : '?'}`, 84, 214, k.hates ? C.red1 : C.teal1);
    ui.label(`LOVES: ${k.loves ? say(r.loves) : '?'}`, 200, 214, k.loves ? C.red1 : C.teal1);
    ui.label([k.dealt ? 'YOU HAVE DONE A DEAL.' : '', k.blocked ? 'THEY HAVE BLOCKED YOU BEFORE.' : ''].filter((t) => t !== '').join('  ') || 'NO DEAL YET.', 84, 226, C.teal0);
    if (!ui.hint) ui.hint = 'Red pip: you know what they hate. Yellow pip: you know what they love.';
    ui.labelCentre(ui.hint.slice(0, 78), 0, 480, 258, C.plum1);
  }
}
