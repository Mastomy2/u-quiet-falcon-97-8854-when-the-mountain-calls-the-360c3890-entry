// The game state and its rules: one keyboard turn per step, gear that gates danger,
// enemies that chase and strike, a warden that offers a real choice, and a pass that
// changes once the quest is done and the adventurer turns for home.

import { GRID, PLAYER, ENEMY, GEAR, REGIONS } from './config.js';
import { buildWorld, regionAt } from './gen.js';
import { createRandom } from './random.js';

export const EVENT_NONE = 0;
export const EVENT_HIT = 1;
export const EVENT_OVER = 2;
export const EVENT_WIN = 4;

const WALL = '#';
const BLOCKED = new Set(['#', 'T', 'o', '^', '%', 'f']);

/** Is (x, y) open ground for the player, given the gear carried? */
export function playerWalkable(world, x, y) {
  if (x < 0 || y < 0 || x >= GRID.cols || y >= GRID.rows) return false;
  const ch = world.grid[y][x];
  if (BLOCKED.has(ch)) return false;
  if (ch === '~') return world.gear.has('rope');
  if (ch === 'C') return world.gear.has('crampons');
  return true;
}

function enemyAt(world, x, y) {
  return world.enemies.find((e) => e.x === x && e.y === y && e.hp > 0);
}

/** The living enemy on a cell, if any — for the autopilot's choices. */
export function enemyAtCell(world, x, y) {
  return enemyAt(world, x, y) ?? null;
}

function itemAt(world, x, y) {
  return world.items.find((i) => i.x === x && i.y === y && !i.taken);
}

export function createWorld(seed) {
  const built = buildWorld(seed);
  const world = {
    seed,
    rng: createRandom((seed ^ 0x9e3779b9) >>> 0),
    grid: built.grid,
    gates: built.gates,
    quest: built.quest,
    target: built.target,
    targetRegion: built.targetRegion,
    clueText: built.clueText,
    decoys: built.decoys,
    warden: built.warden,
    player: { x: built.playerStart.x, y: built.playerStart.y, hp: PLAYER.hp },
    items: built.items,
    enemies: built.enemies,
    gear: new Set(),
    turns: 0,
    kills: 0,
    questDone: false,
    changed: false,
    over: false,
    won: false,
    outcome: '',
    visited: new Set([0]),
    log: [],
    prompt: null,
  };
  say(world, `Seed ${seed} — ${world.quest.name}.`, 'info');
  say(world, `Clue (weathered map): ${world.clueText}`, 'good');
  for (const d of world.decoys) say(world, d, 'info');
  say(world, 'Reach the quest, then return to Base Camp. Arrow keys / WASD to move.', 'info');
  return world;
}

export function say(world, text, kind) {
  // Never repeat the same line twice in a row: a bumped wall says it once.
  const last = world.log[world.log.length - 1];
  if (last && last.text === text) return;
  world.log.push({ text, kind: kind ?? 'info' });
  if (world.log.length > 60) world.log.shift();
}

/** The region the player stands in, 0 to 8. */
export function playerRegion(world) {
  return regionAt(world.player.x, world.player.y);
}

/** The warden adjacent to the player, if any — the encounter with a real choice. */
function adjacentWarden(world) {
  const { x, y } = world.player;
  return world.enemies.find(
    (e) => e.type === 'warden' && e.hp > 0 && Math.abs(e.x - x) + Math.abs(e.y - y) === 1,
  ) ?? null;
}

function refreshPrompt(world) {
  const w = adjacentWarden(world);
  if (w && !world.over) {
    world.prompt = world.gear.has('torch')
      ? 'The Stone Warden blocks the pass — [A]ttack it, [T] lure it off with your torch, or walk away.'
      : 'The Stone Warden blocks the pass — [A]ttack it, or walk away. A torch could lure it off.';
  } else {
    world.prompt = null;
  }
}

/** The pass changes behind the adventurer: rockfall seals old ground, a new gap opens. */
function changePass(world) {
  if (world.changed) return;
  world.changed = true;
  const random = world.rng;
  let sealed = 0;
  for (let tries = 0; tries < 200 && sealed < 9; tries += 1) {
    const x = 1 + Math.floor(random() * 60);
    const y = 1 + Math.floor(random() * 32);
    const ch = world.grid[y][x];
    if (ch !== '.' && ch !== ',' && ch !== '*') continue;
    if (Math.abs(x - world.player.x) + Math.abs(y - world.player.y) < 4) continue;
    if (world.gates.some((g) => g.x === x && g.y === y)) continue;
    if (world.target.x === x && world.target.y === y) continue;
    world.grid[y][x] = '#';
    sealed += 1;
  }
  // A new gap opens in a divider wall the adventurer has not used.
  const walls = [];
  for (let x = 1; x < GRID.cols - 1; x += 1) {
    if (world.grid[11][x] === WALL && x !== 20 && x !== 40) walls.push({ x, y: 11 });
    if (world.grid[22][x] === WALL && x !== 20 && x !== 40) walls.push({ x, y: 22 });
  }
  for (let y = 1; y < GRID.rows - 1; y += 1) {
    if (world.grid[y][20] === WALL && y !== 11 && y !== 22) walls.push({ x: 20, y });
    if (world.grid[y][40] === WALL && y !== 11 && y !== 22) walls.push({ x: 40, y });
  }
  if (walls.length > 0) {
    const gap = walls[Math.floor(random() * walls.length)];
    world.grid[gap.y][gap.x] = '+';
  }
  // Wolves move into the changed pass.
  for (const region of [1, 2, 7]) {
    const r = regionRectOf(region);
    const x = r.x0 + 2 + Math.floor(random() * 15);
    const y = r.y0 + 2 + Math.floor(random() * 6);
    if (world.grid[y][x] === '.' || world.grid[y][x] === ',') {
      world.enemies.push({ x, y, type: 'wolf', hp: ENEMY.wolf.hp, quest: false });
    }
  }
  say(world, 'THE PASS HAS CHANGED behind you — rockfall seals the old trail, a new gap opens, wolves move in.', 'bad');
}

function regionRectOf(index) {
  const rx = index % 3;
  const ry = Math.floor(index / 3);
  return { x0: 1 + rx * 20, y0: 1 + ry * 11, x1: 1 + rx * 20 + 18, y1: 1 + ry * 11 + 9 };
}

function completeQuest(world) {
  world.questDone = true;
  say(world, world.quest.winLine, 'good');
  say(world, 'Now return to Base Camp (region 1) to finish the run.', 'good');
  changePass(world);
}

function attack(world, enemy) {
  let damage = PLAYER.attack;
  if (enemy.type === 'beast' && !world.gear.has('blade')) {
    say(world, `Your blade glances off the Beast — only silver wounds it. It snarls, enraged.`, 'bad');
    world.player.hp -= 1;
    return;
  }
  if (enemy.type === 'beast' && world.gear.has('blade')) damage = 6;
  enemy.hp -= damage;
  say(world, `You strike the ${ENEMY[enemy.type].name} for ${damage}.`, 'info');
  if (enemy.hp <= 0) {
    world.kills += 1;
    say(world, `The ${ENEMY[enemy.type].name} falls.`, 'good');
    if (enemy.quest) completeQuest(world);
  }
}

function lureWarden(world, warden) {
  if (!world.gear.has('torch')) return false;
  world.gear.delete('torch');
  // The warden follows the torchlight three cells away from its post.
  const dx = Math.sign(warden.x - world.player.x) || 1;
  const dy = Math.sign(warden.y - world.player.y) || 0;
  for (let step = 0; step < 3; step += 1) {
    const nx = warden.x + dx;
    const ny = warden.y + dy;
    if (!playerWalkable(world, nx, ny) || enemyAt(world, nx, ny)) break;
    warden.x = nx;
    warden.y = ny;
  }
  say(world, 'You toss the torch down the trail — the Stone Warden lumbers after its light. The pass is open.', 'good');
  return true;
}

function enemyTurn(world, random) {
  for (const enemy of world.enemies) {
    if (enemy.hp <= 0 || world.over) continue;
    const dist = Math.abs(enemy.x - world.player.x) + Math.abs(enemy.y - world.player.y);
    const spec = ENEMY[enemy.type];
    if (dist === 1) {
      world.player.hp -= spec.attack;
      say(world, `The ${spec.name} hits you for ${spec.attack}. HP ${Math.max(0, world.player.hp)}.`, 'bad');
      if (world.player.hp <= 0) {
        world.over = true;
        world.outcome = `You died in ${REGIONS[playerRegion(world)].name} (region ${playerRegion(world) + 1}) after ${world.turns} turns. The mountain keeps its dead.`;
        say(world, world.outcome, 'bad');
      }
      continue;
    }
    if (dist > spec.chase) {
      if (random() < 0.3) {
        const [dx, dy] = [[1, 0], [-1, 0], [0, 1], [0, -1]][Math.floor(random() * 4)];
        const nx = enemy.x + dx;
        const ny = enemy.y + dy;
        if (playerWalkable(world, nx, ny) && !enemyAt(world, nx, ny)) {
          enemy.x = nx;
          enemy.y = ny;
        }
      }
      continue;
    }
    const options = [[1, 0], [-1, 0], [0, 1], [0, -1]]
      .map(([dx, dy]) => ({ dx, dy, d: Math.abs(enemy.x + dx - world.player.x) + Math.abs(enemy.y + dy - world.player.y) }))
      .filter((o) => playerWalkable(world, enemy.x + o.dx, enemy.y + o.dy) && !enemyAt(world, enemy.x + o.dx, enemy.y + o.dy))
      .sort((a, b) => a.d - b.d);
    if (options.length > 0 && options[0].d < dist) {
      enemy.x += options[0].dx;
      enemy.y += options[0].dy;
    }
  }
}

/**
 * One turn. `action` is { dx, dy } to move, { wait: true } to hold, { useHerbs: true }
 * to chew herbs, or { lure: true } to lure an adjacent warden with the torch.
 * Returns an event mask (EVENT_HIT when the player was hurt this turn).
 */
export function stepWorld(world, action) {
  if (world.over) return EVENT_NONE;
  const random = world.rng;
  let events = EVENT_NONE;
  const hpBefore = world.player.hp;

  if (action.useHerbs) {
    if (world.gear.has('herbs')) {
      world.gear.delete('herbs');
      world.player.hp = Math.min(PLAYER.hp, world.player.hp + 8);
      say(world, `You chew mountain herbs. HP ${world.player.hp}.`, 'good');
    } else {
      say(world, 'No herbs in your pack.', 'info');
    }
  } else if (action.lure) {
    const w = adjacentWarden(world);
    if (w) lureWarden(world, w);
    else say(world, 'No warden beside you to lure.', 'info');
  } else if (action.dx !== undefined) {
    const nx = world.player.x + action.dx;
    const ny = world.player.y + action.dy;
    const foe = enemyAt(world, nx, ny);
    if (foe) {
      attack(world, foe);
    } else if (playerWalkable(world, nx, ny)) {
      world.player.x = nx;
      world.player.y = ny;
      const region = playerRegion(world);
      if (!world.visited.has(region)) {
        world.visited.add(region);
        say(world, `Region ${region + 1} of 9 — ${REGIONS[region].name}.`, 'info');
      }
      const item = itemAt(world, nx, ny);
      if (item) {
        item.taken = true;
        world.gear.add(item.gear);
        say(world, `Picked up: ${GEAR[item.gear].name} — ${GEAR[item.gear].blurb}`, 'good');
      }
      const ch = world.grid[ny][nx];
      if (world.quest.key === 'relic' && ch === '$' && nx === world.target.x && ny === world.target.y) {
        completeQuest(world);
      } else if (world.quest.key === 'curse' && ch === 'A' && nx === world.target.x && ny === world.target.y) {
        completeQuest(world);
      }
      if (world.questDone && region === 0 && !world.over) {
        world.over = true;
        world.won = true;
        world.finalTurns = world.turns + 1;
        world.outcome = `${world.quest.name} — done in ${world.finalTurns} turns, ${world.kills} foe(s) felled. You descend as the sun breaks over the pass.`;
        say(world, world.outcome, 'good');
        return EVENT_WIN;
      }
    } else {
      const ch = world.grid[ny] ? world.grid[ny][nx] : '#';
      if (ch === '~') say(world, 'The river is too cold and fast — a rope could carry you across.', 'info');
      else if (ch === 'C') say(world, 'Sheer blue ice blocks the way — crampons could grip it.', 'info');
      else if (ch === '#') say(world, 'Rock. The mountain says no.', 'info');
    }
  }

  world.turns += 1;
  if (!world.over) enemyTurn(world, random);
  if (world.player.hp < hpBefore) events |= EVENT_HIT;
  if (world.over) events |= world.won ? EVENT_WIN : EVENT_OVER;
  refreshPrompt(world);
  return events;
}

/** Breadth-first path over ground the player can walk, routing around living foes
 * (except when the destination itself holds one). A foe can seal a one-cell gate,
 * so when no clean path exists the search runs again allowing foes on the way —
 * the autopilot then fights through instead of giving up. */
export function findPath(world, sx, sy, tx, ty) {
  const found = bfsPath(world, sx, sy, tx, ty, true);
  if (found !== null) return found;
  return bfsPath(world, sx, sy, tx, ty, false);
}

function bfsPath(world, sx, sy, tx, ty, avoidFoes) {
  const key = (x, y) => `${x},${y}`;
  const prev = new Map([[key(sx, sy), null]]);
  const queue = [{ x: sx, y: sy }];
  while (queue.length > 0) {
    const c = queue.shift();
    if (c.x === tx && c.y === ty) {
      const path = [];
      let cur = key(tx, ty);
      while (cur !== key(sx, sy)) {
        const [x, y] = cur.split(',').map(Number);
        path.unshift({ x, y });
        cur = prev.get(cur);
      }
      return path;
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = c.x + dx;
      const ny = c.y + dy;
      if (!playerWalkable(world, nx, ny) || prev.has(key(nx, ny))) continue;
      if (avoidFoes && !(nx === tx && ny === ty) && enemyAt(world, nx, ny)) continue;
      prev.set(key(nx, ny), key(c.x, c.y));
      queue.push({ x: nx, y: ny });
    }
  }
  return null;
}

/** Reset the world to a fresh run on the same seed. */
export function resetWorld(world) {
  const fresh = createWorld(world.seed);
  for (const k of Object.keys(world)) delete world[k];
  Object.assign(world, fresh);
}
