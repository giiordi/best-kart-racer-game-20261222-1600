// Coral Coast Kart Cup — shared tuning, palette and roster.
// Everything in this module is data: no behaviour, no state, so every other
// system (physics, AI, rendering, HUD) reads the same numbers.

export const VIEW = {
  width: 1280,
  height: 720,
};

export const ROAD = {
  segmentLength: 200, // world units per road segment
  rumbleLength: 3, // segments per red/white rumble stripe pair
  roadWidth: 2100, // half-width of the asphalt in world units
  lanes: 3,
  drawDistance: 150, // segments projected each frame
  cameraHeight: 1150,
  cameraDepth: 0.86, // 1 / tan(fov/2), tuned for a wide kart feel
  fogDensity: 4.2,
};

export const RACE = {
  laps: 3,
  countdownStep: 0.85, // seconds per countdown light
  finishSlowdown: 0.55, // auto-drive speed factor after the flag
};

export const KART = {
  maxSpeed: 12400, // world units per second on a clean racing line
  accel: 5200,
  brake: 9800,
  reverseMax: 2600,
  naturalDecel: 1500,
  offRoadLimit: 0.34, // fraction of max speed kept on grass / deep sand
  offRoadDecel: 7200,
  steerRate: 2.35, // lateral units per second at full speed
  centrifugal: 0.31, // how hard curves push the kart outward
  driftSteerBonus: 1.55,
  driftChargeBlue: 0.75, // seconds of drift for a tier-1 boost
  driftChargeOrange: 1.7, // seconds of drift for a tier-2 boost
  driftBoostBlue: 0.85, // seconds of boost granted
  driftBoostOrange: 1.6,
  boostSpeedFactor: 1.38,
  chiliBoostTime: 2.3,
  padBoostTime: 1.15,
  spinTime: 1.15,
  shieldTime: 9,
  magnetTime: 7,
  coinTopSpeedBonus: 0.006, // per coin, capped below
  coinTopSpeedCap: 0.05,
};

// Sunset seaside palette. Road bands alternate so speed reads clearly;
// rumble strips are the hard visual edge of the track.
export const PALETTE = {
  skyTop: '#2b2a6e',
  skyMid: '#7a3d8f',
  skyLow: '#e2607a',
  skyHorizon: '#ffb36b',
  sunCore: '#fff3c4',
  sunGlow: '#ffcf87',
  sea: '#1d7f8c',
  seaSparkle: '#7fe3d4',
  hillFar: '#4a3a7d',
  hillNear: '#2f5d50',
  sandLight: '#f2d492',
  sandDark: '#e7c47e',
  grassLight: '#3fae6a',
  grassDark: '#37975c',
  roadLight: '#5b5f6e',
  roadDark: '#545866',
  lane: '#f7f3e3',
  edge: '#ffffff',
  rumbleRed: '#e33f4e',
  rumbleWhite: '#fdf6ec',
  shortcutSand: '#f7df9e',
  shortcutEdge: '#ff8c42',
  fog: '#f2a56b',
  ink: '#23203a',
  coin: '#ffd23e',
  coinEdge: '#c98a12',
  itemBox: '#ff5d8f',
  itemBoxAlt: '#ffb03a',
  boostPad: '#37e0c8',
  boostPadDark: '#128c7d',
};

// The eight racers. The player is Coral; every rival has a distinct kart
// colour, helmet colour, driving temperament and top-speed skill so the
// field spreads out and re-bunches naturally over three laps.
export const RACERS = [
  { name: 'You · Coral', short: 'CORAL', kart: '#ff5964', kartDark: '#c22f3d', helmet: '#ffe74c', suit: '#2ec4b6', skill: 1.0, aggression: 0.5, laneBias: 0 },
  { name: 'Mango', short: 'MANGO', kart: '#ffb03a', kartDark: '#cc7a14', helmet: '#ffffff', suit: '#e33f4e', skill: 1.0, aggression: 0.72, laneBias: -0.35 },
  { name: 'Lagoon', short: 'LAGOON', kart: '#1fb6c9', kartDark: '#0f7d8c', helmet: '#ff5964', suit: '#14365e', skill: 0.99, aggression: 0.45, laneBias: 0.4 },
  { name: 'Plum', short: 'PLUM', kart: '#9b5de5', kartDark: '#6d35b3', helmet: '#f1fa8c', suit: '#2b2a6e', skill: 1.01, aggression: 0.6, laneBias: -0.15 },
  { name: 'Kiwi', short: 'KIWI', kart: '#7ac74f', kartDark: '#4e8c2e', helmet: '#ff8c42', suit: '#14532d', skill: 0.975, aggression: 0.38, laneBias: 0.55 },
  { name: 'Bubblegum', short: 'BUBBLE', kart: '#ff7bac', kartDark: '#d94f83', helmet: '#7fe3d4', suit: '#7a3d8f', skill: 0.985, aggression: 0.66, laneBias: -0.55 },
  { name: 'Coconut', short: 'COCO', kart: '#a9714b', kartDark: '#754a2c', helmet: '#fdf6ec', suit: '#3fae6a', skill: 0.965, aggression: 0.3, laneBias: 0.2 },
  { name: 'Midnight', short: 'MIDNIGHT', kart: '#33507e', kartDark: '#1d3357', helmet: '#ffd23e', suit: '#10182b', skill: 1.015, aggression: 0.82, laneBias: 0 },
];

// Item catalogue. `weightBehind` / `weightAhead` drive the comeback
// roulette: trailing racers draw stronger items, leaders draw defence.
export const ITEMS = {
  chili: {
    id: 'chili',
    label: 'Chili Boost',
    blurb: 'Fiery speed burst',
    color: '#e33f4e',
    weightBehind: 30,
    weightAhead: 12,
  },
  shield: {
    id: 'shield',
    label: 'Bubble Shield',
    blurb: 'Blocks one spin-out',
    color: '#54c8ff',
    weightBehind: 16,
    weightAhead: 34,
  },
  ink: {
    id: 'ink',
    label: 'Ink Splash',
    blurb: 'Spins rivals ahead',
    color: '#a79bff',
    weightBehind: 30,
    weightAhead: 4,
  },
  magnet: {
    id: 'magnet',
    label: 'Magnet Coins',
    blurb: 'Coins fly to you',
    color: '#ffb03a',
    weightBehind: 24,
    weightAhead: 22,
  },
  coins: {
    id: 'coins',
    label: 'Coin Shower',
    blurb: 'Instant +5 coins',
    color: '#ffd23e',
    weightBehind: 0,
    weightAhead: 28,
  },
};

export const CONTROLS = [
  ['↑ / W', 'Accelerate'],
  ['↓ / S', 'Brake · reverse'],
  ['← → / A D', 'Steer'],
  ['Shift / Space', 'Hold to drift, release for boost'],
  ['E / X / Click', 'Use item'],
  ['Drag mouse', 'Steer assist'],
  ['P', 'Pause'],
  ['M', 'Mute'],
  ['R', 'Restart race'],
];

// Small deterministic RNG so staged screenshots and item roulette seeds
// behave identically on every load with the same ?seed= value.
export function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  return function next() {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    state >>>= 0;
    return state / 4294967296;
  };
}

export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function easeIn(a, b, t) {
  return a + (b - a) * t * t;
}

export function easeInOut(a, b, t) {
  return a + (b - a) * (-Math.cos(t * Math.PI) / 2 + 0.5);
}

export function overlap(x1, w1, x2, w2, percent = 1) {
  const half1 = (w1 * percent) / 2;
  const half2 = (w2 * percent) / 2;
  return !(x1 + half1 < x2 - half2 || x1 - half1 > x2 + half2);
}

export function formatRaceTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '--:--.-';
  const minutes = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  const tenths = Math.floor((seconds * 10) % 10);
  return `${minutes}:${String(secs).padStart(2, '0')}.${tenths}`;
}

export function ordinal(place) {
  if (place === 1) return '1st';
  if (place === 2) return '2nd';
  if (place === 3) return '3rd';
  return `${place}th`;
}
