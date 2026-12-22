// Rival AI: seven drivers with individual skill and temperament.
//
// Each rival follows a racing line (inside of the coming curve plus a
// personal lane bias), lifts for sharp corners according to skill,
// rubber-bands gently toward the player's pace so the pack stays in
// touch, picks up item boxes, and uses items with a human-ish delay.
// Aggressive rivals defend their line and fire ink sooner.

import { KART, ROAD, clamp } from './config.js';
import { findSegment } from './track.js';
import { rollItem, applyItem } from './items.js';
import { tickTimers, topSpeedFor } from './kart-physics.js';

function curveAhead(track, distance, segmentsAhead = 14) {
  let total = 0;
  for (let i = 0; i < segmentsAhead; i++) {
    total += findSegment(track, distance + i * ROAD.segmentLength).curve;
  }
  return total / segmentsAhead;
}

function racingLineTarget(rival, track, time) {
  const curve = curveAhead(track, rival.distance);
  const inside = clamp(-curve * 0.16, -0.72, 0.72);
  const wander = Math.sin(time * 0.35 + rival.id * 1.7) * 0.22;
  return clamp(inside + rival.laneBias * 0.55 + wander, -0.85, 0.85);
}

function avoidTraffic(rival, racers, target) {
  let adjusted = target;
  for (const other of racers) {
    if (other === rival) continue;
    const gap = other.distance - rival.distance;
    if (gap > 0 && gap < ROAD.segmentLength * 4 && Math.abs(other.x - rival.x) < 0.45) {
      // Swing out to pass; aggressive drivers swing later and closer.
      const urgency = 1 - gap / (ROAD.segmentLength * 4);
      adjusted += (rival.x < other.x ? -1 : 1) * urgency * (0.55 + rival.aggression * 0.3);
    }
  }
  return clamp(adjusted, -0.92, 0.92);
}

function maybePickupItem(rival, state, world) {
  if (rival.item) return;
  const seg = findSegment(world.track, rival.distance);
  for (const box of seg.itemBoxes) {
    if (box.taken) continue;
    if (Math.abs(rival.x - box.offset) < 0.42) {
      box.taken = true;
      box.respawnAt = state.time + 9;
      rival.item = rollItem(rival.place, world.rng);
      rival.itemUseAt = state.time + 1.2 + world.rng() * (4.5 - rival.aggression * 2.2);
      return;
    }
  }
}

function maybeUseItem(rival, state, world) {
  if (!rival.item || state.time < rival.itemUseAt || rival.spinTime > 0) return;
  if (rival.item === 'ink') {
    // Hold ink until somebody is actually ahead in range.
    const targetAhead = state.racers.some((other) => {
      const gap = other.distance - rival.distance;
      return other !== rival && gap > 0 && gap < 24000;
    });
    if (!targetAhead) {
      rival.itemUseAt = state.time + 1.5;
      return;
    }
  }
  if (rival.item === 'shield' && rival.shieldTime > 0) {
    rival.itemUseAt = state.time + 2;
    return;
  }
  const used = rival.item;
  rival.item = null;
  applyItem(rival, used, {
    racers: state.racers,
    audio: null,
    toast: world.toast,
  });
  if (used === 'chili') world.burst('rivalBoost', rival);
}

export function updateRival(rival, state, dt, world) {
  const track = world.track;
  const segment = findSegment(track, rival.distance);
  tickTimers(rival, dt);

  // --- Target speed ------------------------------------------------------
  let target = KART.maxSpeed * rival.skill;
  target *= 1 + Math.min(KART.coinTopSpeedCap, rival.coins * KART.coinTopSpeedBonus);
  if (rival.boostTime > 0) target *= KART.boostSpeedFactor;

  // Cornering: sharper curve ahead, more lift — less for skilled drivers.
  const curve = Math.abs(curveAhead(track, rival.distance, 18));
  const lift = clamp(curve * 0.045, 0, 0.34) * (1.25 - rival.skill);
  target *= 1 - lift;

  // Rubber band: far ahead eases off, far behind finds pace. The band is
  // gentle enough that a clean player lap still breaks away.
  const gapToPlayer = rival.distance - state.player.distance;
  const band = clamp(1 - gapToPlayer / 160000, 0.93, 1.075);
  target *= band;

  if (rival.spinTime > 0) target = KART.maxSpeed * 0.14;
  if (rival.finished) target = Math.min(target, KART.maxSpeed * 0.5);
  if (Math.abs(rival.x) > 1) target = Math.min(target, KART.maxSpeed * KART.offRoadLimit);

  // --- Accelerate toward target ------------------------------------------
  const accel = rival.speed < target ? KART.accel * 0.92 : KART.brake * 0.8;
  rival.speed += clamp(target - rival.speed, -accel * dt, accel * dt);
  rival.speed = clamp(rival.speed, 0, topSpeedFor(rival) * 1.02);

  // --- Steering ------------------------------------------------------------
  let targetX = racingLineTarget(rival, track, state.time);
  targetX = avoidTraffic(rival, state.racers, targetX);
  // Some rivals know the beach cut and take it when the line is clear.
  if (segment.shortcut && rival.aggression > 0.55 && rival.spinTime <= 0) {
    targetX = 1.45;
    if (segment.beachObstacle && Math.abs(rival.x - segment.beachObstacle.offset) < 0.3 && rival.spinCooldown <= 0) {
      rival.spinTime = KART.spinTime;
      rival.spinCooldown = 4;
    }
  }
  const steerSpeed = 1.5 + rival.skill * 0.9;
  rival.x += clamp(targetX - rival.x, -steerSpeed * dt, steerSpeed * dt);
  rival.steerVisual = clamp((targetX - rival.x) * 1.6, -1, 1);
  rival.drifting = Math.abs(segment.curve) > 4.4 && rival.speed > KART.maxSpeed * 0.55 && rival.spinTime <= 0;
  rival.driftTier = rival.drifting ? 1 : 0;
  rival.bounce = Math.sin(state.time * 11 + rival.id * 2.3) * 1.2;

  // --- Advance (shortcut covers extra lap, same as the player) -----------
  let advance = rival.speed * dt;
  if (segment.shortcut && rival.x > 1.02 && rival.x < 2.05 && rival.speed > 0) {
    advance *= 1.38;
  }
  rival.distance += advance;

  // Coins on the racing line trickle in for rivals too.
  for (const coin of segment.coins) {
    if (!coin.taken && Math.abs(rival.x - coin.offset) < 0.38) {
      coin.taken = true;
      rival.coins = Math.min(20, rival.coins + 1);
    }
  }

  maybePickupItem(rival, state, world);
  maybeUseItem(rival, state, world);
}
