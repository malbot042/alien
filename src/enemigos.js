import { TH } from './ambientes.js';
import { SFX, nz, tn } from './audio.js';
import { damageEnemy, hurt, killEnemy } from './combate.js';
import { DF, G, P, enemies, eproj, parts, setEnemies } from './estado.js';
import { bossAI } from './jefes.js';
import { los, moveBox, solidAt, solidT, tget } from './mundo.js';
import { pathDir } from './rutas.js';
import { T } from './tiles.js';
import { pick, rand, rint } from './util.js';
import { TS, zf } from './vista.js';

/**
 * @typedef {object} Enemy
 * @property {string} type clave de EDEF
 * @property {number} x esquina superior izquierda (igual que y); w y h son el tamaño
 * @property {number} hp vida actual; max es la inicial
 * @property {boolean} sleep quieto hasta que el jugador se acerca
 * @property {boolean} under bajo tierra: ni recibe ni hace daño
 * @property {number} cd segundos hasta su próxima acción; atk, hasta el próximo golpe
 * @property {number} burn segundos que le quedan ardiendo
 * @property {number} tele segundos de aviso antes de embestir; chg, de embestida
 * @property {number} seed valor al azar para que no se muevan todos igual
 */

// Enemigos: vida, velocidad, daño por contacto, puntos y tamaño.
export const EDEF = {
  crawler: { hp: 22, spd: 74, dmg: 8, score: 100, w: 10, h: 10 },
  spitter: { hp: 40, spd: 34, dmg: 12, score: 200, w: 12, h: 12 },
  brute: { hp: 170, spd: 36, dmg: 22, score: 500, w: 16, h: 16 },
  nest: { hp: 140, spd: 0, dmg: 0, score: 400, w: 14, h: 14 },
  bomber: { hp: 14, spd: 112, dmg: 0, score: 150, w: 9, h: 9 },
  burrower: { hp: 60, spd: 62, dmg: 14, score: 300, w: 12, h: 12 },
  turret: { hp: 90, spd: 0, dmg: 0, score: 350, w: 14, h: 14 },
  carrier: { hp: 75, spd: 28, dmg: 10, score: 300, w: 15, h: 15 },
};

export const STATIC = { nest: 1, turret: 1 };

EDEF.boss = { hp: 1, spd: 0, dmg: 20, score: 5000, w: 28, h: 28 };

// Un jefe por ambiente, en el mismo orden que THEMES. 'pat' es la secuencia de ataques
// (ver bossAI), 'gl' el color de su luz y 'worm' indica que tiene cuerpo de gusano.
export const BOSSES = [
  {
    n: 'TANQUE INFECTADO',
    hp: 900,
    col: ['#5a0a18', '#d0303a', '#ffb0a0'],
    gl: 'r',
    pat: ['charge', 'spread', 'summon', 'charge', 'radial'],
    spd: 42,
  },
  {
    n: 'GUSANO DEVORADOR',
    hp: 850,
    col: ['#1e4a12', '#5ab04a', '#e0ff80'],
    gl: 'g',
    pat: ['burrow', 'spread', 'radial'],
    spd: 75,
    worm: 1,
  },
  {
    n: 'MECA PARASITADO',
    hp: 1000,
    col: ['#3a3a36', '#a08a1a', '#ffd23a'],
    gl: 'y',
    pat: ['spiral', 'summonB', 'spread', 'rain'],
    spd: 30,
  },
  {
    n: 'GUSANO DE LAVA',
    hp: 950,
    col: ['#4a0c00', '#e0501a', '#ffe060'],
    gl: 'o',
    pat: ['burrow', 'rain', 'radial'],
    spd: 80,
    worm: 1,
  },
  {
    n: 'GUARDIAN DEL CASCO',
    hp: 1100,
    col: ['#241c30', '#6a5a90', '#6dff4a'],
    gl: 'g',
    pat: ['radial', 'summonB', 'spiral', 'spread'],
    spd: 36,
  },
  {
    n: 'REINA ALIENIGENA',
    hp: 1300,
    col: ['#30082e', '#a03ac0', '#ff6ae0'],
    gl: 'p',
    pat: ['summon', 'charge', 'radial', 'rain', 'spread'],
    spd: 46,
  },
];

/**
 * Crea un enemigo centrado en (cx, cy) y lo añade a la lista.
 * @param type Clave de EDEF.
 * @param sleep true para que no actúe hasta que el jugador se acerque.
 * @returns El enemigo creado.
 */
export function spawnEnemy(type, cx, cy, sleep) {
  const d = EDEF[type];
  const w = d.w;
  const h = d.h;
  const e = {
    type,
    x: cx - w / 2,
    y: cy - h / 2,
    w,
    h,
    vx: 0,
    vy: 0,
    hp: d.hp * G.diff * DF.ehp,
    max: d.hp * G.diff * DF.ehp,
    t: Math.random() * 9,
    cd: rand(0.5, 2),
    atk: 0,
    flash: 0,
    burn: 0,
    sleep: !!sleep,
    ang: Math.PI / 2,
    chg: 0,
    cdx: 0,
    cdy: 0,
    seed: Math.random(),
    dead: false,
    under: type === 'burrower',
    side: Math.random() < 0.5 ? 1 : -1,
    cd2: 0,
  };
  enemies.push(e);
  return e;
}

/** Elige un tipo de enemigo; los más peligrosos aparecen a partir de los sectores 2 y 3. */
export function randType(R = Math.random) {
  const r = R();
  const s = G.sector;
  let c = 0;
  if (s >= 2 && r < (c += Math.min(0.16, 0.02 * s))) {
    return 'brute';
  }
  if (s >= 2 && r < (c += 0.08)) {
    return 'bomber';
  }
  if (s >= 3 && r < (c += 0.06)) {
    return 'carrier';
  }
  if (TH.gen === 'organic' && r < (c += 0.1)) {
    return 'burrower';
  }
  if (r < c + 0.26) {
    return 'spitter';
  }
  return 'crawler';
}

/**
 * Actualiza a los enemigos: despertar, quemaduras, comportamiento, golpe por contacto y separación
 * entre ellos.
 */
export function updateEnemies(dt) {
  const pcx = P.x + P.w / 2;
  const pcy = P.y + P.h / 2;
  for (const e of enemies) {
    if (e.dead) {
      continue;
    }
    e.t += dt;
    e.cd -= dt;
    e.atk -= dt;
    e.flash -= dt;
    const cx = e.x + e.w / 2;
    const cy = e.y + e.h / 2;
    const dx = pcx - cx;
    const dy = pcy - cy;
    const dist = Math.hypot(dx, dy) || 1;
    if (e.sleep) {
      if (P.alive && dist < (e.type === 'turret' ? 200 : 175) * zf()) {
        e.sleep = false;
        if (!STATIC[e.type] && Math.random() < 0.5) {
          SFX.screech();
        }
      } else {
        continue;
      }
    }
    if (e.burn > 0) {
      e.burn -= dt;
      damageEnemy(e, 12 * dt, 0, 0, true);
      if (Math.random() < dt * 25) {
        parts.push({
          x: cx + rand(-4, 4),
          y: cy + rand(-4, 4),
          vx: rand(-10, 10),
          vy: rand(-40, -10),
          life: 0.3,
          max: 0.3,
          c: pick(['#ffc040', '#ff6a1a']),
          sz: 2,
          glow: true,
        });
      }
      if (e.dead) {
        continue;
      }
    }
    eTop(e, dt, pcx, pcy, dx, dy, dist);
    if (e.dead) {
      continue;
    }
    if (
      P.alive &&
      !STATIC[e.type] &&
      !e.under &&
      e.type !== 'bomber' &&
      e.atk <= 0 &&
      (e.type !== 'boss' || Math.hypot(dx, dy) < 20) &&
      e.x < P.x + P.w - 1 &&
      e.x + e.w > P.x + 1 &&
      e.y < P.y + P.h - 1 &&
      e.y + e.h > P.y + 1
    ) {
      hurt(EDEF[e.type].dmg, cx, cy);
      e.atk = 0.75;
    }
  }
  {
    for (let i = 0; i < enemies.length; i++) {
      const a = enemies[i];
      if (a.dead || STATIC[a.type] || a.sleep || a.under || a.type === 'boss') {
        continue;
      }
      for (let j = i + 1; j < enemies.length; j++) {
        const b = enemies[j];
        if (b.dead || STATIC[b.type] || b.sleep || b.under || b.type === 'boss') {
          continue;
        }
        const dx = b.x + b.w / 2 - (a.x + a.w / 2);
        const dy = b.y + b.h / 2 - (a.y + a.h / 2);
        const mn = (a.w + b.w) * 0.45;
        const d2 = dx * dx + dy * dy;
        if (d2 < mn * mn && d2 > 0.01) {
          const d = Math.sqrt(d2);
          const p = (mn - d) * 0.5;
          const nx = dx / d;
          const ny = dy / d;
          moveBox(a, -nx * p, -ny * p);
          moveBox(b, nx * p, ny * p);
        }
      }
    }
  }
  setEnemies(enemies.filter((e) => !e.dead));
}

/** Hace que un nido saque una cría si el jugador está cerca y no se ha llegado al límite. */
function nestSpawn(e, dist) {
  if (!P.alive || dist > 250 || e.cd > 0 || enemies.length >= G.cap) {
    return;
  }
  e.cd = rand(3, 4.5) / G.diff;
  const cx = e.x + e.w / 2;
  const cy = e.y + e.h / 2;
  {
    const a = rand(0, 6.283);
    const sx = cx + Math.cos(a) * 10;
    const sy = cy + Math.sin(a) * 10;
    if (!solidAt(sx, sy)) {
      const c = spawnEnemy('crawler', sx, sy, false);
      c.flash = 0.15;
    }
  }
  for (let i = 0; i < 10; i++) {
    const a = rand(0, 6.283);
    const s = rand(20, 70);
    parts.push({
      x: cx,
      y: cy,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      life: 0.4,
      max: 0.4,
      c: pick(['#8c3fb8', '#c77dff']),
      sz: 1,
      drag: 3,
    });
  }
}

/**
 * Comportamiento de un enemigo según su tipo.
 * @param pcx Centro del jugador en X.
 * @param pcy Centro del jugador en Y.
 * @param dx Distancia en X al jugador.
 * @param dy Distancia en Y al jugador.
 * @param dist Distancia total.
 */
function eTop(e, dt, pcx, pcy, dx, dy, dist) {
  const d = EDEF[e.type];
  const spd = d.spd * G.spdMul;
  const cx = e.x + e.w / 2;
  const cy = e.y + e.h / 2;
  if (e.type === 'nest') {
    nestSpawn(e, dist);
    return;
  }
  if (e.type === 'boss') {
    bossAI(e, dt, pcx, pcy, dx, dy, dist);
    return;
  }
  if (e.type === 'turret') {
    const ta = Math.atan2(dy, dx);
    const da0 = Math.atan2(Math.sin(ta - e.ang), Math.cos(ta - e.ang));
    e.ang += da0 * Math.min(1, dt * 4);
    if (P.alive && dist < 210 && los(cx, cy, pcx, pcy)) {
      if (e.burst > 0) {
        e.bt -= dt;
        if (e.bt <= 0) {
          e.burst--;
          e.bt = 0.13;
          const a = e.ang + rand(-0.05, 0.05);
          eproj.push({
            x: cx + Math.cos(a) * 9,
            y: cy + Math.sin(a) * 9,
            vx: Math.cos(a) * 175,
            vy: Math.sin(a) * 175,
            life: 2,
            dmg: 9,
            c: 't',
          });
          SFX.tshot();
        }
      } else if (e.cd <= 0 && Math.abs(da0) < 0.3) {
        e.burst = 3;
        e.bt = 0;
        e.cd = rand(1.8, 2.6) / Math.sqrt(G.diff);
      }
    }
    return;
  }
  let tvx = 0;
  let tvy = 0;
  if (!P.alive) {
    tvx = Math.cos(e.t * 0.7 + e.seed * 9) * 20;
    tvy = Math.sin(e.t * 0.9 + e.seed * 5) * 20;
  } else if (e.type === 'crawler' || e.type === 'carrier') {
    let ux;
    let uy;
    if (e.type === 'crawler' && dist > 26 && dist < 150 && los(cx, cy, pcx, pcy)) {
      const off = e.side * Math.min(55, dist * 0.5);
      const tx = pcx - (dy / dist) * off - cx;
      const ty = pcy + (dx / dist) * off - cy;
      const tl = Math.hypot(tx, ty) || 1;
      ux = tx / tl;
      uy = ty / tl;
    } else {
      [ux, uy] = pathDir(e, dx, dy, dist);
    }
    const wob = Math.sin(e.t * 9 + e.seed * 20) * (e.type === 'crawler' ? 0.4 : 0.15);
    tvx = (ux - uy * wob) * spd;
    tvy = (uy + ux * wob) * spd;
  } else if (e.type === 'bomber') {
    const [ux, uy] = pathDir(e, dx, dy, dist);
    tvx = ux * spd;
    tvy = uy * spd;
    if (dist < 22) {
      killEnemy(e, true);
      return;
    }
    if (dist < 70 && ((e.t * 8) | 0) % 2 === 0 && !e.beep) {
      e.beep = 1;
      tn('square', 1400, 1400, 0.03, 0.04);
    }
    if (((e.t * 8) | 0) % 2) {
      e.beep = 0;
    }
  } else if (e.type === 'burrower') {
    if (e.under) {
      const [ux, uy] = pathDir(e, dx, dy, dist);
      tvx = ux * spd;
      tvy = uy * spd;
      if (Math.random() < dt * 20) {
        parts.push({
          x: cx + rand(-5, 5),
          y: cy + rand(-3, 3),
          vx: rand(-20, 20),
          vy: rand(-20, 20),
          life: 0.5,
          max: 0.5,
          c: pick(['#5a4a30', '#3a2e1c', '#7a6a4a']),
          sz: 2,
          drag: 3,
          fade: true,
        });
      }
      if (P.alive && dist < 38) {
        e.under = false;
        e.upT = 2.6;
        e.vx = (dx / dist) * 170;
        e.vy = (dy / dist) * 170;
        e.atk = 0;
        SFX.screech();
        nz(0.3, 500, 100, 'lowpass', 0.4);
        for (let i = 0; i < 16; i++) {
          const a = rand(0, 6.283);
          const s = rand(30, 110);
          parts.push({
            x: cx,
            y: cy,
            vx: Math.cos(a) * s,
            vy: Math.sin(a) * s,
            life: 0.7,
            max: 0.7,
            c: pick(['#5a4a30', '#7a6a4a']),
            sz: rint(2, 3),
            drag: 3,
            col: true,
            fade: true,
          });
        }
      }
    } else {
      e.upT -= dt;
      const [ux, uy] = pathDir(e, dx, dy, dist);
      tvx = ux * spd * 1.3;
      tvy = uy * spd * 1.3;
      if (e.upT <= 0 && dist > 50) {
        e.under = true;
        nz(0.25, 400, 100, 'lowpass', 0.3);
      }
    }
  } else if (e.type === 'spitter') {
    const see = dist < 170 && los(cx, cy, pcx, pcy);
    e.cd2 -= dt;
    if (e.cover) {
      e.coverT -= dt;
      const tx = e.cover.x - cx;
      const ty = e.cover.y - cy;
      const tl = Math.hypot(tx, ty);
      if (tl > 4) {
        tvx = (tx / tl) * spd * 1.8;
        tvy = (ty / tl) * spd * 1.8;
      }
      if (e.coverT <= 0) {
        e.cover = null;
      }
    } else if (
      see &&
      e.cd2 <= 0 &&
      (e.hp < e.max * 0.6 ||
        Math.abs(
          Math.atan2(
            Math.sin(Math.atan2(cy - pcy, cx - pcx) - P.aim),
            Math.cos(Math.atan2(cy - pcy, cx - pcx) - P.aim),
          ),
        ) < 0.25)
    ) {
      e.cd2 = 3;
      let best = null;
      let bd = 1e9;
      for (let i = 0; i < 14; i++) {
        const a = rand(0, 6.283);
        const r = rand(20, 72);
        const qx = cx + Math.cos(a) * r;
        const qy = cy + Math.sin(a) * r;
        const v = tget(Math.floor(qx / TS), Math.floor(qy / TS));
        if (solidT(v) || v === T.ACID) {
          continue;
        }
        if (los(pcx, pcy, qx, qy)) {
          continue;
        }
        if (r < bd) {
          bd = r;
          best = { x: qx, y: qy };
        }
      }
      if (best) {
        e.cover = best;
        e.coverT = 1.6;
      }
    }
    if (e.cover) {
      // va corriendo a cubrirse: ni dispara ni persigue
    } else if (see) {
      const s = e.seed > 0.5 ? 1 : -1;
      if (dist < 85) {
        tvx = (-dx / dist) * spd;
        tvy = (-dy / dist) * spd;
      } else {
        tvx = (-dy / dist) * spd * 0.8 * s;
        tvy = (dx / dist) * spd * 0.8 * s;
      }
      if (e.cd <= 0) {
        e.cd = rand(1.8, 2.6) / Math.sqrt(G.diff);
        eproj.push({
          x: cx + (dx / dist) * 8,
          y: cy + (dy / dist) * 8,
          vx: (dx / dist) * 140,
          vy: (dy / dist) * 140,
          life: 2.5,
          dmg: 10,
        });
        SFX.spit();
      }
    } else if (!e.cover) {
      const [ux, uy] = pathDir(e, dx, dy, dist);
      tvx = ux * spd * 1.3;
      tvy = uy * spd * 1.3;
    }
  } else if (e.type === 'brute') {
    if (e.tele > 0) {
      e.tele -= dt;
      if (e.tele > 0.12) {
        e.cdx = dx / dist;
        e.cdy = dy / dist;
      }
      if (e.tele <= 0) {
        e.chg = 0.7;
        SFX.screech();
      }
    } else if (e.chg > 0) {
      e.chg -= dt;
      tvx = e.cdx * spd * 4.4;
      tvy = e.cdy * spd * 4.4;
    } else {
      const [ux, uy] = pathDir(e, dx, dy, dist);
      tvx = ux * spd;
      tvy = uy * spd;
      if (e.cd <= 0 && dist < 130 && los(cx, cy, pcx, pcy)) {
        e.tele = 0.5;
        e.cdx = dx / dist;
        e.cdy = dy / dist;
        e.cd = rand(3, 4.1);
        tn('sawtooth', 90, 160, 0.35, 0.12);
      }
    }
  }
  const k = Math.min(1, dt * (e.chg > 0 ? 14 : 6));
  e.vx += (tvx - e.vx) * k;
  e.vy += (tvy - e.vy) * k;
  const r = moveBox(e, e.vx * dt, e.vy * dt);
  if ((r.hx || r.hy) && e.chg > 0) {
    e.chg = 0;
    G.shake = Math.max(G.shake, 3);
  }
  let ta = e.ang;
  if (e.type === 'spitter' && dist < 170) {
    ta = Math.atan2(dy, dx);
  } else if (Math.hypot(e.vx, e.vy) > 6) {
    ta = Math.atan2(e.vy, e.vx);
  }
  const da = Math.atan2(Math.sin(ta - e.ang), Math.cos(ta - e.ang));
  e.ang += da * Math.min(1, dt * 10);
}
