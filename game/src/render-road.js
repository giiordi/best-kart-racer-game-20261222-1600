// Pseudo-3D road renderer.
//
// Classic segmented projection: each segment's endpoints are projected
// from world space, drawn as horizontal bands from near to far with a
// clip line for hills, then sprites and rival karts are drawn far to
// near so nearer objects overlap correctly. The sunset sky, sea and
// hills parallax behind it all.

import { PALETTE, ROAD, VIEW, clamp } from './config.js';
import {
  drawArch, drawCoin, drawCoral, drawFlag, drawGantry, drawGrandstand,
  drawHut, drawItemBox, drawKart, drawLighthouse, drawPalm, drawRock,
  drawShortcutSign, drawSign, drawUmbrella,
} from './render-sprites.js';

export const PLAYER_Z = ROAD.cameraHeight * ROAD.cameraDepth;

const SPRITE_WORLD_WIDTH = {
  palm: 950,
  rock: 850,
  coral: 720,
  grandstand: 3300,
  flag: 520,
  lighthouse: 2700,
  hut: 2300,
  sign: 760,
  shortcutSign: 1250,
  umbrella: 600,
};

function project(point, cameraX, cameraY, cameraZ) {
  point.camera.x = (point.world.x || 0) - cameraX;
  point.camera.y = point.world.y - cameraY;
  point.camera.z = point.world.z - cameraZ;
  point.screen.scale = ROAD.cameraDepth / Math.max(1, point.camera.z);
  point.screen.x = Math.round(VIEW.width / 2 + (point.screen.scale * point.camera.x * VIEW.width) / 2);
  point.screen.y = Math.round(VIEW.height / 2 - (point.screen.scale * point.camera.y * VIEW.height) / 2);
  point.screen.w = Math.round((point.screen.scale * ROAD.roadWidth * VIEW.width) / 2);
}

function polygon(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineTo(x3, y3);
  ctx.lineTo(x4, y4);
  ctx.closePath();
  ctx.fill();
}

function exponentialFog(distance, density) {
  const d = distance / ROAD.drawDistance;
  return 1 - Math.exp(-density * d * d);
}

export function drawBackground(ctx, state) {
  const { width, height } = VIEW;
  const horizon = height * 0.52;

  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, PALETTE.skyTop);
  sky.addColorStop(0.45, PALETTE.skyMid);
  sky.addColorStop(0.78, PALETTE.skyLow);
  sky.addColorStop(1, PALETTE.skyHorizon);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, horizon + 2);

  // Low sun with a warm glow, drifting slowly against the sky layer.
  const sunX = width * 0.72 - (state.skyOffset % width) * 0.12;
  const sunY = horizon - height * 0.16;
  const glow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 260);
  glow.addColorStop(0, 'rgba(255,207,135,0.85)');
  glow.addColorStop(1, 'rgba(255,207,135,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 280, sunY - 280, 560, 560);
  ctx.fillStyle = PALETTE.sunCore;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 52, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(226,96,122,0.55)';
  for (let i = 0; i < 3; i++) {
    ctx.fillRect(sunX - 54, sunY + 8 + i * 15, 108, 5);
  }

  // Clouds: soft rounded banks on the slowest parallax layer.
  ctx.fillStyle = 'rgba(255,190,170,0.75)';
  const cloudShift = ((state.skyOffset * 0.35) % 520 + 520) % 520;
  for (let i = -1; i < 4; i++) {
    const cx = i * 520 - cloudShift + ((i * 173) % 120);
    const cy = 58 + ((i * 67) % 90);
    for (const [ox, oy, r] of [[0, 0, 46], [52, 8, 36], [-52, 10, 34], [18, -16, 32]]) {
      ctx.beginPath();
      ctx.ellipse(cx + ox, cy + oy, r * 1.7, r * 0.52, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Sea band with sparkle, then two hill silhouettes.
  ctx.fillStyle = PALETTE.sea;
  ctx.fillRect(0, horizon - 26, width, 30);
  ctx.fillStyle = PALETTE.seaSparkle;
  const sparkleShift = ((state.hillOffset * 0.6) % 90 + 90) % 90;
  for (let x = -sparkleShift; x < width; x += 90) {
    ctx.fillRect(x, horizon - 18 + ((x * 7) % 13), 34, 3);
    ctx.fillRect(x + 44, horizon - 8 + ((x * 11) % 9), 22, 3);
  }

  drawHillLayer(ctx, state.hillOffset * 0.5, horizon + 4, 74, PALETTE.hillFar, 0.9);
  drawHillLayer(ctx, state.hillOffset, horizon + 10, 46, PALETTE.hillNear, 1.7);

  // Ground base below the horizon; segment bands paint over it.
  ctx.fillStyle = PALETTE.grassDark;
  ctx.fillRect(0, horizon, width, height - horizon);
}

function drawHillLayer(ctx, offset, baseY, amplitude, color, frequency) {
  const { width } = VIEW;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, baseY);
  for (let x = 0; x <= width; x += 16) {
    const t = (x + offset) / width;
    const y = baseY - (Math.sin(t * Math.PI * 2 * frequency) * 0.5 + 0.5) * amplitude
      - Math.sin(t * Math.PI * 2 * frequency * 2.7 + 1.3) * amplitude * 0.22;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(width, baseY + 30);
  ctx.lineTo(0, baseY + 30);
  ctx.closePath();
  ctx.fill();
}

function groundColors(segment, totalSegments) {
  const frac = segment.index / totalSegments;
  const light = Math.floor(segment.index / ROAD.rumbleLength) % 2 === 0;
  const beach = segment.shortcut || (frac > 0.6 && frac < 0.82);
  return {
    ground: beach
      ? (light ? PALETTE.sandLight : PALETTE.sandDark)
      : (light ? PALETTE.grassLight : PALETTE.grassDark),
    road: light ? PALETTE.roadLight : PALETTE.roadDark,
    rumble: light ? PALETTE.rumbleRed : PALETTE.rumbleWhite,
    lane: light ? PALETTE.lane : null,
  };
}

function drawSegmentBand(ctx, segment, totalSegments) {
  const p1 = segment.p1.screen;
  const p2 = segment.p2.screen;
  const colors = groundColors(segment, totalSegments);
  const r1 = p1.w / 7;
  const r2 = p2.w / 7;

  // Ground, rumble strips (the hard track edge), then asphalt.
  ctx.fillStyle = colors.ground;
  ctx.fillRect(0, p2.y, VIEW.width, p1.y - p2.y);
  polygon(ctx, p1.x - p1.w - r1, p1.y, p1.x - p1.w, p1.y, p2.x - p2.w, p2.y, p2.x - p2.w - r2, p2.y, colors.rumble);
  polygon(ctx, p1.x + p1.w + r1, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x + p2.w + r2, p2.y, colors.rumble);
  polygon(ctx, p1.x - p1.w, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x - p2.w, p2.y, colors.road);

  // Beach-cut shortcut: packed sand strip outside the right rumble with
  // an orange guide edge, so the risky line reads at speed.
  if (segment.shortcut) {
    const s1 = p1.w * 0.62;
    const s2 = p2.w * 0.62;
    polygon(ctx, p1.x + p1.w + r1, p1.y, p1.x + p1.w + r1 + s1, p1.y,
      p2.x + p2.w + r2 + s2, p2.y, p2.x + p2.w + r2, p2.y, PALETTE.shortcutSand);
    polygon(ctx, p1.x + p1.w + r1 + s1, p1.y, p1.x + p1.w + r1 + s1 + r1 * 0.7, p1.y,
      p2.x + p2.w + r2 + s2 + r2 * 0.7, p2.y, p2.x + p2.w + r2 + s2, p2.y, PALETTE.shortcutEdge);
  }

  // Lane dashes.
  if (colors.lane) {
    const laneW1 = Math.max(1, p1.w / 42);
    const laneW2 = Math.max(1, p2.w / 42);
    for (const laneX of [-1 / 3, 1 / 3]) {
      polygon(ctx,
        p1.x + laneX * p1.w - laneW1, p1.y, p1.x + laneX * p1.w + laneW1, p1.y,
        p2.x + laneX * p2.w + laneW2, p2.y, p2.x + laneX * p2.w - laneW2, p2.y,
        colors.lane);
    }
  }

  // Boost pad chevrons.
  if (segment.boostPad) {
    const off = segment.boostPad.offset;
    const w1 = p1.w * 0.3;
    const w2 = p2.w * 0.3;
    polygon(ctx,
      p1.x + off * p1.w - w1, p1.y, p1.x + off * p1.w + w1, p1.y,
      p2.x + off * p2.w + w2, p2.y, p2.x + off * p2.w - w2, p2.y,
      PALETTE.boostPadDark);
    polygon(ctx,
      p1.x + off * p1.w - w1 * 0.7, p1.y, p1.x + off * p1.w, p1.y - (p1.y - p2.y) * 0.9,
      p1.x + off * p1.w + w1 * 0.7, p1.y, p1.x + off * p1.w, p1.y - (p1.y - p2.y) * 0.35,
      PALETTE.boostPad);
  }

  // Checkered start/finish line across the first two segments.
  if (segment.index < 2) {
    const cells = 10;
    for (let i = 0; i < cells; i++) {
      const t0 = -1 + (i / cells) * 2;
      const t1 = -1 + ((i + 1) / cells) * 2;
      polygon(ctx,
        p1.x + t0 * p1.w, p1.y, p1.x + t1 * p1.w, p1.y,
        p2.x + t1 * p2.w, p2.y, p2.x + t0 * p2.w, p2.y,
        (i + segment.index) % 2 ? '#14141f' : '#fdf6ec');
    }
  }

  if (segment.fog > 0.01) {
    ctx.globalAlpha = segment.fog * 0.82;
    ctx.fillStyle = PALETTE.fog;
    ctx.fillRect(0, p2.y, VIEW.width, p1.y - p2.y);
    ctx.globalAlpha = 1;
  }
}

function drawSprite(ctx, sprite, segment, state) {
  const scale = segment.p1.screen.scale;
  const destX = segment.p1.screen.x + (scale * sprite.offset * ROAD.roadWidth * VIEW.width) / 2;
  const destY = segment.p1.screen.y;
  if (sprite.kind === 'gantry') {
    drawGantry(ctx, segment.p1.screen.x, destY, segment.p1.screen.w * 2);
    return;
  }
  if (sprite.kind === 'arch') {
    drawArch(ctx, segment.p1.screen.x, destY, segment.p1.screen.w * 2);
    return;
  }
  const worldW = (SPRITE_WORLD_WIDTH[sprite.kind] || 800) * (sprite.scale || 1);
  const w = (scale * worldW * VIEW.width) / 2;
  if (w < 2 || destX < -w * 2 || destX > VIEW.width + w * 2) return;
  switch (sprite.kind) {
    case 'palm': drawPalm(ctx, destX, destY, w, Math.sin(state.time * 1.4 + segment.index) * 0.03); break;
    case 'rock': drawRock(ctx, destX, destY, w); break;
    case 'coral': drawCoral(ctx, destX, destY, w); break;
    case 'grandstand': drawGrandstand(ctx, destX, destY, w); break;
    case 'flag': drawFlag(ctx, destX, destY, w, state.time); break;
    case 'lighthouse': drawLighthouse(ctx, destX, destY, w, state.time); break;
    case 'hut': drawHut(ctx, destX, destY, w); break;
    case 'sign': drawSign(ctx, destX, destY, w, segment.curve < 0 ? '«' : '»'); break;
    case 'shortcutSign': drawShortcutSign(ctx, destX, destY, w); break;
    case 'umbrella': drawUmbrella(ctx, destX, destY, w); break;
    default: break;
  }
}

function drawPickups(ctx, segment, state) {
  const scale = segment.p1.screen.scale;
  for (const box of segment.itemBoxes) {
    if (box.taken) continue;
    const destX = segment.p1.screen.x + (scale * box.offset * ROAD.roadWidth * VIEW.width) / 2;
    const w = (scale * 360 * VIEW.width) / 2;
    if (w < 3) continue;
    drawItemBox(ctx, destX, segment.p1.screen.y - w * 0.95, w, state.time + segment.index);
  }
  for (const coin of segment.coins) {
    if (coin.taken) continue;
    const destX = segment.p1.screen.x + (scale * coin.offset * ROAD.roadWidth * VIEW.width) / 2;
    const w = (scale * 260 * VIEW.width) / 2;
    if (w < 3) continue;
    drawCoin(ctx, destX, segment.p1.screen.y - w * 0.8, w, state.time + segment.index * 0.4);
  }
}

function drawRival(ctx, rival, segment, state) {
  const percent = ((rival.distance % ROAD.segmentLength) + ROAD.segmentLength) % ROAD.segmentLength / ROAD.segmentLength;
  const scale = segment.p1.screen.scale + (segment.p2.screen.scale - segment.p1.screen.scale) * percent;
  const roadX = segment.p1.screen.x + (segment.p2.screen.x - segment.p1.screen.x) * percent;
  const roadW = segment.p1.screen.w + (segment.p2.screen.w - segment.p1.screen.w) * percent;
  const destY = segment.p1.screen.y + (segment.p2.screen.y - segment.p1.screen.y) * percent;
  const destX = roadX + rival.x * roadW;
  const w = (scale * 560 * VIEW.width) / 2;
  if (w < 4 || destX < -w || destX > VIEW.width + w) return;
  const spinAngle = rival.spinTime > 0 ? (1.15 - rival.spinTime) * Math.PI * 2.4 : 0;
  drawKart(ctx, destX, destY, w, rival, {
    lean: rival.steerVisual || 0,
    bounce: rival.bounce || 0,
    boosting: rival.boostTime > 0,
    boostKind: rival.boostKind,
    shield: rival.shieldTime > 0,
    inked: rival.inkedTime > 0,
    spin: spinAngle,
  });
  // Name plate so rivals read as people, not traffic.
  if (w > 46) {
    ctx.save();
    ctx.font = `800 ${clamp(w * 0.13, 10, 17)}px system-ui, sans-serif`;
    const label = rival.short;
    const textW = ctx.measureText(label).width + 14;
    const plateY = destY - w * 0.86;
    ctx.fillStyle = 'rgba(24,20,48,0.72)';
    ctx.beginPath();
    ctx.roundRect(destX - textW / 2, plateY - 11, textW, 20, 9);
    ctx.fill();
    ctx.fillStyle = rival.kart;
    ctx.beginPath();
    ctx.arc(destX - textW / 2 + 11, plateY - 1, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, destX - textW / 2 + 20, plateY);
    ctx.restore();
  }
}

// Full scene render for one frame.
export function renderScene(ctx, state, track) {
  const player = state.player;
  const segments = track.segments;
  const total = segments.length;
  // Race distance is cumulative (negative on the grid, past the finish at
  // the end); the camera works in wrapped track coordinates so segments
  // across the start line project correctly.
  const position = (((player.distance - PLAYER_Z) % track.trackLength) + track.trackLength) % track.trackLength;
  const baseIndex = ((Math.floor(position / ROAD.segmentLength) % total) + total) % total;
  const basePercent = (((position % ROAD.segmentLength) + ROAD.segmentLength) % ROAD.segmentLength) / ROAD.segmentLength;
  const playerSegmentIndex = ((Math.floor(player.distance / ROAD.segmentLength) % total) + total) % total;
  const playerPercent = (((player.distance % ROAD.segmentLength) + ROAD.segmentLength) % ROAD.segmentLength) / ROAD.segmentLength;
  const playerSeg = segments[playerSegmentIndex];
  const playerY = playerSeg.p1.world.y + (playerSeg.p2.world.y - playerSeg.p1.world.y) * playerPercent;

  drawBackground(ctx, state);

  let maxY = VIEW.height;
  let x = 0;
  let dx = -(segments[baseIndex].curve * basePercent);
  const visible = [];

  for (let n = 0; n < ROAD.drawDistance; n++) {
    const segment = segments[(baseIndex + n) % total];
    segment.looped = segment.index < baseIndex;
    segment.fog = exponentialFog(n, ROAD.fogDensity);
    segment.clip = maxY;
    const loopOffset = segment.looped ? track.trackLength : 0;
    // World x is implicit: curve accumulation shifts the camera instead.
    segment.p1.world.x = 0;
    segment.p2.world.x = 0;
    project(segment.p1, player.x * ROAD.roadWidth - x, playerY + ROAD.cameraHeight, position - loopOffset);
    project(segment.p2, player.x * ROAD.roadWidth - x - dx, playerY + ROAD.cameraHeight, position - loopOffset);
    x += dx;
    dx += segment.curve;
    if (segment.p1.camera.z <= ROAD.cameraDepth || segment.p2.screen.y >= segment.p1.screen.y || segment.p2.screen.y >= maxY) {
      continue;
    }
    drawSegmentBand(ctx, segment, total);
    visible.push(segment);
    maxY = segment.p1.screen.y;
  }

  // Rivals grouped by the segment they occupy, drawn with that segment's
  // sprites far-to-near.
  const rivalsBySegment = new Map();
  for (const rival of state.racers) {
    if (rival.isPlayer) continue;
    const idx = ((Math.floor(rival.distance / ROAD.segmentLength) % total) + total) % total;
    const ahead = (idx - baseIndex + total) % total;
    if (ahead > ROAD.drawDistance) continue;
    if (!rivalsBySegment.has(idx)) rivalsBySegment.set(idx, []);
    rivalsBySegment.get(idx).push(rival);
  }

  for (let i = visible.length - 1; i >= 0; i--) {
    const segment = visible[i];
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, VIEW.width, segment.clip);
    ctx.clip();
    for (const sprite of segment.sprites) drawSprite(ctx, sprite, segment, state);
    drawPickups(ctx, segment, state);
    const rivals = rivalsBySegment.get(segment.index) || [];
    for (const rival of rivals) drawRival(ctx, rival, segment, state);
    ctx.restore();
  }

  // Player kart, centred, leaning with steering and drift.
  const speedFraction = clamp(player.speed / 12400, 0, 1.4);
  const kartW = 318;
  const kartY = VIEW.height - 16 + (player.offRoad ? Math.sin(state.time * 40) * 2.5 : 0);
  const spinAngle = player.spinTime > 0 ? (1.15 - player.spinTime) * Math.PI * 2.4 : 0;
  drawKart(ctx, VIEW.width / 2 + (player.steerVisual || 0) * 14, kartY, kartW, player, {
    lean: player.steerVisual || 0,
    bounce: player.bounce || 0,
    boosting: player.boostTime > 0,
    boostKind: player.boostKind,
    shield: player.shieldTime > 0,
    inked: player.inkedTime > 0,
    spin: spinAngle,
  });

  // Boost speed lines at the screen edges.
  if (player.boostTime > 0 && speedFraction > 0.7) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (let i = 0; i < 14; i++) {
      const side = i % 2 ? 1 : -1;
      const y = ((i * 173 + state.time * 900) % VIEW.height);
      const len = 60 + (i % 4) * 34;
      const x0 = side > 0 ? VIEW.width - 24 - (i % 3) * 46 : 24 + (i % 3) * 46;
      ctx.beginPath();
      ctx.moveTo(x0, y);
      ctx.lineTo(x0 - side * len * 0.24, y + len);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Ink on the camera when the player has been splashed.
  if (player.inkedTime > 0) {
    ctx.save();
    ctx.globalAlpha = clamp(player.inkedTime / 2.4, 0, 1) * 0.88;
    ctx.fillStyle = PALETTE.ink;
    const splats = [[0.16, 0.2, 90], [0.82, 0.16, 120], [0.62, 0.42, 70], [0.3, 0.55, 56], [0.9, 0.6, 64], [0.08, 0.72, 72]];
    for (const [fx, fy, r] of splats) {
      ctx.beginPath();
      ctx.ellipse(fx * VIEW.width, fy * VIEW.height, r, r * 0.78, fx * 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(fx * VIEW.width + r * 0.8, fy * VIEW.height + r * 0.4, r * 0.36, r * 0.3, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}
