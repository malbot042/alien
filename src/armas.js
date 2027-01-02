import { aimMode, aimTgt, angDiff } from './apuntado.js';
import { SFX } from './audio.js';
import { STATIC } from './enemigos.js';
import { mouse, pressed } from './entrada.js';
import { G, P, bullets, enemies, flames, nades, parts } from './estado.js';
import { pk } from './habilidades.js';
import { los } from './mundo.js';
import { GUN_SIDE, WPN } from './sprites.js';
import { clamp, rand } from './util.js';

/** Empuja la cámara hacia atrás por el retroceso del arma. */
function kick(a) {
  G.kx = (G.kx || 0) - Math.cos(P.aim) * a;
  G.ky = (G.ky || 0) - Math.sin(P.aim) * a;
}

/** Cambia al arma `i` si el jugador la tiene. */
export function setWeapon(i) {
  if (P.has[i] && P.weapon !== i) {
    P.weapon = i;
    SFX.sw();
  }
}

/** Pasa al arma siguiente (d = 1) o a la anterior (d = -1). */
export function cycleWeapon(d) {
  const n = WPN.length;
  for (let k = 1; k < n; k++) {
    const i = (P.weapon + d * k + n) % n;
    if (P.has[i]) {
      setWeapon(i);
      return;
    }
  }
}

/** Empieza a recargar la ametralladora. */
export function startReload() {
  if (P.reload > 0) {
    return;
  }
  P.reload = 1.1 * (1 - 0.3 * pk('manos'));
  SFX.reload();
}

/** Punto a 'f' pixeles por delante, sobre la linea del arma (hombro derecho) */
export const gunPoint = (f) => {
  const c = Math.cos(P.aim);
  const s = Math.sin(P.aim);
  return [P.x + P.w / 2 + c * f - s * GUN_SIDE, P.y + P.h / 2 + s * f + c * GUN_SIDE];
};

/**
 * Dispara el arma actual si puede. Ametralladora (0) y escopeta (2) crean balas; el lanzallamas (1),
 * llamas mientras se mantenga.
 */
export function fire(dt) {
  const ox = P.x + P.w / 2;
  const oy = P.y + P.h / 2;
  const [mx, my] = gunPoint(9);
  const td = Math.max(50, Math.hypot(mouse.x + G.camx - ox, mouse.y + G.camy - oy));
  // la bala sale del arma pero va al punto de mira
  const aim = Math.atan2(oy + Math.sin(P.aim) * td - my, ox + Math.cos(P.aim) * td - mx);
  const ca = Math.cos(aim);
  const sa = Math.sin(aim);
  if (P.weapon === 0) {
    if (P.reload > 0) {
      return;
    }
    if (P.mag <= 0) {
      startReload();
      return;
    }
    if (P.cd > 0) {
      return;
    }
    const lvl = P.lvl;
    P.cd = lvl >= 3 ? 0.075 : 0.095;
    const offs = lvl === 1 ? [0] : lvl === 2 ? [-0.05, 0.05] : [-0.12, 0, 0.12];
    for (const o of offs) {
      const a = aim + o + rand(-0.04, 0.04);
      bullets.push({
        x: mx,
        y: my,
        vx: Math.cos(a) * 430,
        vy: Math.sin(a) * 430,
        life: 0.7,
        dmg: 11 + (lvl - 1) * 2,
      });
    }
    P.mag--;
    P.mflash = 0.05;
    G.shake = Math.max(G.shake, 1.5);
    SFX.shot();
    kick(1.6);
    const cs = Math.cos(P.aim) >= 0 ? 1 : -1;
    parts.push({
      x: ox,
      y: oy,
      vx: -sa * rand(30, 60) * cs,
      vy: ca * rand(30, 60) * cs,
      life: 0.6,
      max: 1.2,
      c: '#d4a017',
      sz: 1,
      drag: 6,
      col: true,
      stamp: '#8a6a10',
    });
    P.vx -= ca * 10;
    P.vy -= sa * 10;
  } else if (P.weapon === 2) {
    if (P.cd > 0) {
      return;
    }
    if (P.ammo[2] <= 0) {
      SFX.empty();
      P.cd = 0.3;
      setWeapon(0);
      return;
    }
    P.ammo[2]--;
    P.mflash = 0.06;
    P.cd = 0.7;
    for (let i = 0; i < 8; i++) {
      const a = aim + rand(-0.28, 0.28);
      const sp = rand(330, 420);
      bullets.push({
        x: mx,
        y: my,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: rand(0.26, 0.36),
        dmg: 22,
        kind: 'pellet',
        kb: 0.25,
      });
    }
    G.shake = Math.max(G.shake, 4);
    P.vx -= ca * 70;
    P.vy -= sa * 70;
    SFX.shotgun();
    kick(5);
    for (let i = 0; i < 2; i++) {
      parts.push({
        x: ox,
        y: oy,
        vx: -sa * rand(30, 60),
        vy: ca * rand(30, 60),
        life: 0.6,
        max: 1.2,
        c: '#c03020',
        sz: 2,
        drag: 6,
        col: true,
        stamp: '#7a2018',
      });
    }
  } else {
    if (P.fuel <= 0) {
      if (pressed['lmb']) {
        SFX.empty();
      }
      return;
    }
    P.flaming = true;
    P.fuel = Math.max(0, P.fuel - 16 * dt);
    P.flameAcc += dt * 70;
    while (P.flameAcc >= 1) {
      P.flameAcc--;
      const sp = rand(270, 360);
      const a = aim + rand(-0.11, 0.11);
      const l = rand(0.5, 0.7);
      flames.push({
        x: mx,
        y: my,
        vx: Math.cos(a) * sp + P.vx * 0.5,
        vy: Math.sin(a) * sp + P.vy * 0.5,
        life: l,
        max: l,
      });
    }
  }
}

// Sin raton, la granada elige blanco: donde mas enemigos visibles pille, mejor cerca y delante, y nunca encima del marine.
const NADE_R = 170;

/**
 * Elige a qué enemigo lanzar la granada cuando no se apunta con ratón.
 * @returns Enemigo elegido, o null.
 */
function nadeTarget(ox, oy) {
  let best = null;
  let bs = -1e9;
  for (const e of enemies) {
    if (e.dead || e.under) {
      continue;
    }
    const ex = e.x + e.w / 2;
    const ey = e.y + e.h / 2;
    const d = Math.hypot(ex - ox, ey - oy);
    if (d < 40 || d > NADE_R + 15 || !los(ox, oy, ex, ey)) {
      continue;
    }
    let n = 0;
    for (const q of enemies) {
      if (!q.dead && !q.under && Math.hypot(q.x + q.w / 2 - ex, q.y + q.h / 2 - ey) < 40) {
        n++;
      }
    }
    const sc =
      n * 40 -
      d * 0.3 -
      Math.abs(angDiff(Math.atan2(ey - oy, ex - ox), P.aim)) * 25 +
      (e === aimTgt ? 60 : 0) +
      (e.type === 'nest' || e.type === 'boss' ? 30 : 0);
    if (sc > bs) {
      bs = sc;
      best = e;
    }
  }
  return best;
}

/** Lanza una granada en arco hacia el puntero o, sin ratón, hacia nadeTarget(). */
export function throwNade() {
  if (P.nades <= 0 || P.ncd > 0) {
    return;
  }
  P.nades--;
  P.ncd = 0.45;
  SFX.nade();
  const ox = P.x + P.w / 2;
  const oy = P.y + P.h / 2;
  const time = (d) => clamp(d / 190, 0.3, 0.9);
  let tx = mouse.x + G.camx;
  let ty = mouse.y + G.camy;
  if (aimMode !== 'mouse') {
    const e = nadeTarget(ox, oy);
    if (e) {
      const t = STATIC[e.type] ? 0 : time(Math.hypot(e.x + e.w / 2 - ox, e.y + e.h / 2 - oy));
      tx = e.x + e.w / 2 + e.vx * t;
      ty = e.y + e.h / 2 + e.vy * t;
    } else {
      tx = ox + Math.cos(P.aim) * 110;
      ty = oy + Math.sin(P.aim) * 110;
    }
  }
  const a = Math.atan2(ty - oy, tx - ox);
  const dist = Math.min(Math.hypot(tx - ox, ty - oy), NADE_R);
  const Tf = time(dist);
  const v = dist / Tf;
  const ca = Math.cos(a);
  const sa = Math.sin(a);
  nades.push({
    x: ox,
    y: oy,
    vx: ca * v,
    vy: sa * v,
    z: 0.1,
    vz: 0.5 * 420 * Tf,
    fuse: Tf + 0.12,
    rot: 0,
    tx: ox + ca * dist,
    ty: oy + sa * dist,
  });
}
