// Coral Coast circuit construction.
//
// The track is a loop of fixed-length segments. Each segment knows its
// curve, its height at both ends, which roadside sprites stand on it and
// which gameplay pickups (item boxes, coins, boost pads, the beach-cut
// shortcut) live there. Rendering and physics both read this structure;
// neither mutates it except for pickup respawn timers.

import { ROAD, easeIn, easeInOut, lerp } from './config.js';

const LENGTH = {
  none: 0,
  short: 28,
  medium: 46,
  long: 72,
};

const CURVE = {
  none: 0,
  easy: 1.6,
  medium: 3.2,
  hard: 5.2,
  hairpin: 7.2,
};

const HILL = {
  none: 0,
  low: 22,
  medium: 44,
  high: 72,
};

function lastY(segments) {
  return segments.length === 0 ? 0 : segments[segments.length - 1].p2.world.y;
}

function addSegment(segments, curve, y) {
  const n = segments.length;
  segments.push({
    index: n,
    curve,
    p1: { world: { x: 0, y: lastY(segments), z: n * ROAD.segmentLength }, camera: {}, screen: {} },
    p2: { world: { x: 0, y, z: (n + 1) * ROAD.segmentLength }, camera: {}, screen: {} },
    sprites: [],
    itemBoxes: [], // { offset, taken, respawnAt }
    coins: [], // { offset, taken }
    boostPad: null, // { offset } chevron pad on the asphalt
    shortcut: false, // beach cut runs along the right edge here
    beachObstacle: null, // { offset } umbrella you must not clip
    gantry: false,
    fog: 0,
    clip: 0,
    looped: false,
  });
}

function addRoad(segments, enter, hold, leave, curve, y) {
  const startY = lastY(segments);
  const endY = startY + y * ROAD.segmentLength;
  const total = enter + hold + leave;
  for (let n = 0; n < enter; n++) {
    addSegment(segments, easeIn(0, curve, n / enter), easeInOut(startY, endY, n / total));
  }
  for (let n = 0; n < hold; n++) {
    addSegment(segments, curve, easeInOut(startY, endY, (enter + n) / total));
  }
  for (let n = 0; n < leave; n++) {
    addSegment(segments, easeInOut(curve, 0, n / leave), easeInOut(startY, endY, (enter + hold + n) / total));
  }
}

// Section helpers take a total segment count and split it into
// ease-in / hold / ease-out thirds, so LENGTH values read as real lengths.
function addSection(segments, count, curve, height) {
  const third = Math.max(2, Math.floor(count / 3));
  addRoad(segments, third, count - third * 2, third, curve, height);
}

function addStraight(segments, count = LENGTH.medium) {
  addSection(segments, count, CURVE.none, HILL.none);
}

function addCurve(segments, count, curve, height) {
  addSection(segments, count, curve, height);
}

function addHill(segments, count, height) {
  addSection(segments, count, CURVE.none, height);
}

function addSCurves(segments) {
  addSection(segments, LENGTH.short, -CURVE.easy, HILL.none);
  addSection(segments, LENGTH.short, CURVE.medium, HILL.medium);
  addSection(segments, LENGTH.short, CURVE.easy, -HILL.low);
  addSection(segments, LENGTH.short, -CURVE.medium, HILL.medium);
  addSection(segments, LENGTH.short, -CURVE.easy, -HILL.medium);
}

// Flatten the last stretch back to start height so the loop joins cleanly
// and the start/finish straight is level for the grid.
function addFinalStraight(segments) {
  const startY = lastY(segments);
  const count = 54;
  for (let n = 0; n < count; n++) {
    const t = n / count;
    addSegment(segments, 0, easeInOut(startY, 0, Math.min(1, t * 1.6)));
  }
}

function addSprite(segments, index, kind, offset, scale = 1) {
  const seg = segments[((index % segments.length) + segments.length) % segments.length];
  seg.sprites.push({ kind, offset, scale });
}

function addItemRow(segments, index) {
  const seg = segments[index % segments.length];
  for (const offset of [-0.62, 0, 0.62]) {
    seg.itemBoxes.push({ offset, taken: false, respawnAt: 0 });
  }
  // A second staggered row a few segments later rewards a late lane change.
  const seg2 = segments[(index + 4) % segments.length];
  for (const offset of [-0.35, 0.35]) {
    seg2.itemBoxes.push({ offset, taken: false, respawnAt: 0 });
  }
}

function addCoinArc(segments, startIndex, count, fromOffset, toOffset, step = 2) {
  for (let i = 0; i < count; i++) {
    const seg = segments[(startIndex + i * step) % segments.length];
    const t = count === 1 ? 0 : i / (count - 1);
    seg.coins.push({ offset: lerp(fromOffset, toOffset, t), taken: false });
  }
}

function addBoostPad(segments, index, offset) {
  segments[index % segments.length].boostPad = { offset };
  segments[(index + 1) % segments.length].boostPad = { offset };
}

// Roadside dressing: palms everywhere, then landmark set-pieces at fixed
// fractions of the lap so players learn the circuit by its scenery —
// lighthouse on the climb, grandstands by the start, coral arch mid-lap.
function dressTrack(segments, rng) {
  const total = segments.length;
  for (let i = 8; i < total; i += 3) {
    const side = i % 6 === 0 ? -1 : 1;
    if (rng() < 0.82) {
      addSprite(segments, i, 'palm', side * (1.7 + rng() * 1.6), 0.85 + rng() * 0.5);
    }
    if (rng() < 0.3) {
      addSprite(segments, i + 1, 'rock', -side * (1.6 + rng() * 1.2), 0.7 + rng() * 0.6);
    }
    if (rng() < 0.16) {
      addSprite(segments, i + 2, 'coral', side * (2.4 + rng()), 0.8 + rng() * 0.5);
    }
  }

  // Grandstands flanking the start/finish straight.
  for (let i = 0; i < 4; i++) {
    addSprite(segments, total - 18 + i * 11, 'grandstand', -3.6, 1);
    addSprite(segments, 6 + i * 11, 'grandstand', 3.6, 1);
  }
  // Flag poles down the home straight.
  for (let i = 0; i < 10; i++) {
    addSprite(segments, total - 40 + i * 8, 'flag', i % 2 === 0 ? -1.55 : 1.55, 1);
  }
  // Lighthouse watching over the big climb, coral arch over the back
  // straight, beach huts and umbrellas near the shortcut.
  addSprite(segments, Math.floor(total * 0.3), 'lighthouse', -3.4, 1.5);
  addSprite(segments, Math.floor(total * 0.3) + 14, 'lighthouse', 3.8, 1.1);
  addSprite(segments, Math.floor(total * 0.55), 'arch', 0, 1.25);
  for (let i = 0; i < 6; i++) {
    addSprite(segments, Math.floor(total * 0.68) + i * 7, 'hut', -2.8, 1);
  }
  // Direction boards before the serious corners.
  for (const frac of [0.12, 0.24, 0.42, 0.6, 0.78, 0.9]) {
    addSprite(segments, Math.floor(total * frac), 'sign', 1.65, 1);
    addSprite(segments, Math.floor(total * frac), 'sign', -1.65, 1);
  }
}

// The beach cut: on the long right-hander around 70% of the lap the sand
// inside the bend is packed flat. Riding it (x beyond the right rumble)
// skips distance, but umbrellas and a narrow entry punish greed.
function markShortcut(segments) {
  const total = segments.length;
  const start = Math.floor(total * 0.685);
  const end = Math.floor(total * 0.76);
  for (let i = start; i < end; i++) {
    segments[i].shortcut = true;
  }
  segments[start - 2].sprites.push({ kind: 'shortcutSign', offset: 1.8, scale: 1.15 });
  segments[start - 6].sprites.push({ kind: 'shortcutSign', offset: 1.8, scale: 1 });
  for (let i = start + 6; i < end - 4; i += 11) {
    segments[i].beachObstacle = { offset: 1.62 };
    segments[i].sprites.push({ kind: 'umbrella', offset: 1.62, scale: 1 });
  }
  return { start, end };
}

export function buildTrack(rng) {
  const segments = [];

  addStraight(segments, LENGTH.short); // launch off the grid
  addCurve(segments, LENGTH.medium, CURVE.easy, HILL.low); // turn 1, gentle right
  addHill(segments, LENGTH.short, HILL.medium); // rise to the lighthouse
  addCurve(segments, LENGTH.medium, -CURVE.medium, HILL.low); // left sweeper
  addSCurves(segments); // palm esses
  addCurve(segments, LENGTH.long, CURVE.hard, -HILL.medium); // downhill right
  addStraight(segments, LENGTH.short); // coral arch straight
  addCurve(segments, LENGTH.medium, -CURVE.hairpin, HILL.none); // hairpin left
  addHill(segments, LENGTH.medium, HILL.high); // the climb
  addCurve(segments, LENGTH.long, CURVE.medium, -HILL.low); // beach right-hander (shortcut)
  addCurve(segments, LENGTH.medium, -CURVE.easy, -HILL.medium); // drop to the sea wall
  addSCurves(segments); // final esses
  addCurve(segments, LENGTH.short, CURVE.medium, HILL.low); // last corner
  addFinalStraight(segments); // home straight back to the gantry

  const total = segments.length;
  const trackLength = total * ROAD.segmentLength;

  // Start/finish gantry sits exactly on segment 0; the checkered line is
  // painted by the road renderer for the first two segments.
  segments[0].gantry = true;
  segments[0].sprites.push({ kind: 'gantry', offset: 0, scale: 1 });

  dressTrack(segments, rng);
  const shortcut = markShortcut(segments);

  // Gameplay placement, spread so every third of the lap offers a choice:
  // item rows before corners, coin arcs on racing lines, boost pads on
  // corner exits where a brave line is rewarded.
  for (const frac of [0.06, 0.2, 0.36, 0.5, 0.64, 0.82, 0.94]) {
    addItemRow(segments, Math.floor(total * frac));
  }
  addCoinArc(segments, Math.floor(total * 0.1), 8, -0.6, 0.6);
  addCoinArc(segments, Math.floor(total * 0.28), 8, 0.6, -0.6);
  addCoinArc(segments, Math.floor(total * 0.46), 10, 0, 0);
  addCoinArc(segments, Math.floor(total * 0.58), 8, -0.7, -0.7);
  addCoinArc(segments, Math.floor(total * 0.8), 8, 0.5, -0.5);
  addCoinArc(segments, Math.floor(total * 0.9), 6, 0, 0.6);
  // A tempting coin trail through the beach cut itself.
  addCoinArc(segments, shortcut.start + 3, 9, 1.45, 1.45, 4);

  for (const [frac, offset] of [[0.16, 0.45], [0.33, -0.45], [0.53, 0], [0.77, -0.4], [0.97, 0.4]]) {
    addBoostPad(segments, Math.floor(total * frac), offset);
  }

  return { segments, trackLength, shortcut };
}

export function findSegment(track, z) {
  const wrapped = ((z % track.trackLength) + track.trackLength) % track.trackLength;
  return track.segments[Math.floor(wrapped / ROAD.segmentLength) % track.segments.length];
}

// Minimap outline: integrate heading from segment curves, then normalise
// into a unit box. It is a stylised loop, not a survey — dots are placed
// by lap fraction along the same point list, so they always agree.
export function buildMinimapPoints(track) {
  // Stylised circuit outline (start at the bottom, lighthouse climb on
  // the left, beach cut along the top-right), interpolated smoothly so
  // racer dots travel the loop by lap fraction.
  const control = [
    [0.42, 0.96], [0.3, 0.82], [0.34, 0.64], [0.18, 0.5], [0.22, 0.3],
    [0.42, 0.2], [0.58, 0.3], [0.52, 0.46], [0.68, 0.52], [0.86, 0.4],
    [0.9, 0.2], [0.74, 0.08], [0.56, 0.14], [0.66, 0.72], [0.58, 0.9],
  ];
  const points = [];
  const perSpan = Math.max(8, Math.floor(track.segments.length / control.length));
  for (let i = 0; i < control.length; i++) {
    const p0 = control[(i - 1 + control.length) % control.length];
    const p1 = control[i];
    const p2 = control[(i + 1) % control.length];
    const p3 = control[(i + 2) % control.length];
    for (let j = 0; j < perSpan; j++) {
      const t = j / perSpan;
      const t2 = t * t;
      const t3 = t2 * t;
      const catmull = (a, b, c, d) =>
        0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      points.push({
        x: Math.max(0.02, Math.min(0.98, catmull(p0[0], p1[0], p2[0], p3[0]))),
        y: Math.max(0.02, Math.min(0.98, catmull(p0[1], p1[1], p2[1], p3[1]))),
      });
    }
  }
  return points;
}
