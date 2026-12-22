// Player kart physics: acceleration, steering, drifting with chargeable
// boost tiers, off-road slowdown, the beach-cut shortcut, pickups and
// kart-to-kart bumps. Rival driving lives in rival-ai.js; shared timers
// tick here so every racer obeys the same rules.

import { KART, ROAD, clamp, overlap } from './config.js';
import { findSegment } from './track.js';
import { rollItem } from './items.js';

export function topSpeedFor(racer) {
  const coinBonus = 1 + Math.min(KART.coinTopSpeedCap, racer.coins * KART.coinTopSpeedBonus);
  const boost = racer.boostTime > 0 ? KART.boostSpeedFactor : 1;
  return KART.maxSpeed * coinBonus * boost;
}

export function tickTimers(racer, dt) {
  racer.boostTime = Math.max(0, racer.boostTime - dt);
  racer.shieldTime = Math.max(0, racer.shieldTime - dt);
  racer.magnetTime = Math.max(0, racer.magnetTime - dt);
  racer.spinCooldown = Math.max(0, racer.spinCooldown - dt);
  racer.inkedTime = Math.max(0, racer.inkedTime - dt);
  if (racer.spinTime > 0) racer.spinTime = Math.max(0, racer.spinTime - dt);
}

// Segments crossed between two race distances, so pickups are never
// tunnelled through at boost speed.
function segmentsCrossed(track, fromDistance, toDistance) {
  const crossed = [];
  const start = Math.floor(fromDistance / ROAD.segmentLength);
  const end = Math.floor(toDistance / ROAD.segmentLength);
  for (let i = start; i <= end; i++) {
    const idx = ((i % track.segments.length) + track.segments.length) % track.segments.length;
    crossed.push(track.segments[idx]);
  }
  return crossed;
}

function collectPickups(state, player, fromDistance, world) {
  const { track, rng, audio, toast, burst } = world;
  for (const seg of segmentsCrossed(track, fromDistance, player.distance)) {
    for (const box of seg.itemBoxes) {
      if (box.taken || player.item) continue;
      if (Math.abs(player.x - box.offset) < 0.42) {
        box.taken = true;
        box.respawnAt = state.time + 9;
        player.item = rollItem(player.place, rng);
        player.itemRoulette = 0.55; // HUD spins before settling
        if (audio) audio.itemGet();
        burst('item', player);
      }
    }
    for (const coin of seg.coins) {
      if (coin.taken) continue;
      const magnetReach = player.magnetTime > 0 ? 1.6 : 0.38;
      if (Math.abs(player.x - coin.offset) < magnetReach) {
        coin.taken = true;
        player.coins = Math.min(20, player.coins + 1);
        if (audio) audio.coin();
        burst('coin', player);
        if (player.coins === 10) toast('10 coins — top speed up!');
      }
    }
    if (seg.boostPad && Math.abs(player.x - seg.boostPad.offset) < 0.45 && player.boostTime < 0.4) {
      player.boostTime = Math.max(player.boostTime, KART.padBoostTime);
      player.boostKind = 'pad';
      if (audio) audio.boostPad();
      burst('pad', player);
    }
    if (seg.beachObstacle && Math.abs(player.x - seg.beachObstacle.offset) < 0.3 && player.spinTime <= 0) {
      // Clipping a beach umbrella on the cut: one spin, then immunity.
      if (player.shieldTime > 0) {
        player.shieldTime = 0;
        toast('Shield saved you from the umbrella!');
      } else if (player.spinCooldown <= 0) {
        player.spinTime = KART.spinTime;
        player.spinCooldown = 4;
        toast('Umbrella! You spin out!');
        if (audio) audio.spin();
      }
    }
  }
  // Magnet also pulls coins from a few segments ahead, visibly flying in.
  if (player.magnetTime > 0) {
    for (let ahead = 1; ahead <= 10; ahead++) {
      const seg = findSegment(track, player.distance + ahead * ROAD.segmentLength);
      for (const coin of seg.coins) {
        if (!coin.taken) {
          coin.taken = true;
          player.coins = Math.min(20, player.coins + 1);
          burst('magnetCoin', player);
        }
      }
    }
  }
}

// One fixed step of player driving. `world` carries track, audio, toast
// and particle hooks from the game shell.
export function updatePlayer(state, dt, intent, world) {
  const player = state.player;
  const track = world.track;
  const segment = findSegment(track, player.distance);
  const speedFraction = clamp(player.speed / KART.maxSpeed, 0, 1.4);
  const onShortcut = segment.shortcut && player.x > 1.02 && player.x < 2.05;
  const offRoad = Math.abs(player.x) > 1 && !onShortcut;
  player.onShortcut = onShortcut;
  player.offRoad = offRoad;

  // --- Drift state -------------------------------------------------------
  const wantsDrift = intent.drift && Math.abs(intent.steer) > 0 && player.speed > KART.maxSpeed * 0.42 && player.spinTime <= 0;
  if (wantsDrift && !player.drifting) {
    player.drifting = true;
    player.driftDirection = Math.sign(intent.steer);
    player.driftCharge = 0;
  }
  if (player.drifting) {
    if (!intent.drift || player.speed < KART.maxSpeed * 0.3 || player.spinTime > 0) {
      // Release: cash the charge in as a boost, tier by charge time.
      const tier = player.driftCharge >= KART.driftChargeOrange ? 2
        : player.driftCharge >= KART.driftChargeBlue ? 1 : 0;
      if (tier > 0) {
        player.boostTime = Math.max(player.boostTime, tier === 2 ? KART.driftBoostOrange : KART.driftBoostBlue);
        player.boostKind = tier === 2 ? 'driftOrange' : 'driftBlue';
        if (world.audio) world.audio.driftRelease(tier);
        world.burst(tier === 2 ? 'driftOrange' : 'driftBlue', player);
      }
      player.drifting = false;
      player.driftCharge = 0;
    } else {
      player.driftCharge += dt;
      if (player.driftCharge >= KART.driftChargeBlue) {
        world.burst(player.driftCharge >= KART.driftChargeOrange ? 'sparkOrange' : 'sparkBlue', player);
      }
    }
  }
  player.driftTier = !player.drifting ? 0
    : player.driftCharge >= KART.driftChargeOrange ? 2
      : player.driftCharge >= KART.driftChargeBlue ? 1 : 0;

  // --- Steering ----------------------------------------------------------
  if (player.spinTime > 0) {
    player.steerVisual = Math.sin(state.time * 22) * 0.9;
  } else {
    const steerPower = KART.steerRate * (0.35 + 0.65 * Math.min(1, speedFraction));
    const driftBonus = player.drifting ? KART.driftSteerBonus : 1;
    player.x += intent.steer * steerPower * driftBonus * dt;
    // Curves fling the kart outward; drifting counters most of it, which
    // is what makes a held drift the fast way through a hairpin.
    const grip = player.drifting ? 0.35 : 1;
    player.x -= segment.curve * speedFraction * KART.centrifugal * grip * dt;
    player.steerVisual += ((intent.steer + (player.drifting ? player.driftDirection * 0.55 : 0)) - player.steerVisual) * Math.min(1, dt * 10);
  }
  player.x = clamp(player.x, -2.6, 2.6);

  // --- Speed -------------------------------------------------------------
  const top = topSpeedFor(player);
  if (player.spinTime > 0) {
    player.speed = Math.max(KART.maxSpeed * 0.12, player.speed - KART.brake * 1.4 * dt);
  } else if (intent.accelerate || state.autoDrive) {
    const accel = KART.accel * (player.boostTime > 0 ? 1.9 : 1);
    player.speed += accel * dt;
  } else if (intent.brake) {
    player.speed -= KART.brake * dt;
  } else {
    player.speed -= KART.naturalDecel * dt;
  }
  if (intent.brake && player.speed < 0) {
    player.speed = Math.max(-KART.reverseMax, player.speed - KART.accel * 0.6 * dt);
  }
  if (offRoad && player.speed > KART.maxSpeed * KART.offRoadLimit) {
    player.speed -= KART.offRoadDecel * dt;
    if (Math.random() < 0.5) world.burst('dust', player);
  }
  if (player.drifting) player.speed -= KART.maxSpeed * 0.055 * dt; // scrub
  const speedCap = state.autoDrive ? top * 0.55 : top;
  player.speed = clamp(player.speed, -KART.reverseMax, Math.max(speedCap, player.speed - KART.brake * dt));

  // --- Advance -----------------------------------------------------------
  const fromDistance = player.distance;
  let advance = player.speed * dt;
  if (onShortcut && player.speed > 0) {
    // The packed sand cuts the corner: same speed, more lap covered.
    // Greedy lines near the umbrellas are the risk that balances it.
    advance *= 1.38;
    if (!state.shortcutAnnounced) {
      state.shortcutAnnounced = true;
      world.toast('Beach cut! Shortcut!');
    }
    if (Math.random() < 0.6) world.burst('sand', player);
  }
  player.distance += advance;
  if (player.distance < -4000) player.distance = -4000;

  collectPickups(state, player, fromDistance, world);
  tickTimers(player, dt);
  player.bounce = Math.sin(state.time * (6 + speedFraction * 14)) * (offRoad ? 3.2 : 1.1) * Math.min(1, speedFraction + 0.2);
}

// Kart-to-kart contact: overlapping rivals trade speed and shove sideways.
// A boosting kart barges through; a spinning kart is a soft obstacle.
export function resolveKartCollisions(state, world) {
  const player = state.player;
  for (const rival of state.racers) {
    if (rival.isPlayer) continue;
    const gap = rival.distance - player.distance;
    if (Math.abs(gap) > ROAD.segmentLength * 0.9) continue;
    if (!overlap(player.x, 0.42, rival.x, 0.42, 0.85)) continue;
    const closing = player.speed - rival.speed;
    if (gap > 0 && closing > 0) {
      if (player.boostTime > 0 && rival.spinTime <= 0 && rival.spinCooldown <= 0) {
        if (rival.shieldTime > 0) {
          rival.shieldTime = 0;
        } else {
          rival.spinTime = KART.spinTime * 0.8;
          rival.spinCooldown = 4;
          world.toast(`You barged ${rival.short}!`);
        }
        player.speed *= 0.94;
      } else {
        player.speed = Math.min(player.speed, rival.speed * 0.96 + 400);
        player.x += (player.x < rival.x ? -1 : 1) * 0.06;
        if (world.audio && closing > 2500) world.audio.bump();
        world.burst('bump', player);
      }
    } else if (gap <= 0 && rival.speed > player.speed) {
      rival.speed = Math.min(rival.speed, player.speed * 0.97 + 300);
      rival.x += (rival.x < player.x ? -1 : 1) * 0.08;
    }
  }
}
