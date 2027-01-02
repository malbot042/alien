import { TCH, keys, pressed } from './entrada.js';
import { G, P, enemies } from './estado.js';
import { K } from './jugador.js';
import { los, solidAt, tget } from './mundo.js';
import { T } from './tiles.js';
import { clamp } from './util.js';
import { H, TS, W } from './vista.js';

// ---------- apuntado por teclado / mando ----------
export let aimMode = 'mouse';

/** Cambia `aimMode` desde otro módulo (un import es de solo lectura). */
export const setAimMode = (v) => (aimMode = v);

export let pad = null;

export const padKeys = {};

// Las flechas marcan una dirección; la mira gira hasta ella y se ajusta al enemigo visible que haya dentro del cono.
const AIM_CONE = 0.52;

export const AIM_TURN = 14;

export let aimTgt = null;

/** Diferencia entre dos ángulos, entre -PI y PI. */
export const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

/** Indica si un enemigo está en pantalla y a la vista. */
const canHit = (e) => {
  const ex = e.x + e.w / 2;
  const ey = e.y + e.h / 2;
  return (
    !e.dead &&
    !e.under &&
    ex >= G.camx &&
    ex <= G.camx + W &&
    ey >= G.camy &&
    ey <= G.camy + H &&
    los(P.x + P.w / 2, P.y + P.h / 2, ex, ey)
  );
};

/**
 * Mejor enemigo visible en una dirección; prefiere el más cercano y centrado, y mantener el actual.
 * @param dir Ángulo en radianes.
 * @param cone Desvío máximo.
 */
function keyTarget(dir, cone = AIM_CONE) {
  const ox = P.x + P.w / 2;
  const oy = P.y + P.h / 2;
  let best = null;
  let bs = 1e9;
  for (const e of enemies) {
    if (e.dead || e.under) {
      continue;
    }
    const ex = e.x + e.w / 2;
    const ey = e.y + e.h / 2;
    if (ex < G.camx || ex > G.camx + W || ey < G.camy || ey > G.camy + H) {
      continue;
    }
    const off = Math.abs(angDiff(Math.atan2(ey - oy, ex - ox), dir));
    if (off > cone) {
      continue;
    }
    const d = Math.hypot(ex - ox, ey - oy);
    const sc = d + off * 80 - (e === aimTgt ? 30 : 0);
    if (sc < bs && los(ox, oy, ex, ey)) {
      bs = sc;
      best = e;
    }
  }
  return best;
}

// Cajas y barriles: solo se apuntan si no hay ningun enemigo en esa direccion, y de cerca.
const CRATE_R = 125;

/** Indica si una caja está a tiro, sin otro obstáculo delante. */
function crateOpen(tx, ty) {
  // se ve si lo primero solido en la linea es la propia caja
  if (tget(tx, ty) !== T.CRATE) {
    return false;
  }
  const ox = P.x + P.w / 2;
  const oy = P.y + P.h / 2;
  const dx = tx * TS + 8 - ox;
  const dy = ty * TS + 8 - oy;
  const d = Math.hypot(dx, dy);
  const n = Math.ceil(d / 3);
  if (
    d > CRATE_R + 12 ||
    Math.abs(ox + dx - G.camx - W / 2) > W / 2 ||
    Math.abs(oy + dy - G.camy - H / 2) > H / 2
  ) {
    return false;
  }
  for (let i = 1; i < n; i++) {
    const x = ox + (dx * i) / n;
    const y = oy + (dy * i) / n;
    if (solidAt(x, y)) {
      return Math.floor(x / TS) === tx && Math.floor(y / TS) === ty;
    }
  }
  return true;
}

/** Mejor caja en una dirección, como un blanco falso con `crate: true`; null si no hay. */
function crateTarget(dir, cone) {
  const ox = P.x + P.w / 2;
  const oy = P.y + P.h / 2;
  const cx = Math.floor(ox / TS);
  const cy = Math.floor(oy / TS);
  const R = Math.ceil(CRATE_R / TS);
  const old = aimTgt && aimTgt.crate ? aimTgt : null;
  let best = null;
  let bs = 1e9;
  for (let ty = cy - R; ty <= cy + R; ty++) {
    for (let tx = cx - R; tx <= cx + R; tx++) {
      if (tget(tx, ty) !== T.CRATE) {
        continue;
      }
      const dx = tx * TS + 8 - ox;
      const dy = ty * TS + 8 - oy;
      const d = Math.hypot(dx, dy);
      const off = Math.abs(angDiff(Math.atan2(dy, dx), dir));
      if (d > CRATE_R || off > cone) {
        continue;
      }
      const same = old && old.tx === tx && old.ty === ty;
      const sc = d + off * 80 - (same ? 30 : 0);
      if (sc < bs && crateOpen(tx, ty)) {
        bs = sc;
        best = same ? old : { crate: true, tx, ty, x: tx * TS, y: ty * TS, w: TS, h: TS, vx: 0, vy: 0 };
      }
    }
  }
  return best;
}

/** Gira la mira (G.kaim) hacia `dir` o hacia el blanco, adelantándose a su movimiento. */
function keyAim(dir, dt, tgt = keyTarget(dir) || crateTarget(dir, AIM_CONE)) {
  const ox = P.x + P.w / 2;
  const oy = P.y + P.h / 2;
  let want = dir;
  aimTgt = tgt;
  if (aimTgt) {
    const e = aimTgt;
    const ex = e.x + e.w / 2 - ox;
    const ey = e.y + e.h / 2 - oy;
    const t = P.weapon === 1 ? 0 : Math.hypot(ex, ey) / 430;
    want = Math.atan2(ey + e.vy * t, ex + e.vx * t);
  }
  const d = angDiff(want, G.kaim);
  const m = AIM_TURN * dt;
  G.kaim += aimSnap || Math.abs(d) > 0.6 ? d : clamp(d, -m, m);
}

// Disparo sin apuntar: elige al enemigo que haya delante, segun hacia donde camina o mira el marine,
// y no lo suelta mientras se mantenga el disparo, aunque el marine se mueva hacia otro lado.
const AUTO_CONE = 1.05;

let autoTgt = null;

/** Apunta solo mientras se dispara sin dirección y mantiene el blanco elegido. */
function autoAim(dt) {
  const mx = (K('d') ? 1 : 0) - (K('a') ? 1 : 0) + (pad ? pad.mx : 0);
  const my = (K('s') ? 1 : 0) - (K('w') ? 1 : 0) + (pad ? pad.my : 0);
  const dir = Math.hypot(mx, my) > 0.3 ? Math.atan2(my, mx) : G.kaim;
  if (!autoTgt || autoTgt.crate || !canHit(autoTgt)) {
    autoTgt =
      keyTarget(dir, AUTO_CONE) ||
      (autoTgt && autoTgt.crate && crateOpen(autoTgt.tx, autoTgt.ty) ? autoTgt : crateTarget(dir, AUTO_CONE));
  }
  keyAim(dir, dt, autoTgt);
}

// Al pulsar o cambiar de direccion la mira salta al momento, para que el primer disparo ya salga bien; luego sigue al blanco con suavidad.
// El disparo espera ARROW_WAIT por si llega la segunda flecha de una diagonal.
const ARROW_WAIT = 0.035;

let aimSnap = false;

let aimKey = '';

let arrowT = 0;

/**
 * Lee flechas, mando y táctil y orienta la mira.
 * @returns true si hay que disparar.
 */
export function aimInput(dt) {
  const ax = (K('arrowright') ? 1 : 0) - (K('arrowleft') ? 1 : 0);
  const ay = (K('arrowdown') ? 1 : 0) - (K('arrowup') ? 1 : 0);
  let fire = false;
  const padAim = pad && pad.aimMag > 0.35;
  const auto = !ax && !ay && !TCH.fire && !padAim && (keys['j'] || keys['enter'] || (pad && pad.fire));
  const ak = ax || ay ? ax + ',' + ay : auto ? 'auto' : '';
  aimSnap = ak !== aimKey;
  aimKey = ak;
  arrowT = ax || ay ? arrowT + dt : 0;
  if (ax || ay || auto) {
    if (aimMode === 'mouse') {
      G.kaim = P.aim;
    }
    aimMode = pad && pad.fire ? 'pad' : 'keys';
    P.aimHold = 0.3;
    fire = auto || arrowT >= ARROW_WAIT;
  }
  if (ax || ay) {
    keyAim(Math.atan2(ay, ax), dt);
  } else if (auto) {
    autoAim(dt);
  } else {
    aimTgt = null;
  }
  if (!auto) {
    autoTgt = null;
  }
  if (TCH.fire) {
    aimMode = 'touch';
    G.kaim = TCH.aim;
    fire = true;
  }
  if (padAim) {
    aimMode = 'pad';
    G.kaim = Math.atan2(pad.ay, pad.ax);
    if (pad.fire) {
      fire = true;
    }
  }
  return fire;
}

/** Lee el primer mando conectado y traduce sus botones a pulsaciones de teclado. */
export function pollPad() {
  const gps = navigator.getGamepads ? navigator.getGamepads() : [];
  let g = null;
  for (const p of gps) {
    if (p && p.connected) {
      g = p;
      break;
    }
  }
  if (!g) {
    pad = null;
    for (const k in padKeys) {
      padKeys[k] = false;
    }
    return;
  }
  const dz = (v) => (Math.abs(v || 0) < 0.2 ? 0 : v);
  const b = (i) => !!(g.buttons[i] && (g.buttons[i].pressed || g.buttons[i].value > 0.5));
  pad = { mx: dz(g.axes[0]), my: dz(g.axes[1]), ax: dz(g.axes[2]), ay: dz(g.axes[3]) };
  if (b(14)) {
    pad.mx = -1;
  }
  if (b(15)) {
    pad.mx = 1;
  }
  if (b(12)) {
    pad.my = -1;
  }
  if (b(13)) {
    pad.my = 1;
  }
  pad.aimMag = Math.hypot(pad.ax, pad.ay);
  pad.fire = b(7) || b(5);
  const map = {
    pada: b(0),
    q: b(1) || b(4),
    r: b(2),
    g: b(6) || b(3),
    p: b(9),
    enter: b(9),
    padl: b(14),
    padr: b(15),
    padu: b(12),
    padd: b(13),
  };
  for (const k in map) {
    if (map[k] && !padKeys[k]) {
      pressed[k] = true;
    }
    padKeys[k] = map[k];
  }
}
