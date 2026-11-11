import type { ItemDef } from '../sim/types.ts';

// Blurbs are DRAFT — Joel edits. Values are starting numbers for the bot to tune.
export const ITEMS: Record<string, ItemDef> = {
  speakers: {
    id: 'speakers',
    name: 'floor speakers',
    value: 180,
    size: 'L',
    art: 'item.speakers',
    blurbs: ['Pair of floor speakers. LOUD. Wife says they go.', 'Tower speakers, work great, foam is original.'],
  },
  lamp: {
    id: 'lamp',
    name: 'brass lamp',
    value: 60,
    size: 'S',
    art: 'item.lamp',
    blurbs: ['Solid brass lamp. Heavy. They dont make them like this.', 'Vintage lamp, shade included, bulb not included.'],
  },
  chair: {
    id: 'chair',
    name: 'office chair',
    value: 110,
    size: 'M',
    art: 'item.chair',
    blurbs: ['Executive chair from my old office. Real leather I think.', 'Office chair. Goes up and down. Mostly up.'],
  },
};
