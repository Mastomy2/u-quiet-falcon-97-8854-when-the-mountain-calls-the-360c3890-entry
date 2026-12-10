// The screenshot scenes behind ?shot=title|encounter|return|end. Each one plays the
// real rules forward from a fresh world, steered by a breadth-first autopilot that
// walks the pass the way a player would, so the frame is what a short game really
// looks like and the same seed always gives the same frame.

import { findPath, stepWorld, enemyAtCell, EVENT_OVER, EVENT_WIN } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/** Walk the autopilot to (tx, ty), one turn per cell, stopping early on death/win
 * or when it stops making progress. It commits to one path and follows it cell by
 * cell — recomputing every step would flip-flop as foes wander — and recomputes
 * only when a step fails to move it (a foe stepped in the way, a fight held it
 * up), so a derailed walk finds its way again instead of pushing at a wall.
 * `opts.lure` (default true) lets it spend the torch on a warden blocking the
 * next cell instead of fighting it. */
function walkTo(world, tx, ty, maxSteps, opts) {
  const lure = opts === undefined || opts.lure !== false;
  const stopWhen = opts !== undefined ? opts.stopWhen : undefined;
  let steps = 0;
  let stuck = 0;
  let recomputes = 0;
  let path = findPath(world, world.player.x, world.player.y, tx, ty);
  let index = 0;
  while (steps < maxSteps && !world.over) {
    if (world.player.x === tx && world.player.y === ty) break;
    if (stopWhen !== undefined && stopWhen(world)) break;
    if (path === null || index >= path.length) {
      if (recomputes >= 10) break;
      recomputes += 1;
      path = findPath(world, world.player.x, world.player.y, tx, ty);
      index = 0;
      if (path === null || path.length === 0) break;
    }
    const cell = path[index];
    // Derailed (a fight held the walk up): recompute instead of pushing sideways.
    if (Math.abs(cell.x - world.player.x) + Math.abs(cell.y - world.player.y) !== 1) {
      if (recomputes >= 10) break;
      recomputes += 1;
      path = findPath(world, world.player.x, world.player.y, tx, ty);
      index = 0;
      if (path === null || path.length === 0) break;
      continue;
    }
    // A warden on the next cell, and a torch in hand: lure it off instead of fighting.
    const foe = enemyAtCell(world, cell.x, cell.y);
    if (lure && foe && foe.type === 'warden' && world.gear.has('torch')) {
      stepWorld(world, { lure: true });
      steps += 1;
      continue;
    }
    // Herbs in the pack and hurt: chew before pressing on.
    if (world.gear.has('herbs') && world.player.hp <= 10) {
      stepWorld(world, { useHerbs: true });
      steps += 1;
      continue;
    }
    const px = world.player.x;
    const py = world.player.y;
    const dx = Math.sign(cell.x - px);
    const dy = Math.sign(cell.y - py);
    const events = stepWorld(world, { dx, dy });
    steps += 1;
    if (events & (EVENT_OVER | EVENT_WIN)) break;
    if (stopWhen !== undefined && stopWhen(world)) break;
    if (world.player.x !== px || world.player.y !== py) {
      index += 1;
      stuck = 0;
    } else {
      stuck += 1;
      if (stuck >= 3) {
        // Held up: fight's not working (or the way is shut) — find another way.
        if (recomputes >= 10) break;
        recomputes += 1;
        path = findPath(world, world.player.x, world.player.y, tx, ty);
        index = 0;
        stuck = 0;
        if (path === null || path.length === 0) break;
      }
    }
  }
  return steps;
}

/** Walk to a cell beside (tx, ty) — the nearest one the autopilot can stand on. */
function walkBeside(world, tx, ty, maxSteps, opts) {
  let best = null;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const nx = tx + dx;
    const ny = ty + dy;
    const path = findPath(world, world.player.x, world.player.y, nx, ny);
    if (path !== null && (best === null || path.length < best.length)) best = { x: nx, y: ny };
  }
  if (best === null) return 0;
  return walkTo(world, best.x, best.y, maxSteps, opts);
}

/** Walk to an item and pick it up, by the rules. */
function collectGear(world, key) {
  const item = world.items.find((i) => i.gear === key && !i.taken);
  if (!item) return;
  walkTo(world, item.x, item.y, 400);
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * title: the opening frame, untouched. encounter: beside the Stone Warden, the
 * choice prompt showing. return: quest done, halfway home through the changed
 * pass. end: quest done and home — the run's outcome on screen.
 */
export function stageShot(name, world) {
  if (name !== 'encounter' && name !== 'return' && name !== 'end') {
    return { screen: SCREEN_TITLE, best: 0 };
  }

  // The autopilot travels prepared: torch for the warden, herbs for the road.
  collectGear(world, 'torch');
  collectGear(world, 'herbs');

  if (name === 'encounter') {
    const warden = world.warden;
    // Walk up to the warden without spending the torch: the shot must show the
    // choice itself, not the lure already spent. Stop as soon as the warden is
    // beside the player — the warden moves too, so a fixed cell would be missed.
    const besideWarden = (w) => Math.abs(w.player.x - w.warden.x) + Math.abs(w.player.y - w.warden.y) === 1;
    walkBeside(world, warden.x, warden.y, 400, { lure: false, stopWhen: besideWarden });
    // If the warden moved, walk beside it again so the prompt shows.
    walkBeside(world, warden.x, warden.y, 20, { lure: false, stopWhen: besideWarden });
    return { screen: world.over ? SCREEN_OVER : SCREEN_PLAY, best: 0 };
  }

  // return and end: finish the quest first, by the rules.
  const target = world.target;
  if (world.quest.key === 'beast') {
    const beast = world.enemies.find((e) => e.quest);
    // Only silver wounds the Beast: fetch the blade before the fight.
    collectGear(world, 'blade');
    walkBeside(world, beast.x, beast.y, 400);
    // Fight until the Beast falls.
    for (let round = 0; round < 40 && !world.questDone && !world.over; round += 1) {
      const dx = Math.sign(beast.x - world.player.x);
      const dy = Math.sign(beast.y - world.player.y);
      if (Math.abs(beast.x - world.player.x) + Math.abs(beast.y - world.player.y) === 1) {
        stepWorld(world, { dx, dy });
      } else {
        walkBeside(world, beast.x, beast.y, 10);
      }
    }
  } else {
    walkTo(world, target.x, target.y, 400);
  }

  if (name === 'return') {
    // Halfway home: walk toward Base Camp and stop mid-pass, rockfall behind.
    const home = { x: 10, y: 6 };
    const path = findPath(world, world.player.x, world.player.y, home.x, home.y);
    const half = path !== null ? Math.floor(path.length / 2) : 0;
    walkTo(world, home.x, home.y, half);
    return { screen: world.over ? SCREEN_OVER : SCREEN_PLAY, best: 0 };
  }

  // end: all the way home.
  const home = { x: 10, y: 6 };
  walkTo(world, home.x, home.y, 400);
  return { screen: world.over ? SCREEN_OVER : SCREEN_PLAY, best: world.finalTurns ?? world.turns };
}
