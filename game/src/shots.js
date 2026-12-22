// Deterministic screenshot staging (?shot=start|play|shortcut|end).
//
// Each scene places the racers, items and HUD exactly where the story of
// the game reads best, then freezes race movement (ambient animation
// continues) so captures are identical on every run.

export function applyShot(state, track, name, api) {
  const player = state.player;
  const total = track.trackLength;
  state.shotMode = true;

  const placeRivals = (offsets) => {
    let i = 0;
    for (const racer of state.racers) {
      if (racer.isPlayer) continue;
      const [gap, x] = offsets[i % offsets.length];
      racer.distance = player.distance + gap;
      racer.x = x;
      racer.speed = 9800 + i * 260;
      racer.coins = 3 + i;
      i++;
    }
  };

  if (name === 'start') {
    // On the grid under the gantry, countdown lamp two lit.
    state.mode = 'countdown';
    state.countdownStep = 2;
    state.countdownTimer = 10;
    state.raceTime = 0;
    player.item = null;
    player.coins = 0;
    api.toast('Coral Coast Kart Cup — 3 laps!');
  } else if (name === 'play') {
    // Lap two, mid-drift with orange sparks, ink in hand, pack ahead and
    // an item row coming up.
    state.mode = 'race';
    player.distance = total * 1.485;
    player.x = -0.28;
    player.speed = 11200;
    player.coins = 7;
    player.item = 'ink';
    player.drifting = true;
    player.driftDirection = 1;
    player.driftCharge = 1.85;
    player.driftTier = 2;
    player.steerVisual = 0.85;
    player.boostTime = 0;
    state.raceTime = 47.3;
    state.bestLap = 31.8;
    placeRivals([
      [2300, 0.42], [4100, -0.5], [6800, 0.1], [10400, -0.3],
      [-3400, 0.55], [-7200, -0.45], [-11800, 0.2],
    ]);
    const mango = state.racers.find((r) => r.short === 'MANGO');
    if (mango) mango.shieldTime = 6;
    const plum = state.racers.find((r) => r.short === 'PLUM');
    if (plum) { plum.boostTime = 1.4; plum.boostKind = 'chili'; }
    api.toast('Drift boost charged — release!');
    for (let i = 0; i < 5; i++) api.burst('sparkOrange', player);
  } else if (name === 'shortcut') {
    // Final lap on the beach cut: packed sand, coin trail, umbrella to
    // dodge, shield up, rival taking the long way round on the asphalt.
    state.mode = 'race';
    player.distance = total * 2.722;
    player.x = 1.45;
    player.speed = 11400;
    player.coins = 12;
    player.item = 'chili';
    player.shieldTime = 6.5;
    player.onShortcut = true;
    player.steerVisual = 0.3;
    state.raceTime = 96.4;
    state.bestLap = 30.9;
    placeRivals([
      [1800, 0.35], [4600, -0.55], [9100, 0.15], [-2600, 1.4],
      [-5800, -0.4], [-9800, 0.5], [-14200, -0.2],
    ]);
    api.toast('Beach cut! Shortcut!');
    for (let i = 0; i < 4; i++) api.burst('sand', player);
  } else if (name === 'end') {
    // Crossing the line first: standings, trophy and confetti.
    state.mode = 'results';
    player.distance = total * 3 - 1400;
    player.x = 0.1;
    player.speed = 8200;
    player.coins = 14;
    player.item = null;
    player.finished = true;
    player.finishTime = 98.6;
    player.boostTime = 1.2;
    player.boostKind = 'chili';
    state.raceTime = 98.6;
    state.bestLap = 30.7;
    const gaps = [2600, 5400, 8900, 12700, 16900, 21400, 26800];
    let i = 0;
    for (const racer of state.racers) {
      if (racer.isPlayer) continue;
      racer.distance = player.distance - gaps[i];
      racer.x = [-0.45, 0.5, -0.15, 0.35, -0.6, 0.2, -0.3][i];
      racer.speed = 9000;
      racer.coins = 4 + i;
      if (i < 3) {
        racer.finished = true;
        racer.finishTime = 98.6 + (i + 1) * 2.4;
      }
      i++;
    }
    api.toast('🏆 You win the Coral Coast Cup!');
    api.burst('confetti', player);
  } else {
    state.shotMode = false;
    return false;
  }

  api.refreshStandings();
  return true;
}
