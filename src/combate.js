import { touch } from './lapiz.js';
import { SFX, setFlame } from './audio.js';
import { darkOf, decalScorch, decalSplat, popup, sparks } from './efectos.js';
import { EDEF, spawnEnemy } from './enemigos.js';
import { DF, G, P, corpses, enemies, flashes, parts, pickups, world } from './estado.js';
import { comboBreak, comboKill, comboMul, pk } from './habilidades.js';
import { solidAt, tget } from './mundo.js';
import { OBJ, objDone } from './objetivos.js';
import { dropPickup } from './objetos.js';
import { NEST, TOP_BRUTE, TOP_BURROW, TOP_CARRIER, TOP_CRAWL, TOP_SPIT } from './sprites.js';
import { T } from './tiles.js';
import { clamp, pick, rand, rint } from './util.js';
import { TS } from './vista.js';

/**
 * Quita vida a un enemigo y lo despierta.
 * @param a Daño.
 * @param kx Empuje en X.
 * @param ky Empuje en Y.
 * @param silent true para daño continuo, sin destello ni sonido.
 */
export function damageEnemy(e, a, kx, ky, silent) {
  if (e.dead) {
    return;
  }
  e.hp -= a;
  if (!silent) {
    e.flash = 0.07;
    SFX.hit();
  }
  e.sleep = false;
  if (kx || ky) {
    e.vx += kx;
    e.vy += ky;
  }
  if (e.hp <= 0) {
    killEnemy(e);
  }
}

/**
 * Mata a un enemigo: puntos, créditos, efectos, cadáver, objetos y lo propio de cada tipo (el
 * bombardero explota, el portador suelta crías y el jefe abre la salida).
 * @param noScore true si no lo ha matado el jugador.
 */
export function killEnemy(e, noScore) {
  if (e.dead) {
    return;
  }
  e.dead = true;
  const d = EDEF[e.type];
  const cx = e.x + e.w / 2;
  const cy = e.y + e.h / 2;
  if (!noScore) {
    if (P.alive) {
      comboKill();
    }
    const cm = comboMul();
    const pts = Math.round(d.score * (1 + 0.5 * (G.sector - 1)) * DF.score * cm);
    G.score += pts;
    G.cred += Math.max(1, Math.round(((d.score * (1 + 0.25 * (G.sector - 1))) / 20) * (1 + (cm - 1) / 2)));
    if (P.alive && pk('sangre') && ++P.blood >= 8) {
      P.blood = 0;
      if (P.hp < P.max) {
        P.hp = Math.min(P.max, P.hp + 5 * pk('sangre'));
        popup(P.x + 5, P.y - 10, '+' + 5 * pk('sangre'), '#ff6a6a');
      }
    }
    popup(cx, cy - 8, '+' + pts, '#ffd23a');
    G.kills++;
  }
  SFX.die();
  const big =
    e.type === 'boss' ||
    e.type === 'brute' ||
    e.type === 'nest' ||
    e.type === 'carrier' ||
    e.type === 'turret';
  for (let i = 0; i < (big ? 40 : 20); i++) {
    const a = rand(0, 6.283);
    const s = rand(20, 140);
    parts.push({
      x: cx,
      y: cy,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      life: rand(0.3, 0.8),
      max: 0.8,
      c: pick(['#7dff3a', '#b6ff5a', '#3fae1a', '#e0ff8a']),
      sz: rint(1, 2),
      drag: 2.5,
    });
  }
  for (let i = 0; i < (big ? 10 : 5); i++) {
    const a = rand(0, 6.283);
    const s = rand(40, 120);
    parts.push({
      x: cx,
      y: cy,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      life: rand(0.8, 1.6),
      max: 1.6,
      c: pick(e.type === 'brute' ? ['#d0303a', '#7a1020'] : ['#8c3fb8', '#4a1f63']),
      sz: rint(2, 3),
      drag: 4,
      col: true,
      fade: true,
    });
  }
  decalSplat(cx, cy, 'rgba(90,220,40,0.55)', big ? 50 : 22, big ? 16 : 10);
  decalSplat(cx, cy, 'rgba(40,110,20,0.6)', big ? 20 : 8, big ? 12 : 7);
  flashes.push({ x: cx, y: cy, r: 44, life: 0.15, max: 0.15, c: 'g' });
  if (e.type === 'nest' && G.obj.type === 'nests') {
    G.obj.got++;
    if (G.obj.got >= G.obj.need) {
      G.slow = Math.max(G.slow || 0, 0.6);
    }
  }
  {
    const set = {
      crawler: TOP_CRAWL,
      spitter: TOP_SPIT,
      brute: TOP_BRUTE,
      nest: [NEST],
      carrier: TOP_CARRIER,
      burrower: TOP_BURROW,
    }[e.type];
    if (set) {
      corpses.push({
        img: darkOf(set[0]),
        x: cx,
        y: cy,
        a: e.type === 'nest' ? 0 : e.ang,
        life: 9,
        max: 9,
      });
      if (corpses.length > 70) {
        corpses.shift();
      }
    }
  }
  if (e.type === 'brute' || e.type === 'carrier') {
    G.slow = Math.max(G.slow || 0, 0.1);
  }
  if (e.type === 'carrier') {
    for (let i = 0; i < 4; i++) {
      const a = i * 1.57 + rand(-0.3, 0.3);
      const sx = cx + Math.cos(a) * 8;
      const sy = cy + Math.sin(a) * 8;
      if (!solidAt(sx, sy)) {
        const c = spawnEnemy('crawler', sx, sy, false);
        c.vx = Math.cos(a) * 120;
        c.vy = Math.sin(a) * 120;
        c.flash = 0.2;
      }
    }
    SFX.screech();
  }
  if (e.type === 'bomber') {
    explode(cx, cy, 32, 40, 12);
  }
  if (e.type === 'boss') {
    G.bossDone = true;
    G.shake = 18;
    G.slow = 1.4;
    for (let i = 0; i < 6; i++) {
      setTimeout(() => {
        if (G.state === 'play') {
          explode(cx + rand(-20, 20), cy + rand(-20, 20), 30, 0, 0);
        }
      }, i * 140);
    }
    G.msg = 'JEFE ABATIDO';
    G.sub = e.B.n;
    G.sub2 = objDone() ? 'LA EXTRACCION ESTA ABIERTA' : 'AUN FALTA: ' + OBJ[G.obj.type];
    G.msgT = 2.6;
    dropPickup(cx - 12, cy, undefined, 1);
    dropPickup(cx + 12, cy, undefined, 0, 1);
    pickups.push({ type: 'med', x: cx, y: cy + 12, t: 0 });
  }
  const ch = e.type === 'boss' ? 0 : e.type === 'nest' ? 1 : (e.type === 'brute' ? 0.5 : 0.1) * DF.drop;
  if (Math.random() < ch) {
    dropPickup(
      cx,
      cy,
      14,
      e.type === 'nest' ? 0.4 : 0.06,
      e.type === 'brute' ? 0.4 : e.type === 'nest' ? 0.2 : 0.04,
    );
  }
}

/**
 * Daña una caja; al romperse deja paso y puede soltar un objeto.
 * @param a Daño.
 */
export function damageCrate(tx, ty, a) {
  const k = ty * world.w + tx;
  let hp = world.crateHp.get(k);
  if (hp === undefined) {
    hp = 30;
  }
  hp -= a;
  if (hp <= 0) {
    world.t[k] = T.EMPTY;
    world.crateHp.delete(k);
    if (world.mctx) {
      world.mctx.clearRect(tx, ty, 1, 1);
      world.mctx.fillStyle = 'rgba(20,26,24,0.6)';
      world.mctx.fillRect(tx, ty, 1, 1);
      touch(world.mini);
    }
    const cx = tx * TS + 8;
    const cy = ty * TS + 8;
    SFX.crate();
    for (let i = 0; i < 14; i++) {
      const an = rand(0, 6.283);
      const s = rand(30, 120);
      parts.push({
        x: cx,
        y: cy,
        vx: Math.cos(an) * s,
        vy: Math.sin(an) * s,
        life: rand(0.5, 1.1),
        max: 1.1,
        c: pick(['#6a4422', '#7d522a', '#3a2410']),
        sz: rint(1, 3),
        drag: 4,
        col: true,
        fade: true,
      });
    }
    if (Math.random() < 0.7) {
      dropPickup(cx, cy, undefined, 0.1, 0.3);
    }
  } else {
    world.crateHp.set(k, hp);
  }
}

/** Multiplicador del radio de las granadas según la habilidad CARGA EXTRA. */
export const blast = () => 1 + 0.25 * pk('carga');

/**
 * Explosión: daña enemigos, jugador y cajas.
 * @param r Radio.
 * @param dmg Daño máximo a enemigos; baja con la distancia.
 * @param pdmg Daño al jugador; 0 si no le afecta.
 */
export function explode(x, y, r = 48, dmg = 95, pdmg = 14) {
  SFX.boom();
  G.shake = Math.max(G.shake, 9);
  flashes.push({ x, y, r: 140, life: 0.4, max: 0.4, c: 'o' });
  for (let i = 0; i < 40; i++) {
    const a = rand(0, 6.283);
    const s = rand(30, 180);
    parts.push({
      x,
      y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      life: rand(0.25, 0.6),
      max: 0.6,
      c: pick(['#fff3b0', '#ffc040', '#ff7a20', '#ff4a10']),
      sz: rint(2, 4),
      drag: 3,
      glow: true,
    });
  }
  for (let i = 0; i < 18; i++) {
    const a = rand(0, 6.283);
    const s = rand(10, 60);
    parts.push({
      x: x + rand(-8, 8),
      y: y + rand(-8, 8),
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      life: rand(0.6, 1.3),
      max: 1.3,
      c: pick(['#2a2a2a', '#3a3a3a', '#222']),
      sz: rint(3, 5),
      drag: 2,
      fade: true,
    });
  }
  for (let i = 0; i < 10; i++) {
    const a = rand(0, 6.283);
    const s = rand(60, 160);
    parts.push({
      x,
      y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      life: rand(0.6, 1.2),
      max: 1.2,
      c: '#555',
      sz: 2,
      drag: 3,
      col: true,
    });
  }
  for (const e of enemies) {
    if (e.dead || e.under) {
      continue;
    }
    const ex = e.x + e.w / 2;
    const ey = e.y + e.h / 2;
    const dd = Math.hypot(ex - x, ey - y);
    if (dd < r + e.w / 2) {
      const f = 1 - clamp(dd / (r + e.w / 2), 0, 1) * 0.6;
      const kb = e.type === 'boss' ? 0.05 : e.type === 'brute' ? 0.3 : 1;
      damageEnemy(e, dmg * f, ((ex - x) / (dd || 1)) * 180 * kb, ((ey - y) / (dd || 1)) * 180 * kb);
      e.burn = Math.max(e.burn, 1);
    }
  }
  if (P.alive && Math.hypot(P.x + P.w / 2 - x, P.y + P.h / 2 - y) < Math.min(r, 48) * 0.7 && pdmg > 0) {
    hurt(pdmg, x, y);
  }
  const t0x = Math.floor((x - r) / TS);
  const t1x = Math.floor((x + r) / TS);
  const t0y = Math.floor((y - r) / TS);
  const t1y = Math.floor((y + r) / TS);
  for (let ty = t0y; ty <= t1y; ty++) {
    for (let tx = t0x; tx <= t1x; tx++) {
      if (tget(tx, ty) === T.CRATE && Math.hypot(tx * TS + 8 - x, ty * TS + 8 - y) < r + 8) {
        damageCrate(tx, ty, 999);
      }
    }
  }
  decalScorch(x, y, r * 0.7);
}

/**
 * Aplica daño al jugador, salvo que sea invulnerable o lo pare el escudo.
 * @param d Daño antes de dificultad y armadura.
 * @param sx X del origen del golpe, o null.
 * @param sy Y del origen del golpe, o null.
 * @param force true para ignorar la invulnerabilidad y el escudo (suelo peligroso).
 */
export function hurt(d, sx, sy, force) {
  if (!P.alive || (P.inv > 0 && !force)) {
    return;
  }
  if (pk('escudo') && P.shT <= 0 && !force) {
    P.shT = 14 - 4 * (pk('escudo') - 1);
    P.inv = 0.6;
    popup(P.x + 5, P.y - 12, 'ESCUDO', '#5aa0ff');
    sparks(P.x + 5, P.y + 5, 16, '#5aa0ff');
    flashes.push({ x: P.x + 5, y: P.y + 5, r: 60, life: 0.25, max: 0.25, c: 'b' });
    SFX.bounce();
    return;
  }
  comboBreak();
  if (sx != null) {
    G.hitA = Math.atan2(sy - P.y - P.h / 2, sx - P.x - P.w / 2);
    G.hitT = 0.9;
  }
  P.hp -= d * DF.dmg * (1 - P.armor);
  P.inv = 0.6;
  G.hurtFlash = 0.25;
  G.shake = Math.max(G.shake, 5);
  SFX.hurt();
  const cx = P.x + P.w / 2;
  const cy = P.y + P.h / 2;
  if (sx != null) {
    const a = Math.atan2(cy - sy, cx - sx);
    P.vx += Math.cos(a) * 150;
    P.vy += Math.sin(a) * 150;
  }
  for (let i = 0; i < 8; i++) {
    const a = rand(0, 6.283);
    const s = rand(20, 90);
    parts.push({
      x: cx,
      y: cy,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      life: 0.4,
      max: 0.4,
      c: '#c01818',
      sz: rint(1, 2),
      drag: 3,
    });
  }
  if (P.hp <= 0) {
    killPlayer();
  }
}

/** Muerte del jugador. La pantalla siguiente llega luego, desde updateGame(). */
function killPlayer() {
  G.slow = 1.1;
  P.hp = 0;
  P.alive = false;
  P.deathT = 0;
  setFlame(false);
  SFX.boom();
  G.shake = 12;
  const cx = P.x + P.w / 2;
  const cy = P.y + P.h / 2;
  for (let i = 0; i < 40; i++) {
    const a = rand(0, 6.283);
    const s = rand(30, 170);
    parts.push({
      x: cx,
      y: cy,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      life: rand(0.6, 1.4),
      max: 1.4,
      c: pick(['#c01818', '#5b8a3c', '#3a5c28', '#9aa77a', '#801010']),
      sz: rint(1, 3),
      drag: 3,
      col: true,
      fade: true,
    });
  }
  decalSplat(cx, cy, 'rgba(150,10,10,0.7)', 40, 14);
  flashes.push({ x: cx, y: cy, r: 90, life: 0.4, max: 0.4, c: 'r' });
}
