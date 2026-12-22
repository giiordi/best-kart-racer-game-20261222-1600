// Screen-space particle bursts: drift sparks, boost flames, coin glints,
// sand spray on the beach cut, confetti at the finish. Particles live in
// screen space anchored near the emitting kart, which keeps them cheap
// and readable at any speed.

import { VIEW } from './config.js';

const RECIPES = {
  sparkBlue: { count: 3, colors: ['#54c8ff', '#bdefff', '#ffffff'], speed: 260, life: 0.4, size: 4, gravity: 500 },
  sparkOrange: { count: 4, colors: ['#ff8c42', '#ffd23e', '#ffffff'], speed: 320, life: 0.45, size: 5, gravity: 500 },
  driftBlue: { count: 26, colors: ['#54c8ff', '#ffffff'], speed: 420, life: 0.6, size: 5, gravity: 300 },
  driftOrange: { count: 38, colors: ['#ff8c42', '#ffd23e', '#ff5964'], speed: 520, life: 0.7, size: 6, gravity: 300 },
  coin: { count: 12, colors: ['#ffd23e', '#ffe74c', '#ffffff'], speed: 240, life: 0.55, size: 4, gravity: -120 },
  magnetCoin: { count: 6, colors: ['#ffd23e', '#ffb03a'], speed: 160, life: 0.5, size: 4, gravity: -200 },
  item: { count: 20, colors: ['#ff5d8f', '#ffb03a', '#ffffff'], speed: 300, life: 0.6, size: 5, gravity: 200 },
  pad: { count: 22, colors: ['#37e0c8', '#ffffff'], speed: 380, life: 0.5, size: 5, gravity: 100 },
  dust: { count: 2, colors: ['rgba(190,170,130,0.8)', 'rgba(150,130,95,0.8)'], speed: 150, life: 0.7, size: 8, gravity: -60 },
  sand: { count: 3, colors: ['#f7df9e', '#e7c47e', '#ffffff'], speed: 280, life: 0.55, size: 5, gravity: 420 },
  bump: { count: 10, colors: ['#ffffff', '#ffd23e'], speed: 300, life: 0.35, size: 4, gravity: 300 },
  rivalBoost: { count: 8, colors: ['#ffb03a', '#ff5964'], speed: 200, life: 0.4, size: 4, gravity: 0 },
  confetti: { count: 90, colors: ['#ff5964', '#ffd23e', '#37e0c8', '#9b5de5', '#7ac74f'], speed: 560, life: 1.8, size: 7, gravity: 620 },
};

export function createParticles() {
  const particles = [];

  function burst(kind, racer, state) {
    const recipe = RECIPES[kind];
    if (!recipe) return;
    // Anchor: the player kart sits bottom-centre; rivals burst around the
    // middle of the screen where they were last seen.
    let anchorX = VIEW.width / 2;
    let anchorY = VIEW.height - 90;
    if (racer && !racer.isPlayer) {
      anchorX = VIEW.width / 2 + (racer.x || 0) * 240;
      anchorY = VIEW.height * 0.58;
    }
    if (kind === 'confetti') {
      anchorX = VIEW.width / 2;
      anchorY = VIEW.height * 0.3;
    }
    for (let i = 0; i < recipe.count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = recipe.speed * (0.35 + Math.random() * 0.85);
      particles.push({
        x: anchorX + (Math.random() - 0.5) * 130,
        y: anchorY + (Math.random() - 0.5) * 40,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 90,
        life: recipe.life * (0.6 + Math.random() * 0.7),
        maxLife: recipe.life,
        size: recipe.size * (0.6 + Math.random() * 0.9),
        color: recipe.colors[Math.floor(Math.random() * recipe.colors.length)],
        gravity: recipe.gravity,
        spin: Math.random() * Math.PI,
        confetti: kind === 'confetti',
      });
    }
    if (particles.length > 700) particles.splice(0, particles.length - 700);
    void state;
  }

  function update(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.spin += dt * 7;
    }
  }

  function draw(ctx) {
    for (const p of particles) {
      const alpha = Math.max(0, Math.min(1, p.life / (p.maxLife * 0.6)));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      if (p.confetti) {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.spin);
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  return { burst, update, draw, clear: () => { particles.length = 0; } };
}
