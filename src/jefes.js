import { TH, THEMES } from './ambientes.js';
import { SFX, nz } from './audio.js';
import { explode } from './combate.js';
import { BOSSES, spawnEnemy } from './enemigos.js';
import { DF, G, P, eproj, parts, world } from './estado.js';
import { ctx } from './lapiz.js';
import { LIT } from './luces.js';
import { hitSolid, moveBox } from './mundo.js';
import { objDone } from './objetivos.js';
import { ball } from './sprites.js';
import { pick, rand } from './util.js';
import { TS } from './vista.js';

// ---------- jefes ----------
/** La salida sigue cerrada hasta vencer al jefe y cumplir el objetivo. */
export const exitLocked = () => !G.bossDone || !objDone();

/** Hace aparecer al jefe cuando el jugador entra en la arena. */
export function bossCheck() {
  if (G.bossSpawned || !P.alive || P.y > world.arenaY - TS) {
    return;
  }
  G.bossSpawned = true;
  const bi = THEMES.indexOf(TH);
  const B = BOSSES[bi];
  const loop = Math.floor((G.sector - 1) / THEMES.length);
  const e = spawnEnemy('boss', (world.w * TS) / 2, 14 * TS, false);
  e.bk = bi;
  e.B = B;
  e.max = e.hp = B.hp * G.diff * DF.ehp * (1 + 0.35 * loop);
  e.pi = 0;
  e.pt = 1.5;
  e.act = '';
  e.at = 0;
  e.sa = 0;
  e.segs = [];
  e.under = false;
  G.boss = e;
  G.msg = '¡ALERTA!';
  G.sub = B.n;
  G.sub2 = 'DERROTALO PARA ABRIR LA EXTRACCION';
  G.msgT = 2.6;
  G.shake = 10;
  SFX.roar();
}

/**
 * Disparo de jefe.
 * @param a Ángulo.
 * @param sp Velocidad.
 */
function bshot(e, a, sp, dmg = 11) {
  const cx = e.x + e.w / 2;
  const cy = e.y + e.h / 2;
  eproj.push({
    x: cx + Math.cos(a) * 14,
    y: cy + Math.sin(a) * 14,
    vx: Math.cos(a) * sp,
    vy: Math.sin(a) * sp,
    life: 3,
    dmg,
    c1: e.B.col[1],
    c2: e.B.col[2],
    gl: e.B.gl,
  });
}

/**
 * Comportamiento de los jefes: recorre en orden los ataques de B.pat (charge, spread, radial, spiral,
 * summon, summonB, burrow y rain) y entre uno y otro se mueve alrededor del jugador.
 * @param pcx Centro del jugador en X.
 * @param pcy Centro del jugador en Y.
 * @param dx Distancia en X al jugador.
 * @param dy Distancia en Y al jugador.
 * @param dist Distancia total.
 */
export function bossAI(e, dt, pcx, pcy, dx, dy, dist) {
  const B = e.B;
  const cx = e.x + e.w / 2;
  const cy = e.y + e.h / 2;
  const aim = Math.atan2(dy, dx);
  e.pt -= dt;
  e.at -= dt;
  if (e.pt <= 0 && !e.act) {
    e.act = B.pat[e.pi++ % B.pat.length];
    e.at = 0;
    e.n = 0;
    e.pt =
      {
        charge: 1.4,
        spread: 1.2,
        radial: 0.9,
        spiral: 2.6,
        summon: 0.6,
        summonB: 0.6,
        burrow: 2.4,
        rain: 1.2,
      }[e.act] +
      rand(0.8, 1.6) / Math.sqrt(G.diff);
    if (e.act === 'charge') {
      e.tele = 0.55;
      SFX.roar();
    }
    if (e.act === 'burrow') {
      e.under = true;
      nz(0.5, 400, 80, 'lowpass', 0.5);
    }
  }
  let tvx = 0;
  let tvy = 0;
  const strafe = () => {
    const s = e.seed > 0.5 ? 1 : -1;
    const want = dist > 110 ? 1 : dist < 70 ? -1 : 0;
    tvx = ((dx / dist) * want - (dy / dist) * 0.7 * s) * B.spd;
    tvy = ((dy / dist) * want + (dx / dist) * 0.7 * s) * B.spd;
  };
  switch (e.act) {
    case 'charge':
      if (e.tele > 0) {
        e.tele -= dt;
        e.flash = ((G.t * 20) | 0) % 2 ? 0.05 : 0;
        e.cdx = dx / dist;
        e.cdy = dy / dist;
      } else {
        tvx = e.cdx * 270;
        tvy = e.cdy * 270;
        e.chT = (e.chT || 0) + dt;
        if (e.chT > 0.75) {
          e.act = '';
          e.chT = 0;
        }
      }
      break;
    case 'spread':
      strafe();
      if (e.at <= 0 && e.n < 3) {
        e.at = 0.35;
        e.n++;
        for (let i = -2; i <= 2; i++) {
          bshot(e, aim + i * 0.2, 150);
        }
        SFX.spit();
      }
      if (e.n >= 3) {
        e.act = '';
      }
      break;
    case 'radial':
      strafe();
      if (e.at <= 0 && e.n < 2) {
        e.at = 0.45;
        e.n++;
        for (let i = 0; i < 16; i++) {
          bshot(e, (i * Math.PI) / 8 + e.n * 0.2, 120);
        }
        SFX.spit();
      }
      if (e.n >= 2) {
        e.act = '';
      }
      break;
    case 'spiral':
      if (e.at <= 0) {
        e.at = 0.07;
        e.sa += 0.37;
        bshot(e, e.sa, 125, 9);
        bshot(e, e.sa + Math.PI, 125, 9);
        e.n++;
      }
      if (e.n > 36) {
        e.act = '';
      }
      break;
    case 'summon':
      for (let i = 0; i < 4; i++) {
        const a = i * 1.57 + 0.6;
        const c = spawnEnemy('crawler', cx + Math.cos(a) * 20, cy + Math.sin(a) * 20, false);
        if (hitSolid(c.x, c.y, c.w, c.h)) {
          c.dead = true;
        }
      }
      SFX.screech();
      e.act = '';
      break;
    case 'summonB':
      for (let i = 0; i < 3; i++) {
        const a = i * 2.1;
        const c = spawnEnemy(
          i < 2 ? 'bomber' : 'crawler',
          cx + Math.cos(a) * 20,
          cy + Math.sin(a) * 20,
          false,
        );
        if (hitSolid(c.x, c.y, c.w, c.h)) {
          c.dead = true;
        }
      }
      SFX.screech();
      e.act = '';
      break;
    case 'burrow':
      {
        const sp = B.spd * 1.8;
        tvx = (dx / dist) * sp;
        tvy = (dy / dist) * sp;
        if (Math.random() < dt * 30) {
          parts.push({
            x: cx + rand(-10, 10),
            y: cy + rand(-6, 6),
            vx: rand(-30, 30),
            vy: rand(-30, 30),
            life: 0.6,
            max: 0.6,
            c: pick(['#5a4a30', '#3a2e1c', B.col[1]]),
            sz: 3,
            drag: 3,
            fade: true,
          });
        }
        if (e.pt < 0.9 || dist < 26) {
          e.under = false;
          e.act = '';
          for (let i = 0; i < 14; i++) {
            bshot(e, (i * Math.PI) / 7, 130);
          }
          G.shake = Math.max(G.shake, 8);
          nz(0.5, 600, 80, 'lowpass', 0.6);
          for (let i = 0; i < 20; i++) {
            const a = rand(0, 6.283);
            const s = rand(40, 140);
            parts.push({
              x: cx,
              y: cy,
              vx: Math.cos(a) * s,
              vy: Math.sin(a) * s,
              life: 0.8,
              max: 0.8,
              c: pick(['#5a4a30', '#7a6a4a', B.col[1]]),
              sz: 3,
              drag: 3,
              col: true,
              fade: true,
            });
          }
        }
      }
      break;
    case 'rain':
      strafe();
      if (e.n === 0) {
        e.n = 1;
        for (let i = 0; i < 6; i++) {
          const a = rand(0, 6.283);
          const r = i === 0 ? 0 : rand(18, 70);
          marks.push({ x: pcx + Math.cos(a) * r, y: pcy + Math.sin(a) * r, t: 1.1, max: 1.1, c: B.col[2] });
        }
        SFX.roar();
      }
      e.act = '';
      break;
    default:
      strafe();
  }
  const k = Math.min(1, dt * (e.act === 'charge' && e.tele <= 0 ? 14 : 4));
  e.vx += (tvx - e.vx) * k;
  e.vy += (tvy - e.vy) * k;
  const r = moveBox(e, e.vx * dt, e.vy * dt);
  if (e.act === 'charge' && e.tele <= 0 && (r.hx || r.hy)) {
    e.act = '';
    e.chT = 0;
    G.shake = Math.max(G.shake, 10);
    nz(0.4, 500, 80, 'lowpass', 0.6);
    for (let i = 0; i < 10; i++) {
      bshot(e, i * 0.628, 110);
    }
  }
  const ta = Math.atan2(dy, dx);
  const da = Math.atan2(Math.sin(ta - e.ang), Math.cos(ta - e.ang));
  e.ang += da * Math.min(1, dt * 5);
  if (B.worm) {
    const h = e.segs[0];
    if (!h || Math.hypot(h.x - cx, h.y - cy) > 5) {
      e.segs.unshift({ x: cx, y: cy });
      if (e.segs.length > 9) {
        e.segs.pop();
      }
    }
  }
}

export let marks = [];

/** Cambia `marks` desde otro módulo (un import es de solo lectura). */
export const setMarks = (v) => (marks = v);

/** Cuenta atrás de las marcas del ataque 'rain'; al acabar, explotan. */
export function updateMarks(dt) {
  for (const m of marks) {
    m.t -= dt;
    if (m.t <= 0) {
      m.dead = true;
      explode(m.x, m.y, 24, 25, 14);
    }
  }
  marks = marks.filter((m) => !m.dead);
}

/** Círculo pixelado en la escena; los de color y radio 5 o más llevan relieve (ver ball). */
function pdisc(x, y, r, c) {
  if (r >= 5 && c !== '#000' && c !== '#fff' && Number.isInteger(r)) {
    ctx.drawImage(ball(r, c), Math.round(x) - r, Math.round(y) - r);
    return;
  }
  ctx.fillStyle = c;
  x = Math.round(x);
  y = Math.round(y);
  for (let dy = -r; dy <= r; dy++) {
    const w = Math.round(Math.sqrt(r * r - dy * dy));
    ctx.fillRect(x - w, y + dy, w * 2, 1);
  }
}

/** Dibuja al jefe; cada uno tiene su propia forma. */
export function drawBoss(e) {
  const B = e.B;
  const cx = e.x + e.w / 2;
  const cy = e.y + e.h / 2;
  const fl = e.flash > 0;
  const c0 = fl ? '#fff' : B.col[0];
  const c1 = fl ? '#fff' : B.col[1];
  const c2 = B.col[2];
  const t = e.t;
  const ca = Math.cos(e.ang);
  const sa = Math.sin(e.ang);
  LIT.push({ x: cx, y: cy, r: 70, i: 0.6, c: B.gl, ci: 0.25 });
  if (e.under) {
    for (let i = 0; i < 4; i++) {
      const s = e.segs[i * 2];
      if (s) {
        ctx.fillStyle = '#3a2e1c';
        ctx.fillRect(Math.round(s.x - 6), Math.round(s.y - 3), 12, 6);
        ctx.fillStyle = '#6a5a3a';
        ctx.fillRect(Math.round(s.x - 4), Math.round(s.y - 4), 8, 3);
      }
    }
    return;
  }
  ctx.globalAlpha = 0.5;
  if (B.worm) {
    for (const s of e.segs) {
      pdisc(s.x + 3, s.y + 5, 10, '#000');
    }
  }
  pdisc(cx + 4, cy + 6, 15, '#000');
  ctx.globalAlpha = 1;
  if (B.worm) {
    for (let i = e.segs.length - 1; i >= 1; i--) {
      const s = e.segs[i];
      const r = Math.max(5, 12 - i);
      pdisc(s.x, s.y, r + 1, '#000');
      pdisc(s.x, s.y, r, c0);
      pdisc(s.x - 1, s.y - 1, r - 3, c1);
    }
    pdisc(cx, cy, 14, '#000');
    pdisc(cx, cy, 13, c0);
    pdisc(cx - 1, cy - 1, 10, c1);
    for (const s of [-1, 1]) {
      const mx = cx + ca * 12 + -sa * s * 6;
      const my = cy + sa * 12 + ca * s * 6;
      const o = Math.sin(t * 10) * 2;
      ctx.fillStyle = c2;
      ctx.fillRect(Math.round(mx + ca * o), Math.round(my + sa * o), 3, 3);
    }
    pdisc(cx + ca * 6 - sa * 4, cy + sa * 6 + ca * 4, 2, c2);
    pdisc(cx + ca * 6 + sa * 4, cy + sa * 6 - ca * 4, 2, c2);
    return;
  }
  switch (e.bk) {
    case 0:
      pdisc(cx, cy, 15, '#000');
      ctx.fillStyle = c0;
      ctx.fillRect(Math.round(cx - 14), Math.round(cy - 12), 28, 24);
      ctx.fillStyle = c1;
      ctx.fillRect(Math.round(cx - 12), Math.round(cy - 10), 24, 4);
      ctx.fillRect(Math.round(cx - 12), Math.round(cy + 6), 24, 4);
      if (!fl) {
        ctx.fillStyle = 'rgba(255,255,255,0.28)';
        ctx.fillRect(Math.round(cx - 14), Math.round(cy - 12), 28, 2);
        ctx.fillRect(Math.round(cx - 14), Math.round(cy - 12), 2, 24);
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.fillRect(Math.round(cx - 14), Math.round(cy + 9), 28, 3);
        ctx.fillRect(Math.round(cx + 11), Math.round(cy - 12), 3, 24);
      }
      pdisc(cx, cy, 8, c1);
      pdisc(cx + ca * 3, cy + sa * 3, 4, c2);
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = '#000';
        ctx.fillRect(Math.round(cx - 12 + i * 6), Math.round(cy - 14 + (((t * 8 + i) | 0) % 2)), 2, 3);
        ctx.fillRect(Math.round(cx - 12 + i * 6), Math.round(cy + 11 + (((t * 8 + i) | 0) % 2)), 2, 3);
      }
      break;
    case 2:
      ctx.fillStyle = '#000';
      ctx.fillRect(Math.round(cx - 15), Math.round(cy - 15), 30, 30);
      ctx.fillStyle = c0;
      ctx.fillRect(Math.round(cx - 14), Math.round(cy - 14), 28, 28);
      ctx.fillStyle = c1;
      ctx.fillRect(Math.round(cx - 14), Math.round(cy - 14), 28, 3);
      if (!fl) {
        ctx.fillStyle = 'rgba(255,255,255,0.28)';
        ctx.fillRect(Math.round(cx - 14), Math.round(cy - 14), 28, 2);
        ctx.fillRect(Math.round(cx - 14), Math.round(cy - 14), 2, 28);
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.fillRect(Math.round(cx - 14), Math.round(cy + 11), 28, 3);
        ctx.fillRect(Math.round(cx + 11), Math.round(cy - 14), 3, 28);
      }
      for (const s of [-1, 1]) {
        ctx.save();
        ctx.translate(Math.round(cx - sa * s * 8), Math.round(cy + ca * s * 8));
        ctx.rotate(e.ang);
        ctx.fillStyle = '#222';
        ctx.fillRect(0, -2, 16, 4);
        ctx.fillStyle = c2;
        ctx.fillRect(14, -2, 3, 4);
        ctx.restore();
      }
      pdisc(cx, cy, 6, '#5c2774');
      pdisc(cx, cy, 3, '#a65ad6');
      break;
    case 4:
      for (let i = 0; i < 8; i++) {
        const a = i * 0.785 + t * 0.8;
        ctx.fillStyle = c1;
        ctx.fillRect(Math.round(cx + Math.cos(a) * 16 - 1), Math.round(cy + Math.sin(a) * 16 - 1), 3, 3);
      }
      pdisc(cx, cy, 14, '#000');
      pdisc(cx, cy, 13, c0);
      pdisc(cx, cy, 9, c1);
      pdisc(cx + ca * 3, cy + sa * 3, 5, '#000');
      pdisc(cx + ca * 4, cy + sa * 4, 3, c2);
      break;
    default: {
      const bx = cx - ca * 12;
      const by = cy - sa * 12;
      pdisc(bx, by, 13, '#000');
      pdisc(bx, by, 12, c0);
      pdisc(bx - ca * 2, by - sa * 2, 8, c1);
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = c2;
        ctx.fillRect(
          Math.round(bx - sa * (i - 2.5) * 4 - ca * 8),
          Math.round(by + ca * (i - 2.5) * 4 - sa * 8),
          2,
          2,
        );
      }
      for (let i = 0; i < 6; i++) {
        const s = i < 3 ? 1 : -1;
        const k = i % 3;
        const a = e.ang + s * (0.9 + k * 0.5);
        const l = 16 + Math.sin(t * 10 + i) * 2;
        ctx.strokeStyle = c0;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(a) * l, cy + Math.sin(a) * l);
        ctx.stroke();
      }
      pdisc(cx, cy, 10, '#000');
      pdisc(cx, cy, 9, c0);
      pdisc(cx - 1, cy - 1, 6, c1);
      for (const s of [-1, 1]) {
        ctx.fillStyle = c2;
        ctx.fillRect(
          Math.round(cx + ca * 5 - sa * s * 3 - 1),
          Math.round(cy + sa * 5 + ca * s * 3 - 1),
          2,
          2,
        );
      }
      for (let i = -2; i <= 2; i++) {
        ctx.fillStyle = c1;
        ctx.fillRect(Math.round(cx - ca * 4 + -sa * i * 3), Math.round(cy - sa * 4 + ca * i * 3 - 6), 2, 4);
      }
    }
  }
}
