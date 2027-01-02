import {
  corpses,
  flashes,
  ghosts,
  parts,
  popups,
  setCorpses,
  setFlashes,
  setGhosts,
  setParts,
  setPopups,
  world,
} from './estado.js';
import { SCORCH } from './luces.js';
import { solidAt } from './mundo.js';
import { mk, rand, rint } from './util.js';

/** Versión oscurecida de un sprite, para los cadáveres. Se calcula una vez. */
export function darkOf(img) {
  if (!img.dark) {
    const c = mk(img.width, img.height);
    const x = c.getContext('2d');
    x.drawImage(img, 0, 0);
    x.globalCompositeOperation = 'source-atop';
    x.fillStyle = 'rgba(25,12,20,0.62)';
    x.fillRect(0, 0, c.width, c.height);
    img.dark = c;
  }
  return img.dark;
}

/** Suelta `n` chispas de color `c`. */
export function sparks(x, y, n, c) {
  for (let i = 0; i < n; i++) {
    const a = rand(0, 6.283);
    const s = rand(30, 110);
    parts.push({
      x,
      y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      life: rand(0.08, 0.22),
      max: 0.22,
      c,
      sz: 1,
      drag: 4,
      glow: true,
    });
  }
}

/**
 * Pinta una mancha permanente en el suelo.
 * @param n Número de gotas.
 * @param r Radio.
 */
export function decalSplat(x, y, col, n, r) {
  const d = world.decal;
  d.fillStyle = col;
  for (let i = 0; i < n; i++) {
    const a = rand(0, 6.283);
    const dd = rand(0, r);
    const px = x + Math.cos(a) * dd;
    const py = y + Math.sin(a) * dd;
    const s = rint(1, 3);
    d.fillRect(px | 0, py | 0, s, s);
  }
}

/** Pinta una quemadura permanente en el suelo. */
export function decalScorch(x, y, r) {
  const d = world.decal;
  d.globalAlpha = 0.6;
  d.drawImage(SCORCH, x - r, y - r, r * 2, r * 2);
  d.globalAlpha = 1;
}

/** Muestra un texto flotante que sube y desaparece. */
export function popup(x, y, txt, c) {
  popups.push({ x, y, txt, c, life: 1 });
}

/** Actualiza lo decorativo: partículas, destellos, estelas, cadáveres y textos flotantes. */
export function updateParts(dt) {
  for (const p of parts) {
    p.life -= dt;
    if (p.drag) {
      const k = Math.max(0, 1 - p.drag * dt);
      p.vx *= k;
      p.vy *= k;
    }
    const nx = p.x + p.vx * dt;
    const ny = p.y + p.vy * dt;
    if (p.col && solidAt(nx, ny)) {
      if (solidAt(nx, p.y)) {
        p.vx *= -0.4;
      } else {
        p.x = nx;
      }
      if (solidAt(p.x, ny)) {
        p.vy *= -0.35;
        p.vx *= 0.7;
      } else {
        p.y = ny;
      }
    } else {
      p.x = nx;
      p.y = ny;
    }
  }
  {
    const d = world && world.decal;
    if (d) {
      for (const p of parts) {
        if (p.stamp && p.life <= 0) {
          d.fillStyle = p.stamp;
          d.fillRect(p.x | 0, p.y | 0, p.sz, 1);
        }
      }
    }
  }
  setParts(parts.filter((p) => p.life > 0));
  if (parts.length > 900) {
    parts.splice(0, parts.length - 900);
  }
  for (const f of flashes) {
    f.life -= dt;
  }
  setFlashes(flashes.filter((f) => f.life > 0));
  for (const g of ghosts) {
    g.life -= dt;
  }
  setGhosts(ghosts.filter((g) => g.life > 0));
  for (const c of corpses) {
    c.life -= dt;
  }
  setCorpses(corpses.filter((c) => c.life > 0));
  for (const p of popups) {
    p.life -= dt;
    p.y -= 18 * dt;
  }
  setPopups(popups.filter((p) => p.life > 0));
}
