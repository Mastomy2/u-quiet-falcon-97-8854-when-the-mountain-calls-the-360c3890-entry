// Every tuning number, colour and name in one place. The pass is one grid of 62 x 34
// cells, split into nine regions in a 3 x 3 layout; the renderer scales the grid to a
// fixed 1280 x 800 canvas, so no rule below depends on the window size.

export const STEP = 1 / 60;
export const GRID = { cols: 62, rows: 34 };
export const REGION = { cols: 3, rows: 3, w: 20, h: 11 };

/** Canvas layout: the map on the left, the quest panel on the right. */
export const VIEW = {
  width: 1280,
  height: 800,
  cellW: 15,
  cellH: 21,
  mapX: 14,
  mapY: 46,
  panelX: 962,
  panelW: 304,
  titleY: 30,
};

export const PLAYER = { hp: 24, attack: 3, sight: 9, darkSight: 3 };

export const ENEMY = {
  wolf: { ch: 'w', name: 'Grey Wolf', hp: 5, attack: 2, color: '#c9a86a', chase: 7 },
  bat: { ch: 'b', name: 'Cave Bat', hp: 3, attack: 1, color: '#b08fd6', chase: 6 },
  warden: { ch: 'W', name: 'Stone Warden', hp: 12, attack: 3, color: '#d8d8d8', chase: 4 },
  beast: { ch: 'B', name: 'The Beast', hp: 16, attack: 4, color: '#e5534b', chase: 8 },
};

/** Gear: the key opens the danger, the text is what the panel shows. */
export const GEAR = {
  rope: { ch: 'r', name: 'Climbing Rope', blurb: 'Crosses the river on a rope line.' },
  lantern: { ch: 'l', name: 'Storm Lantern', blurb: 'Lights the dark cave. Sight 3 -> 9.' },
  crampons: { ch: 'c', name: 'Crampons', blurb: 'Grips the sheer ice. No more sliding.' },
  torch: { ch: 't', name: 'Pitch Torch', blurb: 'Lures a Stone Warden off its post.' },
  herbs: { ch: 'h', name: 'Mountain Herbs', blurb: 'Press H to chew: restores 8 HP.' },
  blade: { ch: 's', name: 'Silver Blade', blurb: 'The only edge that wounds the Beast.' },
};

export const QUESTS = {
  relic: {
    key: 'relic',
    name: 'Recover the Sun Relic',
    targetCh: '$',
    targetName: 'Sun Relic',
    verb: 'Recover',
    winLine: 'The Sun Relic is yours. Descend before the storm closes the pass.',
  },
  curse: {
    key: 'curse',
    name: 'Break the Stone Curse',
    targetCh: '%',
    targetName: 'Cursed Altar',
    verb: 'Break',
    winLine: 'The altar cracks. The curse lifts like morning fog.',
  },
  beast: {
    key: 'beast',
    name: 'Drive Out the Beast',
    targetCh: 'B',
    targetName: 'The Beast',
    verb: 'Drive out',
    winLine: 'The Beast flees down the far slope. The pass is safe — for now.',
  },
};

/** The nine regions, in reading order. Each has a theme, a floor tint and a true-clue line. */
export const REGIONS = [
  { name: 'Base Camp', theme: 'camp', floor: '.', tint: '#2a2f22', clue: 'the trail starts where the cookfires burn' },
  { name: 'Pine Forest', theme: 'pines', floor: ',', tint: '#1d2b1d', clue: 'where the white pines stand' },
  { name: 'Rocky Slope', theme: 'rocks', floor: '.', tint: '#2b2620', clue: 'among the loose stones' },
  { name: 'River Crossing', theme: 'river', floor: '.', tint: '#1d2733', clue: 'where the cold river sings' },
  { name: 'Old Shrine', theme: 'shrine', floor: '.', tint: '#2b2433', clue: 'beneath the old shrine stones' },
  { name: 'Dark Cave', theme: 'cave', floor: '.', tint: '#17171f', clue: 'past the dark mouth of the cave' },
  { name: 'Ice Field', theme: 'ice', floor: '*', tint: '#1e2a33', clue: 'on the white ice, past the blue crevasse' },
  { name: 'Beast Den', theme: 'den', floor: '.', tint: '#2e2020', clue: 'in the den, where bones lie white' },
  { name: 'The Summit', theme: 'summit', floor: '^', tint: '#2a2f38', clue: 'at the summit cairn, under open sky' },
];

export const PALETTE = {
  backdrop: '#0d0f14',
  title: '#e8c96a',
  text: '#e8e4d8',
  muted: '#8b93a3',
  panel: '#171a21',
  panelEdge: '#2e3442',
  player: '#ffd75e',
  wall: '#5a6272',
  floor: '#3a4152',
  gate: '#e8c96a',
  water: '#4f8fc9',
  pine: '#5da864',
  peak: '#c8ccd4',
  shrine: '#c9a0dc',
  logGood: '#7fd08a',
  logBad: '#e5534b',
  logInfo: '#8fb8d8',
  banner: '#e8c96a',
};

export const FONT = '"DejaVu Sans Mono", "Liberation Mono", Menlo, Consolas, monospace';
export const BEST_KEY = 'mountain-calls.best';
