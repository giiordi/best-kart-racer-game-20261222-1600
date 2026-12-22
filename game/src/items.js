// Item roulette and item effects.
//
// The roulette is position-aware: the further back you are, the stronger
// the draw (comeback items), while the leader mostly draws defence. Ink
// is the great equaliser — it spins every rival ahead of the user within
// range, once each, unless a bubble shield absorbs it.

import { ITEMS, KART } from './config.js';

// place is 1..8. Returns an item id from the catalogue.
export function rollItem(place, rng) {
  const behindness = (place - 1) / 7; // 0 leading, 1 last
  let total = 0;
  const weights = [];
  for (const item of Object.values(ITEMS)) {
    const weight = item.weightAhead + (item.weightBehind - item.weightAhead) * behindness;
    weights.push([item.id, weight]);
    total += weight;
  }
  let roll = rng() * total;
  for (const [id, weight] of weights) {
    roll -= weight;
    if (roll <= 0) return id;
  }
  return 'chili';
}

// Applies an item for any racer (player or AI). `world` exposes the race
// state the effect needs; returns a short message for the HUD toast, or
// null when the effect needs no announcement.
export function applyItem(user, itemId, world) {
  const { racers, audio, toast } = world;
  if (audio && user.isPlayer) audio.itemUse(itemId);

  switch (itemId) {
    case 'chili': {
      user.boostTime = Math.max(user.boostTime, KART.chiliBoostTime);
      user.boostKind = 'chili';
      return user.isPlayer ? 'Chili Boost!' : null;
    }
    case 'shield': {
      user.shieldTime = KART.shieldTime;
      return user.isPlayer ? 'Bubble Shield up!' : null;
    }
    case 'magnet': {
      user.magnetTime = KART.magnetTime;
      return user.isPlayer ? 'Magnet Coins on!' : null;
    }
    case 'coins': {
      user.coins = Math.min(20, user.coins + 5);
      if (user.isPlayer && audio) audio.coin();
      return user.isPlayer ? '+5 coins!' : null;
    }
    case 'ink': {
      let hit = 0;
      let blocked = 0;
      for (const rival of racers) {
        if (rival === user || rival.finished) continue;
        const ahead = rival.distance - user.distance;
        // Ink only reaches rivals ahead, within about two seconds of road.
        if (ahead <= 0 || ahead > 26000) continue;
        if (rival.shieldTime > 0) {
          rival.shieldTime = 0;
          blocked++;
          if (rival.isPlayer) toast('Your shield blocked the ink!');
          continue;
        }
        if (rival.spinTime > 0 || rival.spinCooldown > 0) continue;
        rival.spinTime = KART.spinTime;
        rival.spinCooldown = 4; // a kart spins once per ink, never chain-spins
        rival.inkedTime = 2.4;
        hit++;
        if (rival.isPlayer) {
          toast('Ink Splash! You spin out!');
          if (audio) audio.spin();
        }
      }
      if (user.isPlayer) {
        if (hit > 0) return `Ink Splash hit ${hit} rival${hit === 1 ? '' : 's'}!`;
        if (blocked > 0) return 'Ink blocked by a shield!';
        return 'Ink Splash — nobody in range!';
      }
      return null;
    }
    default:
      return null;
  }
}

// Human-readable label + colour for HUD slots and toasts.
export function itemInfo(itemId) {
  return ITEMS[itemId] || null;
}
