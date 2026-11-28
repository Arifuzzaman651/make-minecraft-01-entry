// Flipwild: tunables, block palette and the shape of the two islands.
// The world is a voxel grid: y grows up, gravity points down until it doesn't.

export const CHUNK = 16;
export const WORLD_LIMIT = 44;
export const VOID_LOW = -34;
export const VOID_HIGH = 118;

export const LOWER = { cx: 0, cz: 0, radius: 27, surface: 14 };
export const UPPER = { cx: 0, cz: 0, radius: 24, underside: 64 };

export const GRAVITY = 27;
export const WALK_SPEED = 5.9;
export const JUMP_SPEED = 8.6;
export const REACH = 6.6;

export const SHARDS_TO_WIN = 8;
export const HEARTS = 3;

export const SPAWN = { x: 0.5, z: 9.5 };

// id: air 0, grass 1, dirt 2, stone 3, wood 4, leaf 5, crystal 6, glow 7, root 8
export const BLOCKS = {
  0: { name: 'air', solid: false },
  1: { name: 'grass', solid: true, top: '#699c45', side: '#7a5c3c', bottom: '#6b4b2e' },
  2: { name: 'dirt', solid: true, top: '#6c4c2f', side: '#6c4c2f', bottom: '#5c4128' },
  3: { name: 'stone', solid: true, top: '#848b92', side: '#767d85', bottom: '#6a7078' },
  4: { name: 'wood', solid: true, top: '#a8834f', side: '#66472a', bottom: '#a8834f' },
  5: { name: 'leaf', solid: true, top: '#4d8a52', side: '#3f7a48', bottom: '#356a3d' },
  6: { name: 'crystal', solid: true, top: '#6ff0de', side: '#37c9c4', bottom: '#25a8a8' },
  7: { name: 'glow', solid: true, top: '#ffc46b', side: '#ffab4d', bottom: '#e08a34' },
  8: { name: 'root', solid: true, top: '#4b3a26', side: '#4b3a26', bottom: '#3d2f1e' },
};

// The blocks a player can carry and place, in hotbar order.
export const HOTBAR = [
  { id: 2, key: '1' },
  { id: 3, key: '2' },
  { id: 4, key: '3' },
  { id: 1, key: '4' },
  { id: 7, key: '5' },
];

export const START_PACK = [
  [2, 10],
  [3, 8],
  [4, 6],
  [1, 6],
  [7, 3],
];

export function blockColor(id, face) {
  const block = BLOCKS[id];
  if (!block) return '#ff00ff';
  return block[face] ?? block.side ?? block.top ?? '#888';
}
