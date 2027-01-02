import { TH } from './ambientes.js';
import { G, world } from './estado.js';
import { ctx } from './lapiz.js';
import { F, T } from './tiles.js';
import { H, TS, W } from './vista.js';

/** Reparte adornos sin colisión por el suelo, según el ambiente. */
export function decorate(R) {
  const d = world.decal;
  const w = world.w;
  const h = world.h;
  const n = (w * h * 0.05) | 0;
  for (let i = 0; i < n; i++) {
    const tx = (1 + R() * (w - 2)) | 0;
    const ty = (2 + R() * (h - 4)) | 0;
    if (world.t[ty * w + tx] !== T.EMPTY) {
      continue;
    }
    const X = tx * TS + 2 + ((R() * 9) | 0);
    const Y = ty * TS + 2 + ((R() * 9) | 0);
    const r = R();
    switch (TH.deco) {
      case 'ruins':
        if (r < 0.4) {
          F(d, '#3a3e44', X, Y, 3, 2);
          F(d, '#2a2d31', X + 1, Y + 2, 4, 1);
          F(d, '#4a4f56', X, Y, 1, 1);
        } else if (r < 0.7) {
          F(d, 'rgba(0,0,0,0.35)', X - 1, Y, 5, 3);
          F(d, 'rgba(0,0,0,0.35)', X, Y - 1, 3, 5);
        } else {
          F(d, '#8a7a50', X, Y, 1, 2);
          F(d, '#8a7a50', X + 3, Y + 1, 1, 2);
        }
        break;
      case 'jungle':
        if (r < 0.5) {
          F(d, '#2c6630', X + 2, Y, 1, 4);
          F(d, '#2c6630', X, Y + 1, 2, 1);
          F(d, '#2c6630', X + 3, Y + 1, 2, 1);
          F(d, '#3f8a3a', X + 1, Y + 2, 1, 1);
          F(d, '#3f8a3a', X + 3, Y + 2, 1, 1);
        } else if (r < 0.75) {
          F(d, '#4a4a40', X, Y, 3, 2);
          F(d, '#5e5e52', X, Y, 2, 1);
        } else {
          F(d, R() < 0.5 ? '#e05a8a' : '#e8d84a', X, Y, 2, 2);
          F(d, '#2c6630', X + 1, Y + 2, 1, 2);
        }
        break;
      case 'bunker':
        if (r < 0.35) {
          F(d, '#8a7010', X, Y, 5, 1);
          F(d, '#8a7010', X + 4, Y - 1, 1, 3);
        } else if (r < 0.6) {
          F(d, '#c8c8c0', X, Y, 2, 3);
          F(d, '#9a9a92', X, Y + 2, 2, 1);
        } else if (r < 0.8) {
          F(d, 'rgba(120,10,10,0.6)', X, Y, 3, 2);
          F(d, 'rgba(120,10,10,0.6)', X + 2, Y + 1, 2, 2);
        } else {
          F(d, '#3a3e44', X, Y, 4, 1);
          F(d, '#d4a017', X, Y, 1, 1);
        }
        break;
      case 'cave':
        if (r < 0.4) {
          F(d, '#4a3f36', X, Y, 3, 3);
          F(d, '#6a5a4c', X, Y, 2, 1);
        } else if (r < 0.6) {
          F(d, '#d8d0b8', X, Y, 4, 1);
          F(d, '#d8d0b8', X + 1, Y + 1, 1, 2);
        } else if (r < 0.8) {
          F(d, '#2a6aa0', X, Y, 1, 2);
          F(d, '#7fd0ff', X, Y, 1, 1);
        } else {
          F(d, 'rgba(255,120,30,0.25)', X, Y, 3, 3);
        }
        break;
      case 'alien':
        if (r < 0.4) {
          F(d, '#200a28', X, Y, 3, 3);
          F(d, '#6dff4a', X + 1, Y + 1, 1, 1);
        } else if (r < 0.75) {
          let a = X;
          let b = Y;
          for (let k = 0; k < 10; k++) {
            F(d, '#4a1d55', a, b, 1, 1);
            if (R() < 0.5) {
              a += R() < 0.5 ? -1 : 1;
            } else {
              b += R() < 0.5 ? -1 : 1;
            }
          }
        } else {
          F(d, '#8c3fb8', X, Y, 2, 2);
          F(d, '#c77dff', X, Y, 1, 1);
        }
        break;
    }
  }
}

const MOTES = Array.from({ length: 80 }, () => ({
  x: Math.random() * 4096,
  y: Math.random() * 4096,
  z: 0.5 + Math.random() * 0.8,
  s: Math.random(),
}));

/**
 * Dibuja el clima por encima de la escena: lluvia, ceniza, polvo, esporas o alarma.
 * @param cx X de la cámara.
 * @param cy Y de la cámara.
 */
export function drawAmbient(cx, cy) {
  const a = TH.amb;
  const t = G.t;
  const md = (v, m) => ((v % m) + m) % m;
  if (a === 'rain') {
    ctx.strokeStyle = 'rgba(170,200,255,0.25)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (const m of MOTES) {
      const x = md(m.x - t * 70 * m.z - cx * m.z, W);
      const y = md(m.y + t * 330 * m.z - cy * m.z, H);
      ctx.moveTo(x, y);
      ctx.lineTo(x - 3, y + 8);
    }
    ctx.stroke();
    if (G.bolt > 0) {
      ctx.fillStyle = `rgba(220,230,255,${G.bolt * 1.6})`;
      ctx.fillRect(0, 0, W, H);
    }
    return;
  }
  const cfg = {
    ash: [-6, 14, ['#8a8a8a', '#5a5a5a', '#c06030']],
    dust: [4, 6, ['#c8a060', '#8a6a40']],
    spores: [5, -12, ['#7dff3a', '#c77dff']],
    alarm: [2, 4, ['#6a6a6a']],
  }[a];
  if (!cfg) {
    return;
  }
  for (const m of MOTES) {
    const x = md(m.x + cfg[0] * t * m.z + Math.sin(t + m.s * 9) * 4 - cx * m.z, W);
    const y = md(m.y + cfg[1] * t * m.z - cy * m.z, H);
    ctx.globalAlpha = 0.3 + 0.3 * Math.sin(t * 2 + m.s * 9);
    ctx.fillStyle = cfg[2][(m.s * cfg[2].length) | 0];
    ctx.fillRect(x | 0, y | 0, 1, 1);
  }
  ctx.globalAlpha = 1;
  if (a === 'alarm') {
    const k = (Math.sin(t * 3) + 1) / 2;
    ctx.fillStyle = `rgba(255,0,0,${0.03 + k * 0.08})`;
    ctx.fillRect(0, 0, W, H);
  }
}
