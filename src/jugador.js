import { TH } from './ambientes.js';
import { AIM_TURN, aimInput, aimMode, aimTgt, angDiff, pad, padKeys, setAimMode } from './apuntado.js';
import { cycleWeapon, fire, setWeapon, startReload, throwNade } from './armas.js';
import { SFX, setFlame } from './audio.js';
import { hurt } from './combate.js';
import { TCH, TOUCH, keys, mouse, pressed } from './entrada.js';
import { G, P, bullets, flames, ghosts, parts, setP } from './estado.js';
import { pk } from './habilidades.js';
import { moveBox, tget } from './mundo.js';
import { WPN } from './sprites.js';
import { T } from './tiles.js';
import { clamp, rand } from './util.js';
import { H, TS, W } from './vista.js';

/** Crea el jugador con los valores de inicio de partida. */
export function newPlayer() {
  setP({
    x: 0,
    y: 0,
    w: 10,
    h: 10,
    vx: 0,
    vy: 0,
    hp: 100,
    max: 100,
    weapon: 0,
    mag: 40,
    reload: 0,
    cd: 0,
    fuel: 100,
    nades: 4,
    lvl: 1,
    inv: 0,
    aim: 0,
    anim: 0,
    ncd: 0,
    alive: true,
    acidT: 0,
    mflash: 0,
    flameAcc: 0,
    deathT: 0,
    flaming: false,
    dashCd: 0,
    dashT: 0,
    dashX: 0,
    dashY: 0,
    has: [1, 1, 0],
    ammo: [0, 0, 0],
    magMax: 40,
    spdMul: 1,
    armor: 0,
    up: {},
    pk: {},
    blood: 0,
    shT: 0,
  });
}

/** Centra al jugador en (cx, cy), parado. */
export function placePlayer(cx, cy) {
  P.x = cx - P.w / 2;
  P.y = cy - P.h / 2;
  P.vx = P.vy = 0;
}

/** Indica si una tecla, o el botón de mando equivalente, está pulsada. */
export const K = (k) => !!(keys[k] || padKeys[k]);

/** Actualiza al jugador: apuntado, movimiento, esquiva, suelo peligroso, armas y granadas. */
export function updatePlayer(dt) {
  const L = K('a');
  const Rt = K('d');
  const U = K('w');
  const D = K('s');
  const kfire = aimInput(dt);
  P.shT -= dt;
  G.hitT -= dt;
  if (G.comboT > 0) {
    G.comboT -= dt;
    if (G.comboT <= 0) {
      G.combo = 0;
    }
  }
  P.inv -= dt;
  P.cd -= dt;
  P.ncd -= dt;
  P.mflash -= dt;
  const ox = P.x + P.w / 2;
  const oy = P.y + P.h / 2;
  if (aimMode !== 'mouse') {
    const ad = aimTgt ? Math.hypot(aimTgt.x + aimTgt.w / 2 - ox, aimTgt.y + aimTgt.h / 2 - oy) : 70;
    mouse.x = clamp(ox - G.camx + Math.cos(G.kaim) * ad, 0, W - 1);
    mouse.y = clamp(oy - G.camy + Math.sin(G.kaim) * ad, 0, H - 1);
    P.aim = G.kaim;
  } else {
    P.aim = Math.atan2(mouse.y + G.camy - oy, mouse.x + G.camx - ox);
  }
  let mx = (Rt ? 1 : 0) - (L ? 1 : 0);
  let my = (D ? 1 : 0) - (U ? 1 : 0);
  if (pad) {
    mx += pad.mx;
    my += pad.my;
  }
  if (TOUCH) {
    mx += TCH.mx;
    my += TCH.my;
  }
  const m = Math.max(1, Math.hypot(mx, my));
  // sin apuntar (teclado, mando o tactil) el cuerpo gira hacia donde camina; tras disparar mantiene la mira un instante
  if (TOUCH && aimMode === 'mouse' && (TCH.mx || TCH.my)) {
    setAimMode('touch');
    G.kaim = P.aim;
  }
  if (kfire || (pad && pad.aimMag > 0.35)) {
    P.aimHold = 0.3;
  } else {
    P.aimHold = (P.aimHold || 0) - dt;
  }
  if (aimMode !== 'mouse' && P.aimHold <= 0 && Math.hypot(mx, my) > 0.2) {
    const t = AIM_TURN * dt;
    G.kaim += clamp(angDiff(Math.atan2(my, mx), G.kaim), -t, t);
  }
  P.dashCd -= dt;
  if ((pressed['shift'] || pressed['pada']) && P.dashCd <= 0) {
    let ddx = mx;
    let ddy = my;
    if (!ddx && !ddy) {
      ddx = Math.cos(P.aim);
      ddy = Math.sin(P.aim);
    }
    const dl = Math.hypot(ddx, ddy) || 1;
    P.dashX = ddx / dl;
    P.dashY = ddy / dl;
    P.dashT = 0.17;
    P.dashCd = 0.85 * (1 - 0.25 * pk('reflejos'));
    P.inv = Math.max(P.inv, 0.24);
    SFX.dash();
  }
  const onAcid = P.dashT <= 0 && tget(Math.floor(ox / TS), Math.floor(oy / TS)) === T.ACID;
  let spd = 95 * P.spdMul;
  if (onAcid) {
    spd *= 0.6;
  }
  if (P.flaming) {
    spd *= 0.85;
  }
  if (P.dashT > 0) {
    P.dashT -= dt;
    P.vx = P.dashX * 300;
    P.vy = P.dashY * 300;
    ghosts.push({ x: ox, y: oy, a: P.aim, life: 0.25 });
    if (pk('fuego')) {
      flames.push({ x: ox, y: oy, vx: rand(-12, 12), vy: rand(-12, 12), life: 1.1, max: 1.1 });
    }
  } else {
    const k = Math.min(1, dt * 14);
    P.vx += ((mx / m) * spd - P.vx) * k;
    P.vy += ((my / m) * spd - P.vy) * k;
  }
  moveBox(P, P.vx * dt, P.vy * dt);
  if (mx || my) {
    P.anim += dt * 10;
  }
  if (onAcid) {
    P.acidT -= dt;
    if (Math.random() < dt * 10) {
      parts.push({
        x: ox + rand(-5, 5),
        y: oy + rand(-5, 5),
        vx: 0,
        vy: -10,
        life: 0.4,
        max: 0.4,
        c: TH.haz[3],
        sz: 1,
        glow: true,
      });
    }
    G.hazWarn = 0.35;
    if (P.acidT <= 0) {
      hurt(TH.hazD, null, null, true);
      P.inv = 0;
      P.acidT = 0.35;
    }
  }
  for (let i = 0; i < WPN.length; i++) {
    if (pressed['' + (i + 1)]) {
      setWeapon(i);
    }
  }
  if (pressed['q']) {
    cycleWeapon(1);
  }
  if (pressed['r'] && P.weapon === 0 && P.mag < P.magMax) {
    startReload();
  }
  if (P.reload > 0) {
    P.reload -= dt;
    if (P.reload <= 0) {
      P.mag = P.magMax;
    }
  }
  P.flaming = false;
  if (mouse.down || kfire) {
    const n0 = bullets.length;
    fire(dt);
    for (let i = n0; i < bullets.length; i++) {
      const b = bullets[i];
      b.own = true;
      b.bounces = pk('rebote');
      b.pierce = pk('perfora');
      b.hit = [];
    }
  }
  if (!P.flaming) {
    P.fuel = Math.min(100, P.fuel + 2 * dt);
  }
  setFlame(P.flaming);
  if (pressed['rmb'] || pressed[' '] || pressed['g'] || pressed['e']) {
    throwNade();
  }
}
