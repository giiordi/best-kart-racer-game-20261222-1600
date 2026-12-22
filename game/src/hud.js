// HUD and overlay screens: position, lap counter, timer, speedometer,
// item slot, drift charge, minimap, countdown lights, title screen and
// the finish standings with trophy.

import { CONTROLS, ITEMS, PALETTE, RACE, VIEW, clamp, formatRaceTime, ordinal } from './config.js';
import { drawItemGlyph, drawKart, drawTrophy } from './render-sprites.js';
import { itemInfo } from './items.js';

function panel(ctx, x, y, w, h, radius = 16, fill = 'rgba(24,20,48,0.72)') {
  ctx.save();
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

function text(ctx, value, x, y, size, color = '#ffffff', align = 'left', weight = 800) {
  ctx.save();
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(10,8,30,0.55)';
  ctx.shadowBlur = 4;
  ctx.shadowOffsetY = 2;
  ctx.fillText(value, x, y);
  ctx.restore();
}

function drawPositionBadge(ctx, state) {
  const player = state.player;
  panel(ctx, 22, 20, 168, 96, 18);
  text(ctx, ordinal(player.place), 40, 58, 52, player.place === 1 ? '#ffd23e' : '#ffffff');
  text(ctx, 'of 8', 138, 72, 20, 'rgba(255,255,255,0.75)');
  text(ctx, `LAP ${Math.min(player.lap, RACE.laps)}/${RACE.laps}`, 40, 98, 21, '#7fe3d4');
  if (player.lap >= RACE.laps && !player.finished) {
    const pulse = 0.65 + Math.sin(state.time * 6) * 0.35;
    ctx.save();
    ctx.globalAlpha = pulse;
    text(ctx, 'FINAL LAP', 205, 40, 19, '#ffb03a');
    ctx.restore();
  }
}

function drawTimerPanel(ctx, state) {
  panel(ctx, VIEW.width / 2 - 128, 18, 256, 64, 16);
  text(ctx, formatRaceTime(state.raceTime), VIEW.width / 2, 42, 32, '#ffffff', 'center', 900);
  const lapInfo = state.bestLap
    ? `best ${formatRaceTime(state.bestLap)}`
    : 'Coral Coast Circuit';
  text(ctx, lapInfo, VIEW.width / 2, 68, 15, 'rgba(255,255,255,0.72)', 'center', 600);
}

function drawStandingsStrip(ctx, state) {
  const rows = state.standings.slice(0, 8);
  panel(ctx, VIEW.width - 196, 18, 174, 30 + rows.length * 25, 14, 'rgba(24,20,48,0.58)');
  text(ctx, 'STANDINGS', VIEW.width - 180, 36, 14, 'rgba(255,255,255,0.7)');
  rows.forEach((racer, i) => {
    const y = 60 + i * 25;
    const isPlayer = racer.isPlayer;
    if (isPlayer) {
      ctx.fillStyle = 'rgba(255,89,100,0.32)';
      ctx.beginPath();
      ctx.roundRect(VIEW.width - 188, y - 11, 158, 22, 7);
      ctx.fill();
    }
    text(ctx, `${i + 1}`, VIEW.width - 178, y, 16, isPlayer ? '#ffd23e' : 'rgba(255,255,255,0.8)');
    ctx.fillStyle = racer.kart;
    ctx.beginPath();
    ctx.arc(VIEW.width - 154, y, 6, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, racer.short, VIEW.width - 142, y, 15, isPlayer ? '#ffffff' : 'rgba(255,255,255,0.88)');
    if (racer.finished) text(ctx, '🏁', VIEW.width - 40, y, 14, '#ffffff', 'center');
  });
}

function drawMinimap(ctx, state, minimapPoints, trackLength) {
  const boxX = 22;
  const boxY = VIEW.height - 196;
  const boxW = 176;
  const boxH = 150;
  panel(ctx, boxX, boxY, boxW, boxH, 16, 'rgba(24,20,48,0.58)');
  const pad = 16;
  const innerW = boxW - pad * 2;
  const innerH = boxH - pad * 2 - 8;
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  minimapPoints.forEach((p, i) => {
    const x = boxX + pad + p.x * innerW;
    const y = boxY + pad + p.y * innerH;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(84,200,255,0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Start marker.
  const start = minimapPoints[0];
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(boxX + pad + start.x * innerW - 4, boxY + pad + start.y * innerH - 4, 8, 8);
  // Racer dots, player last and largest.
  const ordered = [...state.racers].sort((a, b) => (a.isPlayer ? 1 : 0) - (b.isPlayer ? 1 : 0));
  for (const racer of ordered) {
    const frac = (((racer.distance % trackLength) + trackLength) % trackLength) / trackLength;
    const point = minimapPoints[Math.floor(frac * minimapPoints.length) % minimapPoints.length];
    const x = boxX + pad + point.x * innerW;
    const y = boxY + pad + point.y * innerH;
    ctx.fillStyle = racer.kart;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = racer.isPlayer ? 2.5 : 1.4;
    ctx.beginPath();
    ctx.arc(x, y, racer.isPlayer ? 7 : 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
  text(ctx, 'CORAL COAST', boxX + boxW / 2, boxY + boxH - 12, 12, 'rgba(255,255,255,0.65)', 'center', 700);
}

function drawItemSlot(ctx, state) {
  const player = state.player;
  const x = VIEW.width - 150;
  const y = VIEW.height - 168;
  panel(ctx, x, y, 128, 128, 20, 'rgba(24,20,48,0.78)');
  text(ctx, 'ITEM', x + 64, y + 18, 14, 'rgba(255,255,255,0.65)', 'center', 700);

  let shownItem = player.item;
  if (player.itemRoulette > 0) {
    const ids = Object.keys(ITEMS);
    shownItem = ids[Math.floor(state.time * 14) % ids.length];
  }
  if (shownItem) {
    const bob = Math.sin(state.time * 4) * 3;
    drawItemGlyph(ctx, x + 64, y + 62 + bob, 62, shownItem);
    const info = itemInfo(shownItem);
    text(ctx, player.itemRoulette > 0 ? '···' : info.label, x + 64, y + 108, 15, info.color, 'center', 800);
  } else {
    text(ctx, '?', x + 64, y + 62, 44, 'rgba(255,255,255,0.28)', 'center', 900);
    text(ctx, 'grab a box', x + 64, y + 108, 14, 'rgba(255,255,255,0.5)', 'center', 600);
  }
  // Active effect timers under the slot.
  const effects = [];
  if (player.shieldTime > 0) effects.push(['SHIELD', player.shieldTime / 9, '#54c8ff']);
  if (player.magnetTime > 0) effects.push(['MAGNET', player.magnetTime / 7, '#ffb03a']);
  if (player.boostTime > 0) effects.push(['BOOST', clamp(player.boostTime / 2.3, 0, 1), '#ff5964']);
  effects.forEach(([label, frac, color], i) => {
    const ey = y + 138 + i * 0; // single row, first effect wins the space
    if (i > 0) return;
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    ctx.beginPath();
    ctx.roundRect(x + 8, ey, 112, 9, 4);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x + 8, ey, 112 * clamp(frac, 0, 1), 9, 4);
    ctx.fill();
    text(ctx, label, x + 64, ey + 20, 12, color, 'center', 800);
  });
}

function drawSpeedometer(ctx, state) {
  const player = state.player;
  const kmh = Math.round(Math.abs(player.speed) / 12400 * 148);
  const x = VIEW.width - 356;
  const y = VIEW.height - 86;
  panel(ctx, x, y, 184, 64, 16, 'rgba(24,20,48,0.66)');
  text(ctx, `${kmh}`, x + 128, y + 43, 34, player.boostTime > 0 ? '#ffb03a' : '#ffffff', 'right', 900);
  text(ctx, 'km/h', x + 134, y + 49, 15, 'rgba(255,255,255,0.7)');
  // Coin count with a little coin glyph.
  ctx.fillStyle = PALETTE.coin;
  ctx.beginPath();
  ctx.arc(x + 22, y + 16, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.coinEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, `× ${player.coins}`, x + 35, y + 17, 16, '#ffd23e');
  if (player.speed < -50) text(ctx, 'REVERSE', x + 16, y + 46, 13, '#ff5964');
}

function drawDriftCharge(ctx, state) {
  const player = state.player;
  if (!player.drifting && player.driftTier === 0) return;
  const w = 260;
  const x = VIEW.width / 2 - w / 2;
  const y = VIEW.height - 52;
  panel(ctx, x - 12, y - 16, w + 24, 44, 14, 'rgba(24,20,48,0.62)');
  const frac = clamp(player.driftCharge / 1.7, 0, 1);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, 13, 6);
  ctx.fill();
  const color = player.driftTier >= 2 ? '#ff8c42' : player.driftTier >= 1 ? '#54c8ff' : '#cfd6e4';
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, w * frac, 13, 6);
  ctx.fill();
  // Tier ticks.
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(x + w * (0.75 / 1.7) - 1, y - 3, 2, 19);
  const label = player.driftTier >= 2 ? 'DRIFT BOOST ×2 — RELEASE!'
    : player.driftTier >= 1 ? 'DRIFT BOOST READY'
      : 'DRIFTING…';
  text(ctx, label, VIEW.width / 2, y + 24, 14, color, 'center', 800);
}

function drawToast(ctx, state) {
  if (!state.toastText || state.time > state.toastUntil) return;
  const remaining = state.toastUntil - state.time;
  const alpha = clamp(remaining / 0.4, 0, 1);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = '900 34px system-ui, sans-serif';
  const w = ctx.measureText(state.toastText).width + 52;
  panel(ctx, VIEW.width / 2 - w / 2, 104, w, 56, 18, 'rgba(24,20,48,0.8)');
  text(ctx, state.toastText, VIEW.width / 2, 133, 34, '#ffe74c', 'center', 900);
  ctx.restore();
}

function drawWrongWay(ctx, state) {
  const player = state.player;
  if (player.speed > -400) return;
  const pulse = 0.6 + Math.sin(state.time * 8) * 0.4;
  ctx.save();
  ctx.globalAlpha = pulse;
  text(ctx, '⚠ WRONG WAY ⚠', VIEW.width / 2, 210, 36, '#ff5964', 'center', 900);
  ctx.restore();
}

export function drawHud(ctx, state, minimapPoints, trackLength) {
  drawPositionBadge(ctx, state);
  drawTimerPanel(ctx, state);
  drawStandingsStrip(ctx, state);
  drawMinimap(ctx, state, minimapPoints, trackLength);
  drawItemSlot(ctx, state);
  drawSpeedometer(ctx, state);
  drawDriftCharge(ctx, state);
  drawToast(ctx, state);
  drawWrongWay(ctx, state);
  if (state.muted) text(ctx, 'MUTED (M)', VIEW.width - 36, VIEW.height - 24, 14, 'rgba(255,255,255,0.6)', 'right', 700);
}

export function drawCountdown(ctx, state) {
  // Three lamps over the grid, then GO.
  const step = state.countdownStep; // 3,2,1,0 = GO
  const cx = VIEW.width / 2;
  const cy = 264;
  panel(ctx, cx - 150, cy - 52, 300, 104, 22, 'rgba(24,20,48,0.82)');
  for (let i = 0; i < 3; i++) {
    const lit = step <= 3 - i && step > 0 ? true : step === 0;
    const color = step === 0 ? '#3fae6a' : lit ? '#e33f4e' : 'rgba(255,255,255,0.18)';
    ctx.save();
    if (lit) {
      ctx.shadowColor = color;
      ctx.shadowBlur = 26;
    }
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(cx - 84 + i * 84, cy - 8, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  const label = step === 0 ? 'GO!' : `${step}`;
  text(ctx, label, cx, cy + 38, 30, step === 0 ? '#7ac74f' : '#ffffff', 'center', 900);
  if (step > 0) {
    text(ctx, 'Hold ↑ to launch — release drift boosts, grab item boxes!',
      cx, VIEW.height - 96, 19, 'rgba(255,255,255,0.92)', 'center', 700);
  }
}

export function drawTitle(ctx, state) {
  const { width, height } = VIEW;
  const shade = ctx.createLinearGradient(0, 0, 0, height);
  shade.addColorStop(0, 'rgba(24,16,54,0.58)');
  shade.addColorStop(0.55, 'rgba(24,16,54,0.34)');
  shade.addColorStop(1, 'rgba(24,16,54,0.66)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, width, height);

  // Title block with a checkered underline.
  text(ctx, 'CORAL COAST', width / 2, 104, 84, '#ffffff', 'center', 900);
  text(ctx, 'KART CUP', width / 2, 178, 84, '#ffd23e', 'center', 900);
  const cells = 18;
  const cellW = 22;
  const startX = width / 2 - (cells * cellW) / 2;
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < cells; i++) {
      ctx.fillStyle = (i + row) % 2 ? '#14141f' : '#fdf6ec';
      ctx.fillRect(startX + i * cellW, 222 + row * 11, cellW, 11);
    }
  }
  text(ctx, '3 laps · 8 racers · drift boosts · ink splashes · one sneaky beach cut',
    width / 2, 268, 21, 'rgba(255,255,255,0.95)', 'center', 700);

  // Rival kart parade across the title.
  state.racers.forEach((racer, i) => {
    const x = width / 2 + (i - 3.5) * 128;
    const bob = Math.sin(state.time * 3 + i * 0.9) * 4;
    drawKart(ctx, x, 392 + bob, 104, racer, { lean: Math.sin(state.time * 2 + i) * 0.24, bounce: bob * 0.4 });
    text(ctx, racer.short, x, 412, 14, 'rgba(255,255,255,0.9)', 'center', 800);
  });

  // Controls card.
  const cardW = 560;
  const cardX = width / 2 - cardW / 2;
  const cardY = 440;
  panel(ctx, cardX, cardY, cardW, 172, 18, 'rgba(24,20,48,0.93)');
  CONTROLS.forEach(([key, action], i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = cardX + 30 + col * 282;
    const y = cardY + 30 + row * 30;
    text(ctx, key, x, y, 16, '#7fe3d4');
    text(ctx, action, x + 118, y, 15, 'rgba(255,255,255,0.92)', 'left', 600);
  });

  // Start prompt, gently pulsing.
  const pulse = 0.75 + Math.sin(state.time * 4.5) * 0.25;
  ctx.save();
  ctx.globalAlpha = pulse;
  panel(ctx, width / 2 - 210, 632, 420, 56, 28, 'rgba(227,63,78,0.92)');
  text(ctx, '▶  CLICK OR PRESS ENTER TO RACE', width / 2, 661, 22, '#ffffff', 'center', 900);
  ctx.restore();
}

export function drawPause(ctx) {
  ctx.fillStyle = 'rgba(18,14,40,0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, VIEW.width / 2 - 230, VIEW.height / 2 - 130, 460, 260, 22, 'rgba(24,20,48,0.92)');
  text(ctx, 'PAUSED', VIEW.width / 2, VIEW.height / 2 - 78, 46, '#ffffff', 'center', 900);
  text(ctx, 'P / Esc — resume', VIEW.width / 2, VIEW.height / 2 - 16, 21, 'rgba(255,255,255,0.9)', 'center', 700);
  text(ctx, 'R — restart race', VIEW.width / 2, VIEW.height / 2 + 24, 21, 'rgba(255,255,255,0.9)', 'center', 700);
  text(ctx, 'M — mute', VIEW.width / 2, VIEW.height / 2 + 64, 21, 'rgba(255,255,255,0.9)', 'center', 700);
}

export function drawResults(ctx, state) {
  const { width, height } = VIEW;
  ctx.fillStyle = 'rgba(18,14,40,0.45)';
  ctx.fillRect(0, 0, width, height);

  const player = state.player;
  const headline = player.place === 1 ? '🏆 YOU WIN THE CUP!'
    : player.place <= 3 ? `PODIUM FINISH — ${ordinal(player.place)}!`
      : `FINISHED ${ordinal(player.place)}`;
  text(ctx, headline, width / 2, 74, 52, player.place === 1 ? '#ffd23e' : '#ffffff', 'center', 900);
  text(ctx, `Your time ${formatRaceTime(player.finishTime)} · best lap ${formatRaceTime(state.bestLap)} · ${player.coins} coins`,
    width / 2, 118, 21, 'rgba(255,255,255,0.92)', 'center', 700);

  // Standings table.
  const tableW = 620;
  const tableX = width / 2 - tableW / 2;
  const tableY = 146;
  const rowH = 46;
  panel(ctx, tableX, tableY, tableW, rowH * 8 + 24, 20, 'rgba(24,20,48,0.88)');
  state.standings.forEach((racer, i) => {
    const y = tableY + 34 + i * rowH;
    if (racer.isPlayer) {
      ctx.fillStyle = 'rgba(255,89,100,0.35)';
      ctx.beginPath();
      ctx.roundRect(tableX + 12, y - 20, tableW - 24, 40, 10);
      ctx.fill();
    }
    const medal = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `${i + 1}`;
    text(ctx, medal, tableX + 44, y, i < 3 ? 26 : 20, '#ffffff', 'center', 900);
    drawKart(ctx, tableX + 104, y + 16, 52, racer, {});
    text(ctx, racer.name, tableX + 148, y, 21, racer.isPlayer ? '#ffd23e' : '#ffffff', 'left', 800);
    const timeLabel = racer.finishTime
      ? formatRaceTime(racer.finishTime)
      : `+${Math.max(0, Math.round((state.standings[0].distance - racer.distance) / 124))} m`;
    text(ctx, timeLabel, tableX + tableW - 36, y, 20, 'rgba(255,255,255,0.88)', 'right', 700);
  });

  if (player.place <= 3) {
    drawTrophy(ctx, width / 2 - 430, 300, 150);
    drawTrophy(ctx, width / 2 + 430, 300, 150);
  }

  const pulse = 0.75 + Math.sin(state.time * 4.5) * 0.25;
  ctx.save();
  ctx.globalAlpha = pulse;
  panel(ctx, width / 2 - 220, height - 92, 440, 56, 28, 'rgba(227,63,78,0.92)');
  text(ctx, '↻  PRESS R OR CLICK TO RACE AGAIN', width / 2, height - 63, 21, '#ffffff', 'center', 900);
  ctx.restore();
}
