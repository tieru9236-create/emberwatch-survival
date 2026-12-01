// EMBERWATCH — Configuration, Biomes, 14 Craftable Recipes, Threats & Balance

export const WORLD_COLS = 56;
export const WORLD_ROWS = 40;
export const TILE_SIZE = 44;
export const WORLD_W = WORLD_COLS * TILE_SIZE;
export const WORLD_H = WORLD_ROWS * TILE_SIZE;

export const DAY_DURATION_SEC = 75; // full day/night cycle in seconds
export const TARGET_DAYS = 5;

export const BIOMES = {
  PINEWOOD: { id: 'pinewood', name: 'Pinewood', color: '#264138', accent: '#233c34', cold: 0.7 },
  FROST_CRAG: { id: 'crag', name: 'Frost Crag', color: '#455562', accent: '#41505c', cold: 1.0 },
  SNOWFIELD: { id: 'snow', name: 'Snowfield', color: '#cad7e2', accent: '#c3d1dd', cold: 1.25 },
  FROZEN_LAKE: { id: 'lake', name: 'Frozen Lake', color: '#6ba0bc', accent: '#6498b4', cold: 1.4, slippery: true },
  RUINS: { id: 'ruins', name: 'Ancient Ruins', color: '#504c59', accent: '#4b4754', cold: 0.9 },
  EMBER_VENT: { id: 'vent', name: 'Ember Vent', color: '#4a352f', accent: '#52382e', cold: -0.6 },
};

export const RESOURCES = {
  wood: { id: 'wood', name: 'Timber', color: '#b57845', icon: 'W' },
  stone: { id: 'stone', name: 'Flint', color: '#9aa7b4', icon: 'S' },
  berry: { id: 'berry', name: 'Berries', color: '#e6556b', icon: 'B' },
  iron: { id: 'iron', name: 'Iron Ore', color: '#7cc4d9', icon: 'I' },
  resin: { id: 'resin', name: 'Ember Resin', color: '#ff9436', icon: 'R' },
  coil: { id: 'coil', name: 'Relic Coil', color: '#ffd452', icon: 'C' },
  ration: { id: 'ration', name: 'Cooked Ration', color: '#f2a857', icon: 'F' },
  salve: { id: 'salve', name: 'Herbal Salve', color: '#5ce08b', icon: 'H' },
};

export const RECIPES = [
  // Structures (placed in world)
  {
    id: 'campfire',
    name: 'Campfire',
    kind: 'structure',
    desc: 'Warmth aura + bright night light',
    cost: { wood: 4, stone: 2 },
    hp: 90,
    radius: 22,
    light: 240,
    warmth: 18,
    key: '1',
  },
  {
    id: 'wall',
    name: 'Timber Wall',
    kind: 'structure',
    desc: 'Sturdy palisade blocking night raids',
    cost: { wood: 3, stone: 1 },
    hp: 180,
    radius: 21,
    key: '2',
  },
  {
    id: 'spikes',
    name: 'Spike Trap',
    kind: 'structure',
    desc: 'Damages & slows enemies crossing it',
    cost: { wood: 2, stone: 2 },
    hp: 110,
    radius: 18,
    damage: 18,
    key: '3',
  },
  {
    id: 'watchtower',
    name: 'Watchtower',
    kind: 'structure',
    desc: 'Auto-fires flare bolts at nearby threats',
    cost: { wood: 6, stone: 4, iron: 2 },
    hp: 220,
    radius: 24,
    light: 170,
    range: 270,
    fireRate: 1.15,
    damage: 24,
    key: '4',
  },
  {
    id: 'forge',
    name: 'Smelter Forge',
    kind: 'structure',
    desc: 'Refines iron & boosts nearby warmth',
    cost: { stone: 6, iron: 2, resin: 1 },
    hp: 200,
    radius: 23,
    light: 150,
    warmth: 12,
    key: '5',
  },
  {
    id: 'beacon',
    name: 'Signal Beacon',
    kind: 'structure',
    desc: 'RESCUE GOAL: Ignite to signal rescue ship',
    cost: { wood: 8, stone: 6, iron: 4, resin: 3, coil: 2 },
    hp: 400,
    radius: 30,
    light: 360,
    warmth: 24,
    key: '6',
  },
  // Gear & Consumables
  {
    id: 'axe',
    name: 'Stone Axe',
    kind: 'gear',
    slot: 'tool',
    desc: '2x Timber harvest speed',
    cost: { wood: 2, stone: 2 },
  },
  {
    id: 'pickaxe',
    name: 'Iron Pickaxe',
    kind: 'gear',
    slot: 'pick',
    desc: '2x Flint & Iron yield',
    cost: { wood: 2, iron: 2 },
  },
  {
    id: 'spear',
    name: 'Hunting Spear',
    kind: 'gear',
    slot: 'weapon',
    desc: 'High reach & +18 melee damage',
    cost: { wood: 3, stone: 2, iron: 1 },
  },
  {
    id: 'torch',
    name: 'Ember Torch',
    kind: 'gear',
    slot: 'light',
    desc: 'Portable night glow & +4 warmth',
    cost: { wood: 2, resin: 1 },
  },
  {
    id: 'cloak',
    name: 'Fur Cloak',
    kind: 'gear',
    slot: 'armor',
    desc: '-45% cold drain & +25 max HP',
    cost: { wood: 2, berry: 2, resin: 1 },
  },
  {
    id: 'lantern',
    name: 'Flare Bow',
    kind: 'gear',
    slot: 'ranged',
    desc: 'Right-click to shoot burning bolts',
    cost: { wood: 4, iron: 2, resin: 2 },
  },
  {
    id: 'ration',
    name: 'Cooked Ration',
    kind: 'consumable',
    desc: 'Restores +42 Hunger & +10 Warmth',
    cost: { berry: 2, wood: 1 },
  },
  {
    id: 'salve',
    name: 'Herbal Salve',
    kind: 'consumable',
    desc: 'Restores +40 Health immediately',
    cost: { berry: 2, resin: 1 },
  },
];

export const ENEMY_TYPES = {
  wolf: {
    id: 'wolf',
    name: 'Frost Wolf',
    hp: 55,
    speed: 112,
    damage: 11,
    radius: 14,
    color: '#9fb4c7',
    eyeColor: '#7af0ff',
    score: 120,
    drop: 'berry',
  },
  stalker: {
    id: 'stalker',
    name: 'Shadow Stalker',
    hp: 78,
    speed: 132,
    damage: 15,
    radius: 15,
    color: '#2c2238',
    eyeColor: '#ff5277',
    score: 210,
    drop: 'resin',
  },
  brute: {
    id: 'brute',
    name: 'Rime Brute',
    hp: 175,
    speed: 74,
    damage: 24,
    radius: 22,
    color: '#537b96',
    eyeColor: '#ffb347',
    score: 380,
    drop: 'iron',
  },
};
