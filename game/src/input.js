// Keyboard input: arrows, WASD and HJKL move one turn per press; Space / Enter
// confirms, P pauses, H chews herbs, T lures a warden, R restarts, . waits a turn.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;

const MOVES = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
  W: [0, -1], S: [0, 1], A: [-1, 0], D: [1, 0],
  k: [0, -1], j: [0, 1], h: [-1, 0], l: [1, 0],
  K: [0, -1], J: [0, 1], L: [1, 0],
  // Capital H is herbs, not a move left: see the handler below.
};

export function createInput() {
  const queue = [];
  let actions = 0;

  function onKey(event) {
    if (event.repeat) return;
    const key = event.key;
    if (MOVES[key] !== undefined) {
      queue.push({ dx: MOVES[key][0], dy: MOVES[key][1] });
      event.preventDefault();
    } else if (key === '.') {
      queue.push({ wait: true });
      event.preventDefault();
    } else if (key === ' ') {
      actions |= ACTION_CONFIRM;
      event.preventDefault();
    } else if (key === 'Enter') {
      actions |= ACTION_CONFIRM;
      event.preventDefault();
    } else if (key === 'p' || key === 'P' || key === 'Escape') {
      actions |= ACTION_PAUSE;
    } else if (key === 'r' || key === 'R') {
      actions |= ACTION_RESTART;
    } else if (key === 't' || key === 'T') {
      queue.push({ lure: true });
    }
    // H is herbs, not a move: it is handled by the loop reading takeHerbs below.
    if (key === 'H') queue.push({ useHerbs: true });
  }

  window.addEventListener('keydown', onKey);

  return {
    /** The next queued move, or null. Herbs are a move too, so the loop sees them. */
    takeMove() {
      return queue.shift() ?? null;
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
