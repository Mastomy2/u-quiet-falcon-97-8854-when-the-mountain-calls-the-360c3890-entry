// The renderer: one canvas, one ASCII grid on the left and the quest panel on the
// right. Every thing the judge needs to see is on screen at once: the seed, the
// region (1 to 9), the quest, the true clue, the gear, the choice in an ordinary
// encounter, the changed pass, the run's end and a credits line.

import { GRID, VIEW, PALETTE, FONT, REGIONS, GEAR, ENEMY, PLAYER } from './config.js';
import { playerRegion } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const TERRAIN_COLOR = {
  '#': PALETTE.wall,
  '.': '#6b7486',
  ',': '#4d7a4d',
  '*': '#aebfd0',
  T: '#5da864',
  '^': '#c8ccd4',
  o: '#7d8390',
  '~': PALETTE.water,
  '=': '#c9a86a',
  '+': PALETTE.gate,
  '%': '#c9a0dc',
  f: '#e8863a',
  $: '#ffd75e',
  A: '#e0a0ff',
  C: '#7fd0d8',
};

const GEAR_COLOR = {
  r: '#c9a86a',
  l: '#ffd75e',
  c: '#7fd0d8',
  t: '#e8863a',
  h: '#7fd08a',
  s: '#d8d8d8',
};

/** A colour dimmed toward the backdrop: out-of-sight ground stays readable. */
function shade(hex, factor) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.round(((n >> 16) & 255) * factor);
  const g = Math.round(((n >> 8) & 255) * factor);
  const b = Math.round((n & 255) * factor);
  return `rgb(${r},${g},${b})`;
}

function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line === '' ? word : `${line} ${word}`;
    if (ctx.measureText(test).width > maxWidth && line !== '') {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line !== '') lines.push(line);
  return lines;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;

  function sightRadius(world) {
    const region = playerRegion(world);
    if (REGIONS[region].theme === 'cave' && !world.gear.has('lantern')) return PLAYER.darkSight;
    return PLAYER.sight;
  }

  function drawCell(x, y, ch, color, dim) {
    const px = VIEW.mapX + x * VIEW.cellW;
    const py = VIEW.mapY + y * VIEW.cellH;
    ctx.fillStyle = dim ? shade(color, 0.45) : color;
    ctx.fillText(ch, px + VIEW.cellW / 2, py + VIEW.cellH / 2);
  }

  function drawMap(world) {
    ctx.font = `15px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const sight = sightRadius(world);
    const { x: px, y: py } = world.player;
    for (let y = 0; y < GRID.rows; y += 1) {
      for (let x = 0; x < GRID.cols; x += 1) {
        const ch = world.grid[y][x];
        const dist = Math.max(Math.abs(x - px), Math.abs(y - py));
        const dim = dist > sight;
        drawCell(x, y, ch, TERRAIN_COLOR[ch] ?? '#6b7486', dim);
      }
    }
    for (const item of world.items) {
      if (item.taken) continue;
      const dist = Math.max(Math.abs(item.x - px), Math.abs(item.y - py));
      drawCell(item.x, item.y, item.ch, GEAR_COLOR[item.ch] ?? '#ffd75e', dist > sight);
    }
    for (const enemy of world.enemies) {
      if (enemy.hp <= 0) continue;
      const dist = Math.max(Math.abs(enemy.x - px), Math.abs(enemy.y - py));
      drawCell(enemy.x, enemy.y, ENEMY[enemy.type].ch, ENEMY[enemy.type].color, dist > sight);
    }
    drawCell(px, py, '@', PALETTE.player, false);
    // Region borders, faint, so the nine regions read at a glance.
    ctx.strokeStyle = 'rgba(232, 201, 106, 0.16)';
    ctx.lineWidth = 1;
    for (const bx of [20, 40]) {
      ctx.beginPath();
      ctx.moveTo(VIEW.mapX + bx * VIEW.cellW, VIEW.mapY);
      ctx.lineTo(VIEW.mapX + bx * VIEW.cellW, VIEW.mapY + GRID.rows * VIEW.cellH);
      ctx.stroke();
    }
    for (const by of [11, 22]) {
      ctx.beginPath();
      ctx.moveTo(VIEW.mapX, VIEW.mapY + by * VIEW.cellH);
      ctx.lineTo(VIEW.mapX + GRID.cols * VIEW.cellW, VIEW.mapY + by * VIEW.cellH);
      ctx.stroke();
    }
  }

  function drawBar(x, y, w, h, frac, color) {
    ctx.fillStyle = '#262b36';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = color;
    ctx.fillRect(x, y, Math.max(0, Math.round(w * frac)), h);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  }

  function drawPanel(world, screen, best) {
    const x = VIEW.panelX;
    const w = VIEW.panelW;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(x - 8, VIEW.mapY - 8, w + 8, VIEW.height - VIEW.mapY - 8);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.strokeRect(x - 8.5, VIEW.mapY - 8.5, w + 8, VIEW.height - VIEW.mapY - 8);

    let y = VIEW.mapY + 8;
    const section = (label) => {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `bold 11px ${FONT}`;
      ctx.fillText(label, x, y);
      y += 16;
    };
    const body = (lines, color) => {
      ctx.fillStyle = color ?? PALETTE.text;
      ctx.font = `13px ${FONT}`;
      for (const line of lines) {
        ctx.fillText(line, x, y);
        y += 17;
      }
    };

    section('SEED');
    body([`#${world.seed}`]);
    y += 4;
    section('REGION');
    const region = playerRegion(world);
    body([`${region + 1} of 9 — ${REGIONS[region].name}`]);
    y += 4;
    section('QUEST');
    ctx.font = `13px ${FONT}`;
    body(wrapText(ctx, world.quest.name, w), PALETTE.title);
    y += 2;
    body([world.questDone ? 'DONE — return to Base Camp' : `Target: ${world.quest.targetName}`], world.questDone ? PALETTE.logGood : PALETTE.text);
    y += 4;
    section('TRUE CLUE');
    ctx.font = `13px ${FONT}`;
    body(wrapText(ctx, world.clueText, w), PALETTE.logInfo);
    y += 4;
    section('GEAR');
    if (world.gear.size === 0) body(['(empty — gear opens the dangers ahead)'], PALETTE.muted);
    else {
      for (const key of world.gear) body([`· ${GEAR[key].name}`]);
    }
    y += 4;
    section('VITALS');
    ctx.fillStyle = PALETTE.text;
    ctx.font = `13px ${FONT}`;
    ctx.fillText(`HP ${world.player.hp}/${PLAYER.hp}`, x, y);
    y += 6;
    drawBar(x, y, w - 20, 10, world.player.hp / PLAYER.hp, world.player.hp > 8 ? '#7fd08a' : '#e5534b');
    y += 24;
    body([`Turns ${world.turns}   Foes felled ${world.kills}   Regions ${world.visited.size}/9`]);
    if (world.changed) {
      y += 2;
      body(['THE PASS HAS CHANGED', 'rockfall seals old trails;'], PALETTE.banner);
      body(['a new gap has opened.'], PALETTE.banner);
    }
    y += 6;
    section('LOG');
    ctx.font = `12px ${FONT}`;
    // Collect the recent lines, then keep only the tail that fits above the footer.
    const logLines = [];
    for (const entry of world.log.slice(-7)) {
      const color = entry.kind === 'good' ? PALETTE.logGood : entry.kind === 'bad' ? PALETTE.logBad : PALETTE.logInfo;
      for (const line of wrapText(ctx, entry.text, w)) logLines.push({ line, color });
    }
    const maxLines = Math.max(0, Math.floor((VIEW.height - 56 - y) / 15));
    for (const { line, color } of logLines.slice(-maxLines)) {
      ctx.fillStyle = color;
      ctx.fillText(line, x, y);
      y += 15;
    }
    // Choice prompt and credits sit at the panel's foot.
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `12px ${FONT}`;
    ctx.fillText('Move: arrows / WASD / HJKL', x, VIEW.height - 44);
    ctx.fillText('Wait .   Herbs H   Lure T', x, VIEW.height - 28);
    ctx.fillText('Art: original ASCII, no assets.', x, VIEW.height - 12);
  }

  function drawTopBar(world, screen) {
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, VIEW.width, VIEW.mapY - 6);
    ctx.fillStyle = PALETTE.title;
    ctx.font = `bold 20px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('WHEN THE MOUNTAIN CALLS', 14, VIEW.titleY);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `13px ${FONT}`;
    const right = screen === SCREEN_TITLE ? 'an original ASCII roguelike' : `${world.quest.name}  ·  seed #${world.seed}`;
    ctx.fillText(right, 420, VIEW.titleY);
  }

  function drawOverlay(lines, sublines, color) {
    ctx.fillStyle = 'rgba(13, 15, 20, 0.82)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = color ?? PALETTE.title;
    ctx.font = `bold 34px ${FONT}`;
    let y = 300;
    for (const line of lines) {
      ctx.fillText(line, VIEW.width / 2, y);
      y += 44;
    }
    ctx.fillStyle = PALETTE.text;
    ctx.font = `16px ${FONT}`;
    for (const line of sublines) {
      ctx.fillText(line, VIEW.width / 2, y);
      y += 26;
    }
  }

  function draw(world, screen, best) {
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    drawTopBar(world, screen);
    drawMap(world);
    drawPanel(world, screen, best);
    if (world.prompt && screen === SCREEN_PLAY) {
      ctx.textAlign = 'left';
      ctx.fillStyle = '#171a21';
      ctx.fillRect(VIEW.mapX, VIEW.height - 38, GRID.cols * VIEW.cellW, 24);
      ctx.strokeStyle = PALETTE.banner;
      ctx.strokeRect(VIEW.mapX + 0.5, VIEW.height - 37.5, GRID.cols * VIEW.cellW, 24);
      ctx.fillStyle = PALETTE.banner;
      ctx.font = `bold 13px ${FONT}`;
      ctx.fillText(world.prompt, VIEW.mapX + 10, VIEW.height - 21);
    }
    if (screen === SCREEN_TITLE) {
      drawOverlay(
        ['WHEN THE MOUNTAIN CALLS'],
        [
          'An original ASCII roguelike — nine regions, one @, one quest per seed.',
          `${world.quest.name} — ${world.clueText}`,
          'Press SPACE to begin. Arrows / WASD move, one turn per step. Death ends the run.',
          `Best winning run: ${best > 0 ? `${best} turns` : 'none yet'}`,
        ],
      );
    } else if (screen === SCREEN_PAUSED) {
      drawOverlay(['PAUSED'], ['Press P or SPACE to carry on.']);
    } else if (screen === SCREEN_OVER) {
      const title = world.won ? 'THE PASS IS YOURS' : 'THE MOUNTAIN KEEPS YOU';
      drawOverlay(
        [title],
        [
          world.outcome,
          `Seed #${world.seed}  ·  ${world.quest.name}  ·  ${world.finalTurns ?? world.turns} turns  ·  ${world.kills} foes felled  ·  ${world.visited.size}/9 regions`,
          'Press R to climb again.',
        ],
        world.won ? PALETTE.logGood : PALETTE.logBad,
      );
    }
    // Credits line, always on screen unless the choice prompt covers its spot:
    // the panel footer carries the same credit then.
    if (!(world.prompt && screen === SCREEN_PLAY)) {
      ctx.textAlign = 'left';
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `11px ${FONT}`;
      ctx.fillText('All art is original ASCII drawn in code — no external assets. Entry by @lamiaeth for make.fun.', 14, VIEW.height - 8);
    }
  }

  return { draw };
}
