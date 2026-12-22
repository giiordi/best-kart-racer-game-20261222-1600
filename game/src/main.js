// Coral Coast Kart Cup — game shell.
//
// Owns the race state machine (title → countdown → race → results), the
// fixed-step update loop, standings/lap bookkeeping and wiring between
// input, physics, AI, items, audio, particles and rendering.

import { KART, RACERS, RACE, ROAD, VIEW, makeRng } from './config.js';
import { buildMinimapPoints, buildTrack, findSegment } from './track.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { applyItem } from './items.js';
import { resolveKartCollisions, updatePlayer } from './kart-physics.js';
import { updateRival } from './rival-ai.js';
import { renderScene } from './render-road.js';
import { drawCountdown, drawHud, drawPause, drawResults, drawTitle } from './hud.js';
import { createParticles } from './particles.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed')) || 20261222;
const rng = makeRng(seed);
const track = buildTrack(rng);
const minimapPoints = buildMinimapPoints(track);
const input = createInput(canvas);
const audio = createAudio();
const particles = createParticles();

// Grid order: the player starts fifth, with four rivals to chase and
// three breathing down their neck.
const GRID_ORDER = ['PLUM', 'MIDNIGHT', 'MANGO', 'LAGOON', 'CORAL', 'BUBBLE', 'KIWI', 'COCO'];

function makeRacer(definition, id) {
  return {
    ...definition,
    id,
    isPlayer: definition.short === 'CORAL',
    distance: 0,
    x: 0,
    speed: 0,
    coins: 0,
    item: null,
    itemRoulette: 0,
    itemUseAt: 0,
    boostTime: 0,
    boostKind: null,
    shieldTime: 0,
    magnetTime: 0,
    spinTime: 0,
    spinCooldown: 0,
    inkedTime: 0,
    drifting: false,
    driftDirection: 0,
    driftCharge: 0,
    driftTier: 0,
    steerVisual: 0,
    bounce: 0,
    offRoad: false,
    onShortcut: false,
    lap: 1,
    place: id + 1,
    finished: false,
    finishTime: null,
  };
}

const state = {
  mode: 'title', // title | countdown | race | paused | results
  modeBeforePause: 'race',
  time: 0,
  raceTime: 0,
  countdownTimer: 0,
  countdownStep: 3,
  racers: RACERS.map(makeRacer),
  player: null,
  standings: [],
  toastText: '',
  toastUntil: 0,
  bestLap: null,
  lastLapTime: null,
  lapStartedAt: 0,
  autoDrive: false,
  celebrationTimer: 0,
  shortcutAnnounced: false,
  skyOffset: 0,
  hillOffset: 0,
  muted: false,
  shotMode: false,
};
state.player = state.racers.find((racer) => racer.isPlayer);

function toast(message, seconds = 2.4) {
  state.toastText = message;
  state.toastUntil = state.time + seconds;
}

function burst(kind, racer) {
  particles.burst(kind, racer, state);
}

const world = { track, rng, audio, toast, burst };

function refreshStandings() {
  state.standings = [...state.racers].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.distance - a.distance;
  });
  state.standings.forEach((racer, index) => {
    racer.place = index + 1;
    racer.lap = Math.max(1, Math.min(RACE.laps, Math.floor(racer.distance / track.trackLength) + 1));
  });
}

function resetPickups() {
  for (const segment of track.segments) {
    for (const box of segment.itemBoxes) {
      box.taken = false;
      box.respawnAt = 0;
    }
    for (const coin of segment.coins) coin.taken = false;
  }
}

function resetRace() {
  resetPickups();
  particles.clear();
  state.raceTime = 0;
  state.bestLap = null;
  state.lastLapTime = null;
  state.lapStartedAt = 0;
  state.autoDrive = false;
  state.celebrationTimer = 0;
  state.shortcutAnnounced = false;
  for (const racer of state.racers) {
    const slot = GRID_ORDER.indexOf(racer.short);
    const row = Math.floor(slot / 2);
    racer.distance = -700 - row * 950;
    racer.x = slot % 2 === 0 ? -0.46 : 0.46;
    racer.speed = 0;
    racer.coins = 0;
    racer.item = null;
    racer.itemRoulette = 0;
    racer.boostTime = 0;
    racer.shieldTime = 0;
    racer.magnetTime = 0;
    racer.spinTime = 0;
    racer.spinCooldown = 0;
    racer.inkedTime = 0;
    racer.drifting = false;
    racer.driftCharge = 0;
    racer.driftTier = 0;
    racer.steerVisual = 0;
    racer.finished = false;
    racer.finishTime = null;
    racer.lap = 1;
  }
  refreshStandings();
}

function startCountdown() {
  resetRace();
  state.mode = 'countdown';
  state.countdownTimer = RACE.countdownStep * 3 + 0.15;
  state.countdownStep = 3;
  audio.unlock();
  audio.countdownBeep(false);
  toast('Coral Coast Kart Cup — 3 laps!', 2.2);
}

function usePlayerItem() {
  const player = state.player;
  if (!player.item || player.itemRoulette > 0 || state.mode !== 'race') return;
  const itemId = player.item;
  player.item = null;
  const message = applyItem(player, itemId, {
    racers: state.racers,
    audio,
    toast,
  });
  if (message) toast(message);
  if (itemId === 'chili') burst('driftOrange', player);
  if (itemId === 'coins') burst('coin', player);
}

function checkLapAndFinish(racer, previousDistance) {
  const finishDistance = RACE.laps * track.trackLength;
  if (!racer.finished && racer.distance >= finishDistance) {
    racer.finished = true;
    racer.finishTime = state.raceTime;
    if (racer.isPlayer) {
      state.autoDrive = true;
      state.celebrationTimer = 2.6;
      audio.fanfare();
      burst('confetti', racer);
      refreshStandings();
      toast(racer.place === 1 ? '🏆 You win the Coral Coast Cup!' : `Finished ${racer.place} of 8!`, 3.4);
    } else if (racer.place === 1 && !state.player.finished) {
      toast(`${racer.short} takes the flag — keep pushing!`);
    }
    return;
  }
  if (!racer.isPlayer) return;
  const previousLap = Math.floor(previousDistance / track.trackLength);
  const currentLap = Math.floor(racer.distance / track.trackLength);
  if (currentLap > previousLap && currentLap >= 1 && currentLap < RACE.laps) {
    const lapTime = state.raceTime - state.lapStartedAt;
    state.lastLapTime = lapTime;
    if (!state.bestLap || lapTime < state.bestLap) state.bestLap = lapTime;
    state.lapStartedAt = state.raceTime;
    // Coins refresh each lap so the racing line stays rewarding.
    for (const segment of track.segments) {
      for (const coin of segment.coins) coin.taken = false;
    }
    if (currentLap === RACE.laps - 1) {
      toast('🔔 Final lap!');
      audio.lapJingle(true);
    } else {
      toast(`Lap ${currentLap + 1} — ${lapTime.toFixed(1)}s`);
      audio.lapJingle(false);
    }
  }
}

function respawnItemBoxes() {
  for (const segment of track.segments) {
    for (const box of segment.itemBoxes) {
      if (box.taken && state.time >= box.respawnAt) box.taken = false;
    }
  }
}

function updateCountdown(dt) {
  state.countdownTimer -= dt;
  const step = Math.max(0, Math.ceil((state.countdownTimer - 0.15) / RACE.countdownStep));
  if (step !== state.countdownStep) {
    state.countdownStep = step;
    audio.countdownBeep(step === 0);
    if (step === 0) {
      state.mode = 'race';
      state.lapStartedAt = 0;
      // A held accelerator at GO earns a small launch boost.
      if (input.intent.accelerate) {
        state.player.boostTime = 0.7;
        state.player.boostKind = 'pad';
        toast('Great launch!');
      } else {
        toast('GO!');
      }
    }
  }
  // Karts idle-bounce on the grid; rivals rev.
  for (const racer of state.racers) {
    racer.bounce = Math.sin(state.time * 16 + racer.id * 2.1) * 1.6;
    racer.steerVisual = Math.sin(state.time * 2.2 + racer.id) * 0.12;
  }
  audio.engine(input.intent.accelerate ? 0.32 : 0.08, false, false);
}

function updateRace(dt) {
  state.raceTime += dt;
  const intent = input.intent;
  const player = state.player;

  if (player.itemRoulette > 0) player.itemRoulette = Math.max(0, player.itemRoulette - dt);
  if (intent.useItem) usePlayerItem();

  const playerPrevious = player.distance;
  updatePlayer(state, dt, intent, world);
  checkLapAndFinish(player, playerPrevious);

  for (const racer of state.racers) {
    if (racer.isPlayer) continue;
    const previous = racer.distance;
    updateRival(racer, state, dt, world);
    checkLapAndFinish(racer, previous);
  }
  resolveKartCollisions(state, world);
  refreshStandings();
  respawnItemBoxes();

  // Parallax follows cornering.
  const segment = findSegment(track, player.distance);
  const speedFraction = player.speed / KART.maxSpeed;
  state.skyOffset += segment.curve * speedFraction * dt * 14;
  state.hillOffset += segment.curve * speedFraction * dt * 42;

  audio.engine(Math.abs(speedFraction), player.boostTime > 0, player.drifting);
  audio.music(dt, true);

  if (state.autoDrive && state.celebrationTimer > 0) {
    state.celebrationTimer -= dt;
    if (state.celebrationTimer <= 0 && state.mode === 'race') {
      state.mode = 'results';
      audio.engineOff();
    }
  }
}

// Click handling: a quick tap during the race fires the item; holding
// and dragging steers. Title/results clicks confirm.
let pointerDownAt = 0;
let pointerWasDown = false;
function handlePointerIntent() {
  const intent = input.intent;
  if (intent.pointerDown && !pointerWasDown) {
    pointerDownAt = state.time;
    audio.unlock();
  }
  if (!intent.pointerDown && pointerWasDown) {
    const heldFor = state.time - pointerDownAt;
    if (state.mode === 'race' && heldFor < 0.28 && !state.shotMode) {
      input.pressUseItem();
    }
  }
  pointerWasDown = intent.pointerDown;
}

function handleGlobalIntent() {
  const intent = input.intent;
  handlePointerIntent();
  if (intent.mute) {
    state.muted = audio.toggleMute();
    toast(state.muted ? 'Muted' : 'Sound on', 1.2);
  }
  if (state.shotMode) return;
  if (intent.pause) {
    if (state.mode === 'race' || state.mode === 'countdown') {
      state.modeBeforePause = state.mode;
      state.mode = 'paused';
      audio.engineOff();
    } else if (state.mode === 'paused') {
      state.mode = state.modeBeforePause;
    }
  }
  if (intent.restart && state.mode !== 'title') {
    startCountdown();
    return;
  }
  if (intent.confirm) {
    if (state.mode === 'title') startCountdown();
    else if (state.mode === 'results') startCountdown();
  }
}

function frame(now) {
  // Exposed for automated smoke tests driving the real game.
window.__coralCoast = { state, track };
requestAnimationFrame(frame);
  if (!frame.last) frame.last = now;
  let dt = Math.min(0.05, (now - frame.last) / 1000);
  frame.last = now;
  state.time += dt;

  handleGlobalIntent();

  if (state.shotMode) {
    // Staged scene: ambient animation and particles only.
    particles.update(dt);
    if (state.mode === 'countdown') {
      for (const racer of state.racers) {
        racer.bounce = Math.sin(state.time * 16 + racer.id * 2.1) * 1.6;
      }
    }
  } else if (state.mode === 'countdown') {
    updateCountdown(dt);
    particles.update(dt);
  } else if (state.mode === 'race' || state.mode === 'results') {
    // Fixed substeps keep physics stable on slow frames.
    const steps = Math.max(1, Math.ceil(dt / (1 / 60)));
    const stepDt = dt / steps;
    for (let i = 0; i < steps; i++) updateRace(stepDt);
    particles.update(dt);
  } else if (state.mode === 'title') {
    for (const racer of state.racers) {
      racer.bounce = Math.sin(state.time * 9 + racer.id * 1.7) * 1.3;
    }
    state.skyOffset += dt * 3;
    state.hillOffset += dt * 7;
    particles.update(dt);
  }

  renderScene(ctx, state, track);
  particles.draw(ctx);

  if (state.mode === 'title') {
    drawTitle(ctx, state);
  } else if (state.mode === 'results') {
    drawResults(ctx, state);
  } else {
    drawHud(ctx, state, minimapPoints, track.trackLength);
    if (state.mode === 'countdown') drawCountdown(ctx, state);
    if (state.mode === 'paused') drawPause(ctx);
  }

  input.endFrame();
  void ROAD;
}

// Boot: grid staged behind the title, or a screenshot scene.
resetRace();
const shot = params.get('shot');
if (shot) {
  applyShot(state, track, shot, { toast, burst, refreshStandings });
}
// Exposed for automated smoke tests driving the real game.
window.__coralCoast = { state, track };
requestAnimationFrame(frame);
