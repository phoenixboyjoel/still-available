import type { ItemDef } from '../sim/types.ts';

// Blurbs are DRAFT — Joel edits. Values are starting numbers for the bot to tune.
export const ITEMS: Record<string, ItemDef> = {
  speakers: {
    id: 'speakers', name: 'speakers', value: 180, size: 'L', scene: 'audioTech', art: 'item.speakers',
    blurbs: ['Pair of floor speakers. LOUD. Wife says they go.', 'Tower speakers, work great, foam is original.'],
  },
  turntable: {
    id: 'turntable', name: 'turntable', value: 140, size: 'M', scene: 'audioTech', art: 'item.turntable',
    blurbs: ['Belt drive turntable. Needs a belt.', 'Record player, spins, dust cover has a crack.'],
  },
  receiver: {
    id: 'receiver', name: 'receiver', value: 120, size: 'M', scene: 'audioTech', art: 'item.receiver',
    blurbs: ['Silver face receiver. All lights work but one.', 'Heavy old receiver. Left channel is shy.'],
  },
  tv: {
    id: 'tv', name: 'tube tv', value: 90, size: 'L', scene: 'audioTech', art: 'item.tv',
    blurbs: ['Old tube TV. Gamers want these apparently.', 'Works. Weighs as much as a person.'],
  },
  lamp: {
    id: 'lamp', name: 'brass lamp', value: 60, size: 'S', scene: 'home', art: 'item.lamp',
    blurbs: ['Solid brass lamp. Heavy. They dont make them like this.', 'Vintage lamp, shade included, bulb not included.'],
  },
  chair: {
    id: 'chair', name: 'office chair', value: 110, size: 'M', scene: 'home', art: 'item.chair',
    blurbs: ['Executive chair from my old office. Real leather I think.', 'Office chair. Goes up and down. Mostly up.'],
  },
  drill: {
    id: 'drill', name: 'power drill', value: 70, size: 'S', scene: 'tools', art: 'item.drill',
    blurbs: ['Drill with two batteries. One holds a charge.', 'Good drill. Case is long gone.'],
  },
  records: {
    id: 'records', name: 'record crate', value: 80, size: 'S', scene: 'vintage', art: 'item.records',
    blurbs: ['Crate of LPs from the attic. Not sorted.', 'About 40 records. Some are probably good.'],
  },
};

/** What is in the box of junk you start the run with. */
export const STARTER_STOCK = ['drill', 'tv'];

export const SCENE_LABELS = {
  audioTech: 'Audio & Tech',
  home: 'Home & Furniture',
  vintage: 'Vintage & Collectibles',
  tools: 'Tools & Appliances',
} as const;
