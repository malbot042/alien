import { world } from './estado.js';
import { T } from './tiles.js';
import { Stains } from './manchas.js';
import { TS } from './vista.js';

/**
 * Crea un mapa vacío de w x h casillas. `t` guarda el tipo de cada casilla (ver T) y `decal` las
 * manchas permanentes del suelo.
 */
export function makeWorld(w, h) {
  world?.decal.release();
  const d = new Stains(w * TS, h * TS);
  return {
    w,
    h,
    t: new Uint8Array(w * h),
    crateHp: new Map(),
    decal: d,
    exit: null,
  };
}

/** Tipo de la casilla (tx, ty); fuera del mapa cuenta como muro. */
export function tget(tx, ty) {
  if (tx < 0 || tx >= world.w || ty < 0) {
    return T.WALL;
  }
  if (ty >= world.h) {
    return T.WALL;
  }
  return world.t[ty * world.w + tx];
}

/** Indica si un tipo de casilla cierra el paso. */
export const solidT = (v) => v === T.WALL || v === T.CRATE;

/** Indica si el punto (x, y), en píxeles, cae en algo sólido. */
export const solidAt = (x, y) => solidT(tget(Math.floor(x / TS), Math.floor(y / TS)));

/** Indica si un rectángulo, en píxeles, toca algo sólido. */
export function hitSolid(x, y, w, h) {
  const x0 = Math.floor(x / TS);
  const x1 = Math.floor((x + w - 0.01) / TS);
  const y0 = Math.floor(y / TS);
  const y1 = Math.floor((y + h - 0.01) / TS);
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      if (solidT(tget(tx, ty))) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Mueve una entidad y la detiene contra los muros. Avanza en pasos de 6 píxeles como mucho, para no
 * atravesarlos.
 * @returns `{hx, hy}`: si ha chocado en cada eje.
 */
export function moveBox(e, dx, dy) {
  const r = { hx: false, hy: false };
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 6));
  const sx = dx / n;
  const sy = dy / n;
  for (let i = 0; i < n; i++) {
    if (sx) {
      e.x += sx;
      if (hitSolid(e.x, e.y, e.w, e.h)) {
        if (sx > 0) {
          e.x = Math.floor((e.x + e.w - 0.01) / TS) * TS - e.w;
        } else {
          e.x = (Math.floor(e.x / TS) + 1) * TS;
        }
        r.hx = true;
      }
    }
    if (sy) {
      e.y += sy;
      if (hitSolid(e.x, e.y, e.w, e.h)) {
        if (sy > 0) {
          e.y = Math.floor((e.y + e.h - 0.01) / TS) * TS - e.h;
        } else {
          e.y = (Math.floor(e.y / TS) + 1) * TS;
        }
        r.hy = true;
      }
    }
  }
  return r;
}

/** Indica si hay línea de visión entre dos puntos, sin nada sólido en medio. */
export function los(x0, y0, x1, y1) {
  const d = Math.hypot(x1 - x0, y1 - y0);
  const n = Math.ceil(d / 6);
  for (let i = 1; i < n; i++) {
    const t = i / n;
    if (solidAt(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t)) {
      return false;
    }
  }
  return true;
}

// ---------- Generación de nivel (cenital) ----------
/**
 * Casillas a las que se puede llegar andando desde (sx,sy). Las cajas cuentan como paso porque se
 * pueden romper.
 */
export function reachable(sx, sy) {
  const w = world.w;
  const h = world.h;
  const t = world.t;
  const seen = new Uint8Array(w * h);
  const q = [sy * w + sx];
  seen[q[0]] = 1;
  while (q.length) {
    const i = q.pop();
    const x = i % w;
    for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) {
      if (j >= 0 && j < w * h && !seen[j] && t[j] !== T.WALL) {
        seen[j] = 1;
        q.push(j);
      }
    }
  }
  return seen;
}
