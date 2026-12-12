// Mistveil Maze — tuning, palette and difficulty table.
// Everything visual is drawn at run time on a 1280x720 canvas; no assets.

export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 720;

// The play field: the maze board sits left, the side panel right.
export const BOARD_X = 24;
export const BOARD_Y = 84;
export const BOARD_W = 880;
export const BOARD_H = 612;
export const PANEL_X = 928;
export const PANEL_W = 328;

// Three difficulties: grid size in cells, fog sight radius in cells,
// shard (collectible) count and the par time in seconds for a 3-star run.
export const DIFFICULTIES = [
  { id: 'wander', name: 'Wanderer', cn: '漫游', cols: 17, rows: 13, sight: 3.4, shards: 4, par: 75 },
  { id: 'seeker', name: 'Seeker', cn: '寻光', cols: 23, rows: 17, sight: 3.0, shards: 6, par: 150 },
  { id: 'master', name: 'Master', cn: '破雾', cols: 29, rows: 21, sight: 2.6, shards: 8, par: 260 },
];

export const LEVELS_PER_RUN = 3; // a run chains three mazes, sizes grow

// Original palette: deep indigo night, mist teal, lantern amber.
export const COLORS = {
  bg: '#0d1026',
  bgGlow: '#1a1f42',
  wall: '#2e3a6e',
  wallTop: '#46579c',
  wallSide: '#232c56',
  floor: '#171c3d',
  floorAlt: '#1b2147',
  fog: '#07081a',
  player: '#ffd166',
  playerTrim: '#f4842b',
  exit: '#5ef2c8',
  exitCore: '#eafff7',
  shard: '#ff8fab',
  shardCore: '#fff0f3',
  text: '#eef1ff',
  dim: '#9aa5d9',
  accent: '#7c8cff',
  panel: '#131838',
  panelLine: '#2c3568',
  danger: '#ff6b81',
};
