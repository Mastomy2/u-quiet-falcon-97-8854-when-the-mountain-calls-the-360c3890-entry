// World generation: one seeded mountain pass of nine connected regions. The grid is
// 62 x 34; each region is 19 x 10, divider walls carry one gate each, and the outer
// border is rock. Gear is placed in earlier regions than the danger it opens, so the
// pass is always finishable, and the quest target is always reachable on plain floor.

import { GRID, REGION, REGIONS, GEAR, QUESTS, ENEMY } from './config.js';
import { createRandom, int, pick, shuffled } from './random.js';

const WALL = '#';
const GATE = '+';

/** Region (rx, ry) rectangle, in grid cells. */
export function regionRect(index) {
  const rx = index % REGION.cols;
  const ry = Math.floor(index / REGION.cols);
  return { x0: 1 + rx * 20, y0: 1 + ry * 11, x1: 1 + rx * 20 + 18, y1: 1 + ry * 11 + 9 };
}

export function regionAt(x, y) {
  if (x < 1 || x > 60 || y < 1 || y > 32) return 0;
  const rx = Math.min(2, Math.floor((x - 1) / 20));
  const ry = Math.min(2, Math.floor((y - 1) / 11));
  return ry * 3 + rx;
}

/** The gate cells between two neighbouring regions, or null when they do not touch. */
export function gateBetween(a, b) {
  const ra = regionRect(a);
  const rb = regionRect(b);
  // Horizontal neighbours: a is left of b, the divider wall is just past a's right edge.
  if (ra.y0 === rb.y0 && Math.abs(a - b) === 1) {
    const left = a < b ? ra : rb;
    return { x: left.x1 + 1, y: left.y0 + 5 };
  }
  // Vertical neighbours: a is above b, the divider wall is just past a's bottom edge.
  if (ra.x0 === rb.x0 && Math.abs(a - b) === 3) {
    const top = a < b ? ra : rb;
    return { x: top.x0 + 9, y: top.y1 + 1 };
  }
  return null;
}

function randomFloorCell(random, grid, index, avoid) {
  const r = regionRect(index);
  for (let tries = 0; tries < 60; tries += 1) {
    const x = int(random, r.x0, r.x1);
    const y = int(random, r.y0, r.y1);
    if (grid[y][x] === '.' || grid[y][x] === ',' || grid[y][x] === '*') {
      if (avoid && avoid.some((c) => c.x === x && c.y === y)) continue;
      return { x, y };
    }
  }
  return { x: r.x0 + 9, y: r.y0 + 5 };
}

function floodReachable(grid, sx, sy) {
  const seen = new Set([`${sx},${sy}`]);
  const queue = [{ x: sx, y: sy }];
  const open = (ch) => ch === '.' || ch === ',' || ch === '*' || ch === '+' || ch === '=';
  while (queue.length > 0) {
    const c = queue.pop();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = c.x + dx;
      const ny = c.y + dy;
      const key = `${nx},${ny}`;
      if (nx < 0 || ny < 0 || nx >= GRID.cols || ny >= GRID.rows || seen.has(key)) continue;
      if (!open(grid[ny][nx])) continue;
      seen.add(key);
      queue.push({ x: nx, y: ny });
    }
  }
  return seen;
}

export function buildWorld(seed) {
  const random = createRandom(seed);
  const grid = [];
  for (let y = 0; y < GRID.rows; y += 1) grid.push(new Array(GRID.cols).fill(WALL));

  // Carve the nine region interiors with their theme floors.
  for (let i = 0; i < 9; i += 1) {
    const r = regionRect(i);
    const theme = REGIONS[i].theme;
    for (let y = r.y0; y <= r.y1; y += 1) {
      for (let x = r.x0; x <= r.x1; x += 1) {
        if (theme === 'pines') grid[y][x] = random() < 0.55 ? ',' : '.';
        else if (theme === 'ice') grid[y][x] = random() < 0.6 ? '*' : '.';
        else if (theme === 'summit') grid[y][x] = random() < 0.25 ? '^' : '.';
        else grid[y][x] = '.';
      }
    }
  }

  // Gates: one '+' in every shared divider wall.
  const gates = [];
  for (let i = 0; i < 9; i += 1) {
    const rx = i % 3;
    const ry = Math.floor(i / 3);
    if (rx < 2) {
      const g = gateBetween(i, i + 1);
      grid[g.y][g.x] = GATE;
      gates.push(g);
    }
    if (ry < 2) {
      const g = gateBetween(i, i + 3);
      grid[g.y][g.x] = GATE;
      gates.push(g);
    }
  }

  const playerStart = { x: 10, y: 6 };
  const avoid = [playerStart, ...gates];

  // Theme decoration: blocked terrain that shapes, never seals, a region. Nothing
  // is placed beside a gate: a single-cell gate with blocked approaches would seal
  // a region shut.
  const nearGate = (x, y) => gates.some((g) => Math.abs(g.x - x) <= 1 && Math.abs(g.y - y) <= 1);
  const scatter = (index, ch, count, floorOk) => {
    for (let n = 0; n < count; n += 1) {
      const c = randomFloorCell(random, grid, index, avoid);
      if (nearGate(c.x, c.y)) continue;
      if (floorOk && !floorOk(c)) continue;
      grid[c.y][c.x] = ch;
    }
  };
  scatter(1, 'T', 26);
  scatter(2, '^', 16);
  scatter(2, 'o', 6);
  scatter(5, 'o', 14);
  scatter(6, 'C', 10);
  scatter(7, 'o', 8);
  scatter(8, '^', 14);
  scatter(4, '%', 6);
  scatter(0, 'T', 4);
  // Campfire at Base Camp, shrine stones at the Old Shrine.
  grid[4][8] = 'f';
  grid[4][12] = 'f';

  // The river: a '~' band across the River Crossing with one '=' bridge.
  const river = regionRect(3);
  const bridgeX = int(random, river.x0 + 4, river.x1 - 4);
  for (let x = river.x0; x <= river.x1; x += 1) {
    if (x !== bridgeX) grid[river.y0 + 5][x] = '~';
  }
  grid[river.y0 + 5][bridgeX] = '=';

  // The quest: one type per seed, one target region, one true clue.
  const questKey = pick(random, ['relic', 'curse', 'beast']);
  const quest = QUESTS[questKey];
  const targetRegion = int(random, 3, 8);
  const target = randomFloorCell(random, grid, targetRegion, avoid);
  if (questKey === 'relic') grid[target.y][target.x] = '$';
  if (questKey === 'curse') grid[target.y][target.x] = 'A';
  const clueText = `The ${quest.targetName} lies ${REGIONS[targetRegion].clue} — in ${REGIONS[targetRegion].name}, region ${targetRegion + 1} of 9.`;
  const decoyRegions = shuffled(random, [0, 1, 2, 3, 4, 5, 6, 7, 8].filter((i) => i !== targetRegion)).slice(0, 2);
  const decoys = decoyRegions.map((i) => `A torn page claims it lies in ${REGIONS[i].name} — the weathered map disagrees.`);

  // Gear: each piece sits in a region before the danger it opens.
  const gearSpots = [
    ['rope', 1], ['torch', 2], ['blade', 4], ['lantern', 4], ['crampons', 5],
  ];
  const items = gearSpots.map(([key, region]) => {
    const c = randomFloorCell(random, grid, region, [...avoid, target]);
    return { x: c.x, y: c.y, gear: key, ch: GEAR[key].ch, taken: false };
  });
  for (const region of [0, 1, 4]) {
    const c = randomFloorCell(random, grid, region, [...avoid, target]);
    items.push({ x: c.x, y: c.y, gear: 'herbs', ch: GEAR.herbs.ch, taken: false });
  }

  // Enemies: wolves in the wild regions, bats in the cave, a warden on the gate into
  // the target region, and the Beast itself when the quest is to drive it out.
  const enemies = [];
  const addEnemy = (type, region, nearGate, gateFrom) => {
    let c;
    if (nearGate) {
      // Stand one cell inside gateFrom's region, beside the gate.
      const r = regionRect(gateFrom);
      const gx = Math.max(r.x0, Math.min(r.x1, nearGate.x));
      const gy = Math.max(r.y0, Math.min(r.y1, nearGate.y));
      c = { x: gx, y: gy };
      if (grid[c.y][c.x] === WALL || grid[c.y][c.x] === '~' || grid[c.y][c.x] === 'C') {
        c = randomFloorCell(random, grid, gateFrom, [...avoid, target]);
      }
    } else {
      c = randomFloorCell(random, grid, region, [...avoid, target]);
    }
    enemies.push({ x: c.x, y: c.y, type, hp: ENEMY[type].hp, quest: false });
    return enemies[enemies.length - 1];
  };
  addEnemy('wolf', 1);
  addEnemy('wolf', 2);
  addEnemy('wolf', 7);
  addEnemy('bat', 5);
  addEnemy('bat', 5);
  // The warden guards the gate from the region beside the target into the target.
  const neighbours = [targetRegion - 1, targetRegion + 1, targetRegion - 3, targetRegion + 3]
    .filter((i) => i >= 0 && i < 9);
  const wardenFrom = neighbours[Math.floor(random() * neighbours.length)];
  const wardenGate = gateBetween(wardenFrom, targetRegion);
  const warden = addEnemy('warden', wardenFrom, wardenGate, wardenFrom);
  if (questKey === 'beast') {
    const beast = addEnemy('beast', targetRegion);
    beast.quest = true;
    beast.x = target.x;
    beast.y = target.y;
  }

  // The target must be reachable on plain floor (no rope, no crampons needed).
  const reached = floodReachable(grid, playerStart.x, playerStart.y);
  if (!reached.has(`${target.x},${target.y}`)) {
    const r = regionRect(targetRegion);
    target.x = r.x0 + 9;
    target.y = r.y0 + 5;
    if (questKey === 'relic') grid[target.y][target.x] = '$';
    if (questKey === 'curse') grid[target.y][target.x] = 'A';
    if (questKey === 'beast') {
      const beast = enemies.find((e) => e.quest);
      beast.x = target.x;
      beast.y = target.y;
    }
  }

  return {
    seed,
    grid,
    gates,
    playerStart,
    items,
    enemies,
    warden,
    quest,
    target,
    targetRegion,
    clueText,
    decoys,
  };
}
