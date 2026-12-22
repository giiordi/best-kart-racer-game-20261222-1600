// Procedural sprite art: every kart, palm, lighthouse and item is drawn
// with canvas paths at render time — no image assets. Sprites are drawn
// with their ground contact point at (x, y) and a width in pixels, so the
// road renderer can scale them by perspective.

import { PALETTE } from './config.js';

function roundedRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function ellipse(ctx, x, y, rx, ry, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

// Rear view of a kart and driver. `lean` tilts the whole kart for steering
// and drifting; boost flames, shield bubble, ink splats and drift sparks
// are layered by the caller through options.
export function drawKart(ctx, x, y, w, racer, options = {}) {
  const h = w * 0.72;
  const lean = options.lean || 0;
  const bounce = options.bounce || 0;
  const spin = options.spin || 0; // radians while spinning out

  ctx.save();
  ctx.translate(x, y + bounce);
  // Ground shadow stays planted even when the kart hops.
  ellipse(ctx, 0, -bounce + h * 0.02, w * 0.52, h * 0.09, 'rgba(20,16,40,0.35)');
  ctx.rotate(lean * 0.16 + spin);
  if (options.flip) ctx.scale(-1, 1);

  const wheelW = w * 0.17;
  const wheelH = h * 0.34;
  // Rear wheels with hub caps; front wheels peek out wider when leaning.
  for (const side of [-1, 1]) {
    const wx = side * w * 0.4;
    roundedRect(ctx, wx - wheelW / 2, -wheelH, wheelW, wheelH, wheelW * 0.32);
    ctx.fillStyle = '#1c1c26';
    ctx.fill();
    ellipse(ctx, wx, -wheelH * 0.42, wheelW * 0.24, wheelH * 0.2, '#cfd6e4');
    ellipse(ctx, wx, -wheelH * 0.42, wheelW * 0.11, wheelH * 0.09, racer.kartDark);
    const fx = side * w * (0.46 + Math.abs(lean) * 0.03);
    roundedRect(ctx, fx - wheelW * 0.36, -h * 0.3, wheelW * 0.72, h * 0.24, wheelW * 0.24);
    ctx.fillStyle = '#262633';
    ctx.fill();
  }

  // Chassis body with a darker undertray and bright side pods.
  roundedRect(ctx, -w * 0.42, -h * 0.46, w * 0.84, h * 0.34, w * 0.09);
  ctx.fillStyle = racer.kartDark;
  ctx.fill();
  roundedRect(ctx, -w * 0.46, -h * 0.56, w * 0.92, h * 0.3, w * 0.11);
  ctx.fillStyle = racer.kart;
  ctx.fill();
  // Racing stripe down the engine cover.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(-w * 0.055, -h * 0.56, w * 0.11, h * 0.3);
  // Side pod intakes.
  for (const side of [-1, 1]) {
    roundedRect(ctx, side * w * 0.3 - w * 0.07, -h * 0.5, w * 0.14, h * 0.13, w * 0.04);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fill();
  }

  // Exhaust pipes, with flames while boosting.
  for (const side of [-1, 1]) {
    const ex = side * w * 0.16;
    ellipse(ctx, ex, -h * 0.2, w * 0.045, h * 0.045, '#3a3f4d');
    ellipse(ctx, ex, -h * 0.2, w * 0.028, h * 0.028, '#11131c');
    if (options.boosting) {
      const flame = h * (0.34 + Math.random() * 0.22);
      const grad = ctx.createLinearGradient(0, -h * 0.18, 0, -h * 0.18 + flame);
      grad.addColorStop(0, '#fff3c4');
      grad.addColorStop(0.35, options.boostKind === 'chili' ? '#ff5964' : '#ffb03a');
      grad.addColorStop(1, 'rgba(255,89,100,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(ex - w * 0.05, -h * 0.18);
      ctx.lineTo(ex + w * 0.05, -h * 0.18);
      ctx.lineTo(ex, -h * 0.18 + flame);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Seat and driver torso.
  roundedRect(ctx, -w * 0.21, -h * 0.78, w * 0.42, h * 0.34, w * 0.09);
  ctx.fillStyle = '#232333';
  ctx.fill();
  roundedRect(ctx, -w * 0.17, -h * 0.82, w * 0.34, h * 0.32, w * 0.1);
  ctx.fillStyle = racer.suit;
  ctx.fill();
  // Arms reaching to the wheel.
  ctx.strokeStyle = racer.suit;
  ctx.lineWidth = w * 0.075;
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * w * 0.15, -h * 0.74);
    ctx.quadraticCurveTo(side * w * 0.3, -h * 0.66, side * w * 0.24, -h * 0.56);
    ctx.stroke();
    ellipse(ctx, side * w * 0.24, -h * 0.56, w * 0.045, w * 0.045, '#f2c79b');
  }

  // Helmet with stripe and visor shadow (seen from behind).
  const helmetR = w * 0.165;
  const helmetY = -h * 0.94;
  ellipse(ctx, 0, helmetY, helmetR, helmetR * 1.04, racer.helmet);
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, helmetY, helmetR, helmetR * 1.04, 0, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = racer.kart;
  ctx.fillRect(-helmetR * 0.32, helmetY - helmetR * 1.1, helmetR * 0.64, helmetR * 2.2);
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath();
  ctx.ellipse(-helmetR * 0.45, helmetY - helmetR * 0.45, helmetR * 0.34, helmetR * 0.5, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(20,16,40,0.35)';
  ctx.lineWidth = Math.max(1, w * 0.012);
  ctx.beginPath();
  ctx.ellipse(0, helmetY, helmetR, helmetR * 1.04, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Rear spoiler on two struts, above the helmet line from behind.
  ctx.fillStyle = racer.kartDark;
  ctx.fillRect(-w * 0.3, -h * 0.72, w * 0.05, h * 0.2);
  ctx.fillRect(w * 0.25, -h * 0.72, w * 0.05, h * 0.2);
  roundedRect(ctx, -w * 0.47, -h * 0.82, w * 0.94, h * 0.1, w * 0.035);
  ctx.fillStyle = racer.kart;
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = `900 ${Math.max(7, w * 0.075)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (w > 70) ctx.fillText(racer.short, 0, -h * 0.768);

  // Ink splats clinging to the kart after a splash.
  if (options.inked) {
    ctx.fillStyle = PALETTE.ink;
    const splats = [[-0.3, -0.5, 0.11], [0.24, -0.62, 0.14], [0.02, -0.86, 0.1], [-0.12, -0.3, 0.08], [0.36, -0.36, 0.09]];
    for (const [sx, sy, sr] of splats) {
      ellipse(ctx, sx * w, sy * h, sr * w, sr * h * 0.8, PALETTE.ink);
      ellipse(ctx, sx * w + sr * w * 0.9, sy * h + sr * h * 0.4, sr * w * 0.4, sr * h * 0.32, PALETTE.ink);
    }
  }

  ctx.restore();

  // Bubble shield wraps the whole kart with a soap-film sheen.
  if (options.shield) {
    ctx.save();
    ctx.translate(x, y - h * 0.48 + bounce);
    const r = w * 0.62;
    const grad = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r);
    grad.addColorStop(0, 'rgba(190,240,255,0.42)');
    grad.addColorStop(0.7, 'rgba(84,200,255,0.16)');
    grad.addColorStop(1, 'rgba(84,200,255,0.38)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(220,248,255,0.85)';
    ctx.lineWidth = Math.max(1.5, w * 0.014);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.82, Math.PI * 1.05, Math.PI * 1.45);
    ctx.stroke();
    ctx.restore();
  }
}

export function drawPalm(ctx, x, y, w, sway = 0) {
  const h = w * 1.9;
  ctx.save();
  ctx.translate(x, y);
  ellipse(ctx, 0, 0, w * 0.34, w * 0.07, 'rgba(20,60,40,0.3)');
  // Curved trunk with ring bands.
  ctx.strokeStyle = '#8a5a33';
  ctx.lineCap = 'round';
  ctx.lineWidth = w * 0.11;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(w * 0.12, -h * 0.55, w * (0.3 + sway), -h);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,0.18)';
  ctx.lineWidth = w * 0.115;
  for (let i = 1; i <= 4; i++) {
    const t = i / 5;
    const px = w * (0.24 * t * t + sway * t);
    ctx.beginPath();
    ctx.moveTo(px - w * 0.05, -h * t);
    ctx.lineTo(px + w * 0.05, -h * t - w * 0.03);
    ctx.stroke();
  }
  // Fronds.
  const topX = w * (0.3 + sway);
  const topY = -h;
  for (let i = 0; i < 7; i++) {
    const angle = Math.PI * (0.05 + i * 0.15);
    const len = w * (0.95 + (i % 3) * 0.16);
    const endX = topX + Math.cos(angle) * len * (i < 3.5 ? -1 : 1) * 0.9;
    const endY = topY - Math.sin(angle) * len * 0.42 + len * 0.34;
    ctx.strokeStyle = i % 2 ? '#1f8a4c' : '#27a85c';
    ctx.lineWidth = w * 0.075;
    ctx.beginPath();
    ctx.moveTo(topX, topY);
    ctx.quadraticCurveTo(topX + (endX - topX) * 0.55, topY - len * 0.34, endX, endY);
    ctx.stroke();
  }
  // Coconuts.
  ellipse(ctx, topX - w * 0.08, topY + w * 0.09, w * 0.09, w * 0.09, '#6d4a26');
  ellipse(ctx, topX + w * 0.07, topY + w * 0.11, w * 0.08, w * 0.08, '#7d5730');
  ctx.restore();
}

export function drawRock(ctx, x, y, w) {
  ctx.save();
  ctx.translate(x, y);
  ellipse(ctx, 0, 0, w * 0.5, w * 0.1, 'rgba(20,16,40,0.28)');
  ctx.fillStyle = '#8d8fa3';
  ctx.beginPath();
  ctx.moveTo(-w * 0.5, 0);
  ctx.lineTo(-w * 0.34, -w * 0.42);
  ctx.lineTo(-w * 0.05, -w * 0.62);
  ctx.lineTo(w * 0.32, -w * 0.4);
  ctx.lineTo(w * 0.5, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#a8abc0';
  ctx.beginPath();
  ctx.moveTo(-w * 0.34, -w * 0.42);
  ctx.lineTo(-w * 0.05, -w * 0.62);
  ctx.lineTo(w * 0.1, -w * 0.2);
  ctx.lineTo(-w * 0.18, -w * 0.12);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawCoral(ctx, x, y, w) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = '#ff7e67';
  ctx.lineCap = 'round';
  const branches = [[0, 0, -0.1, -0.8], [0, 0, 0.28, -0.62], [0, 0, -0.42, -0.5], [-0.1, -0.45, -0.34, -0.86], [0.16, -0.36, 0.44, -0.7]];
  for (const [x1, y1, x2, y2] of branches) {
    ctx.lineWidth = w * 0.13;
    ctx.beginPath();
    ctx.moveTo(x1 * w, y1 * w);
    ctx.quadraticCurveTo((x1 + x2) / 2 * w, (y1 + y2) / 2 * w - w * 0.08, x2 * w, y2 * w);
    ctx.stroke();
    ellipse(ctx, x2 * w, y2 * w, w * 0.085, w * 0.085, '#ffb03a');
  }
  ctx.restore();
}

export function drawGrandstand(ctx, x, y, w) {
  const h = w * 0.62;
  ctx.save();
  ctx.translate(x, y);
  // Tiered benches.
  for (let row = 0; row < 4; row++) {
    const rowY = -h * (0.18 + row * 0.17);
    ctx.fillStyle = row % 2 ? '#e8e2d4' : '#f7f1e2';
    ctx.fillRect(-w / 2 + row * w * 0.03, rowY - h * 0.15, w - row * w * 0.06, h * 0.15);
    // Crowd dots in festival colours.
    const colors = ['#ff5964', '#ffb03a', '#1fb6c9', '#9b5de5', '#7ac74f', '#fdf6ec'];
    for (let i = 0; i < 16; i++) {
      const cx = -w / 2 + (i + 0.5) * (w / 16) + ((i * 37 + row * 13) % 7 - 3) * w * 0.006;
      ellipse(ctx, cx, rowY - h * 0.07, w * 0.016, w * 0.016, colors[(i + row * 3) % colors.length]);
    }
  }
  // Roof on posts with a striped valance.
  ctx.fillStyle = '#33507e';
  ctx.fillRect(-w * 0.42, -h * 0.92, w * 0.045, h * 0.3);
  ctx.fillRect(w * 0.375, -h * 0.92, w * 0.045, h * 0.3);
  ctx.beginPath();
  ctx.moveTo(-w * 0.56, -h * 0.9);
  ctx.lineTo(0, -h * 1.12);
  ctx.lineTo(w * 0.56, -h * 0.9);
  ctx.closePath();
  ctx.fillStyle = '#e33f4e';
  ctx.fill();
  for (let i = 0; i < 8; i++) {
    if (i % 2) continue;
    ctx.fillStyle = '#fdf6ec';
    const sx = -w * 0.56 + i * w * 0.14;
    ctx.fillRect(sx, -h * 0.9, w * 0.07, h * 0.07);
  }
  ctx.restore();
}

export function drawFlag(ctx, x, y, w, time = 0) {
  const h = w * 2.6;
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#e8e2d4';
  ctx.fillRect(-w * 0.035, -h, w * 0.07, h);
  const wave = Math.sin(time * 5 + x * 0.01) * w * 0.08;
  ctx.fillStyle = '#ff5964';
  ctx.beginPath();
  ctx.moveTo(0, -h);
  ctx.quadraticCurveTo(w * 0.55, -h + wave, w * 1.05, -h + w * 0.22 + wave);
  ctx.quadraticCurveTo(w * 0.55, -h + w * 0.42 + wave, 0, -h + w * 0.5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fdf6ec';
  ctx.beginPath();
  ctx.moveTo(0, -h + w * 0.17);
  ctx.quadraticCurveTo(w * 0.55, -h + w * 0.17 + wave, w * 1.0, -h + w * 0.3 + wave);
  ctx.quadraticCurveTo(w * 0.55, -h + w * 0.38 + wave, 0, -h + w * 0.36);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawLighthouse(ctx, x, y, w, time = 0) {
  const h = w * 2.5;
  ctx.save();
  ctx.translate(x, y);
  ellipse(ctx, 0, 0, w * 0.55, w * 0.1, 'rgba(20,16,40,0.3)');
  // Tapered striped tower.
  const stripes = ['#fdf6ec', '#e33f4e', '#fdf6ec', '#e33f4e', '#fdf6ec'];
  for (let i = 0; i < stripes.length; i++) {
    const t0 = i / stripes.length;
    const t1 = (i + 1) / stripes.length;
    const w0 = w * (0.42 - t0 * 0.16);
    const w1 = w * (0.42 - t1 * 0.16);
    ctx.fillStyle = stripes[i];
    ctx.beginPath();
    ctx.moveTo(-w0, -h * 0.82 * t0);
    ctx.lineTo(w0, -h * 0.82 * t0);
    ctx.lineTo(w1, -h * 0.82 * t1);
    ctx.lineTo(-w1, -h * 0.82 * t1);
    ctx.closePath();
    ctx.fill();
  }
  // Lamp room and rotating beam.
  const lampY = -h * 0.9;
  const beamAngle = Math.sin(time * 0.7) * 0.5;
  ctx.save();
  ctx.translate(0, lampY);
  ctx.rotate(beamAngle);
  const beam = ctx.createLinearGradient(0, 0, w * 3.2, 0);
  beam.addColorStop(0, 'rgba(255,243,196,0.5)');
  beam.addColorStop(1, 'rgba(255,243,196,0)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(w * 3.2, -w * 0.42);
  ctx.lineTo(w * 3.2, w * 0.42);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#232333';
  ctx.fillRect(-w * 0.24, lampY - w * 0.16, w * 0.48, w * 0.34);
  ellipse(ctx, 0, lampY, w * 0.15, w * 0.15, '#fff3c4');
  ctx.beginPath();
  ctx.moveTo(-w * 0.32, lampY - w * 0.16);
  ctx.lineTo(0, lampY - w * 0.52);
  ctx.lineTo(w * 0.32, lampY - w * 0.16);
  ctx.closePath();
  ctx.fillStyle = '#33507e';
  ctx.fill();
  // Door and window.
  roundedRect(ctx, -w * 0.09, -h * 0.16, w * 0.18, h * 0.16, w * 0.07);
  ctx.fillStyle = '#33507e';
  ctx.fill();
  ellipse(ctx, 0, -h * 0.52, w * 0.07, w * 0.09, '#ffe74c');
  ctx.restore();
}

export function drawArch(ctx, x, y, w) {
  // Coral arch spanning the road; width here is the full road width.
  const h = w * 0.34;
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = '#ff7e67';
  ctx.lineWidth = w * 0.045;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-w * 0.56, 0);
  ctx.quadraticCurveTo(-w * 0.52, -h, 0, -h);
  ctx.quadraticCurveTo(w * 0.52, -h, w * 0.56, 0);
  ctx.stroke();
  ctx.strokeStyle = '#ffb03a';
  ctx.lineWidth = w * 0.02;
  ctx.beginPath();
  ctx.moveTo(-w * 0.56, -h * 0.12);
  ctx.quadraticCurveTo(-w * 0.5, -h * 1.02, 0, -h * 1.02);
  ctx.quadraticCurveTo(w * 0.5, -h * 1.02, w * 0.56, -h * 0.12);
  ctx.stroke();
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    const ax = (t - 0.5) * w * 1.04;
    const ay = -h * (1 - Math.pow(Math.abs(t - 0.5) * 2, 2) * 0.55) - h * 0.04;
    ellipse(ctx, ax, ay, w * 0.022, w * 0.022, i % 2 ? '#ff5964' : '#ffe74c');
  }
  ctx.restore();
}

export function drawHut(ctx, x, y, w) {
  const h = w * 0.85;
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#f2d492';
  ctx.fillRect(-w * 0.42, -h * 0.55, w * 0.84, h * 0.55);
  ctx.fillStyle = '#1fb6c9';
  ctx.fillRect(-w * 0.42, -h * 0.55, w * 0.84, h * 0.12);
  ctx.beginPath();
  ctx.moveTo(-w * 0.55, -h * 0.55);
  ctx.lineTo(0, -h);
  ctx.lineTo(w * 0.55, -h * 0.55);
  ctx.closePath();
  ctx.fillStyle = '#c98a4b';
  ctx.fill();
  ctx.strokeStyle = 'rgba(90,55,20,0.5)';
  ctx.lineWidth = w * 0.02;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(i * w * 0.16, -h * 0.55);
    ctx.lineTo(i * w * 0.07, -h * 0.92);
    ctx.stroke();
  }
  roundedRect(ctx, -w * 0.11, -h * 0.36, w * 0.22, h * 0.36, w * 0.04);
  ctx.fillStyle = '#754a2c';
  ctx.fill();
  ellipse(ctx, -w * 0.27, -h * 0.34, w * 0.08, w * 0.08, '#ffe74c');
  ellipse(ctx, w * 0.27, -h * 0.34, w * 0.08, w * 0.08, '#ffe74c');
  ctx.restore();
}

export function drawSign(ctx, x, y, w, label = '»') {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#5b4632';
  ctx.fillRect(-w * 0.04, -w * 0.9, w * 0.08, w * 0.9);
  roundedRect(ctx, -w * 0.42, -w * 1.28, w * 0.84, w * 0.44, w * 0.07);
  ctx.fillStyle = '#fdf6ec';
  ctx.fill();
  ctx.strokeStyle = '#e33f4e';
  ctx.lineWidth = w * 0.05;
  ctx.stroke();
  ctx.fillStyle = '#e33f4e';
  ctx.font = `900 ${w * 0.34}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 0, -w * 1.05);
  ctx.restore();
}

export function drawShortcutSign(ctx, x, y, w) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#5b4632';
  ctx.fillRect(-w * 0.04, -w * 1.1, w * 0.08, w * 1.1);
  roundedRect(ctx, -w * 0.72, -w * 1.62, w * 1.44, w * 0.56, w * 0.08);
  ctx.fillStyle = '#ff8c42';
  ctx.fill();
  ctx.strokeStyle = '#fdf6ec';
  ctx.lineWidth = w * 0.045;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 ${w * 0.3}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('BEACH CUT →', 0, -w * 1.33);
  ctx.restore();
}

export function drawUmbrella(ctx, x, y, w) {
  ctx.save();
  ctx.translate(x, y);
  ellipse(ctx, 0, 0, w * 0.42, w * 0.07, 'rgba(120,80,20,0.3)');
  ctx.strokeStyle = '#e8e2d4';
  ctx.lineWidth = w * 0.045;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(w * 0.08, -w * 0.95);
  ctx.stroke();
  for (let i = 0; i < 6; i++) {
    const a0 = Math.PI + (i / 6) * Math.PI;
    const a1 = Math.PI + ((i + 1) / 6) * Math.PI;
    ctx.fillStyle = i % 2 ? '#fdf6ec' : '#ff5964';
    ctx.beginPath();
    ctx.moveTo(w * 0.08, -w * 0.95);
    ctx.arc(w * 0.08, -w * 0.95, w * 0.62, a0, a1);
    ctx.closePath();
    ctx.fill();
  }
  ellipse(ctx, w * 0.08, -w * 1.6, w * 0.05, w * 0.05, '#ffe74c');
  ctx.restore();
}

// Start/finish gantry spanning the road with a checkered banner.
export function drawGantry(ctx, x, y, roadWidthPx) {
  const w = roadWidthPx;
  const h = w * 0.42;
  ctx.save();
  ctx.translate(x, y);
  for (const side of [-1, 1]) {
    const px = side * w * 0.58;
    ctx.fillStyle = '#33507e';
    ctx.fillRect(px - w * 0.025, -h, w * 0.05, h);
    ctx.fillStyle = '#e33f4e';
    ctx.fillRect(px - w * 0.025, -h, w * 0.05, h * 0.16);
    ellipse(ctx, px, -h - w * 0.02, w * 0.035, w * 0.035, '#ffe74c');
  }
  // Banner beam.
  roundedRect(ctx, -w * 0.62, -h - w * 0.1, w * 1.24, w * 0.13, w * 0.03);
  ctx.fillStyle = '#232a4d';
  ctx.fill();
  // Checkered strip along the beam.
  const cells = 16;
  const cellW = (w * 1.24) / cells;
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < cells; i++) {
      ctx.fillStyle = (i + row) % 2 ? '#14141f' : '#fdf6ec';
      ctx.fillRect(-w * 0.62 + i * cellW, -h - w * 0.1 + row * w * 0.032, cellW, w * 0.032);
    }
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 ${w * 0.062}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('CORAL COAST KART CUP', 0, -h - w * 0.012);
  ctx.restore();
}

// Floating item box: a spinning gift cube with a glowing question mark.
export function drawItemBox(ctx, x, y, w, time = 0) {
  const bob = Math.sin(time * 3.2 + x * 0.02) * w * 0.08;
  const squash = 0.78 + Math.abs(Math.sin(time * 2.4 + x * 0.01)) * 0.22;
  ctx.save();
  ctx.translate(x, y + bob);
  ellipse(ctx, 0, -bob + w * 0.62, w * 0.4, w * 0.09, 'rgba(20,16,40,0.3)');
  ctx.scale(squash, 1);
  const grad = ctx.createLinearGradient(-w / 2, -w / 2, w / 2, w / 2);
  grad.addColorStop(0, PALETTE.itemBoxAlt);
  grad.addColorStop(0.55, PALETTE.itemBox);
  grad.addColorStop(1, '#c22f6d');
  roundedRect(ctx, -w / 2, -w / 2, w, w, w * 0.16);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = Math.max(1.5, w * 0.045);
  ctx.stroke();
  // Ribbon cross.
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillRect(-w * 0.09, -w / 2, w * 0.18, w);
  ctx.fillRect(-w / 2, -w * 0.09, w, w * 0.18);
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 ${w * 0.62}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(120,10,60,0.65)';
  ctx.shadowBlur = w * 0.08;
  ctx.fillText('?', 0, w * 0.03);
  ctx.restore();
}

export function drawCoin(ctx, x, y, w, time = 0) {
  const spin = Math.abs(Math.cos(time * 4 + x * 0.03));
  const bob = Math.sin(time * 3 + x * 0.02) * w * 0.07;
  ctx.save();
  ctx.translate(x, y + bob);
  ellipse(ctx, 0, -bob + w * 0.55, w * 0.34, w * 0.08, 'rgba(20,16,40,0.28)');
  ctx.scale(0.25 + spin * 0.75, 1);
  ellipse(ctx, 0, 0, w * 0.5, w * 0.5, PALETTE.coinEdge);
  ellipse(ctx, 0, 0, w * 0.42, w * 0.42, PALETTE.coin);
  ellipse(ctx, 0, 0, w * 0.3, w * 0.3, '#ffe74c');
  ctx.fillStyle = PALETTE.coinEdge;
  ctx.font = `900 ${w * 0.44}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('C', 0, w * 0.02);
  ctx.restore();
}

// Small item glyph used in the HUD slot and toasts.
export function drawItemGlyph(ctx, x, y, w, itemId) {
  ctx.save();
  ctx.translate(x, y);
  if (itemId === 'chili') {
    ctx.rotate(-0.5);
    ctx.fillStyle = '#e33f4e';
    ctx.beginPath();
    ctx.moveTo(-w * 0.1, -w * 0.42);
    ctx.quadraticCurveTo(w * 0.55, -w * 0.2, w * 0.3, w * 0.42);
    ctx.quadraticCurveTo(w * 0.05, w * 0.1, -w * 0.32, w * 0.18);
    ctx.quadraticCurveTo(-w * 0.42, -w * 0.2, -w * 0.1, -w * 0.42);
    ctx.fill();
    ctx.strokeStyle = '#1f8a4c';
    ctx.lineWidth = w * 0.11;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-w * 0.1, -w * 0.42);
    ctx.quadraticCurveTo(-w * 0.05, -w * 0.62, w * 0.16, -w * 0.66);
    ctx.stroke();
  } else if (itemId === 'shield') {
    const grad = ctx.createRadialGradient(-w * 0.15, -w * 0.2, w * 0.05, 0, 0, w * 0.5);
    grad.addColorStop(0, 'rgba(220,248,255,0.95)');
    grad.addColorStop(1, 'rgba(84,200,255,0.45)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, w * 0.48, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#54c8ff';
    ctx.lineWidth = w * 0.06;
    ctx.stroke();
    ellipse(ctx, -w * 0.16, -w * 0.2, w * 0.12, w * 0.08, 'rgba(255,255,255,0.9)');
  } else if (itemId === 'ink') {
    ctx.fillStyle = '#5a4bb0';
    ellipse(ctx, 0, 0, w * 0.34, w * 0.3, '#5a4bb0');
    ellipse(ctx, -w * 0.36, -w * 0.18, w * 0.16, w * 0.14, '#5a4bb0');
    ellipse(ctx, w * 0.38, w * 0.12, w * 0.18, w * 0.15, '#5a4bb0');
    ellipse(ctx, w * 0.1, -w * 0.4, w * 0.12, w * 0.11, '#5a4bb0');
    ellipse(ctx, -w * 0.08, -w * 0.08, w * 0.09, w * 0.07, '#7a6fd0');
  } else if (itemId === 'magnet') {
    ctx.lineWidth = w * 0.24;
    ctx.strokeStyle = '#e33f4e';
    ctx.beginPath();
    ctx.arc(0, -w * 0.08, w * 0.3, Math.PI, 0);
    ctx.stroke();
    ctx.strokeStyle = '#fdf6ec';
    ctx.beginPath();
    ctx.moveTo(-w * 0.3, -w * 0.08);
    ctx.lineTo(-w * 0.3, w * 0.34);
    ctx.moveTo(w * 0.3, -w * 0.08);
    ctx.lineTo(w * 0.3, w * 0.34);
    ctx.stroke();
  } else {
    drawCoin(ctx, 0, 0, w * 0.95, 0);
  }
  ctx.restore();
}

export function drawTrophy(ctx, x, y, w) {
  ctx.save();
  ctx.translate(x, y);
  const grad = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
  grad.addColorStop(0, '#c98a12');
  grad.addColorStop(0.5, '#ffd23e');
  grad.addColorStop(1, '#c98a12');
  ctx.fillStyle = grad;
  // Cup bowl.
  ctx.beginPath();
  ctx.moveTo(-w * 0.36, -w * 0.5);
  ctx.lineTo(w * 0.36, -w * 0.5);
  ctx.quadraticCurveTo(w * 0.34, w * 0.05, 0, w * 0.12);
  ctx.quadraticCurveTo(-w * 0.34, w * 0.05, -w * 0.36, -w * 0.5);
  ctx.fill();
  // Handles.
  ctx.strokeStyle = '#e0a81e';
  ctx.lineWidth = w * 0.09;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(side * w * 0.42, -w * 0.3, w * 0.17, side > 0 ? -1.2 : Math.PI - 1.9, side > 0 ? 1.9 : Math.PI + 1.2, side < 0);
    ctx.stroke();
  }
  // Stem and base.
  ctx.fillStyle = grad;
  ctx.fillRect(-w * 0.08, w * 0.1, w * 0.16, w * 0.24);
  roundedRect(ctx, -w * 0.3, w * 0.34, w * 0.6, w * 0.14, w * 0.04);
  ctx.fill();
  ctx.fillStyle = '#754a2c';
  ctx.fillRect(-w * 0.34, w * 0.48, w * 0.68, w * 0.1);
  // Star on the bowl.
  ctx.fillStyle = '#fff3c4';
  ctx.font = `900 ${w * 0.34}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('★', 0, -w * 0.22);
  ctx.restore();
}
