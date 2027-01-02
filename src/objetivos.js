import { angDiff } from './apuntado.js';
import { SFX, tn } from './audio.js';
import { decalSplat, popup, sparks } from './efectos.js';
import { EDEF, STATIC } from './enemigos.js';
import { G, P, allies, bullets, enemies, eproj, flashes, parts, terms, world } from './estado.js';
import { text } from './fuente.js';
import { ctx } from './lapiz.js';
import { LIT } from './luces.js';
import { hitSolid, los, moveBox, solidT } from './mundo.js';
import { pathDir } from './rutas.js';
import { overlapRect } from './sector.js';
import { GUN_SIDE, SPR_ALLY, drawMarine } from './sprites.js';
import { T } from './tiles.js';
import { clamp, pick, rand } from './util.js';
import { TS } from './vista.js';

// ---------- objetivos ----------
export const OBJ = {
  exit: 'LLEGA A LA EXTRACCION',
  nests: 'DESTRUYE TODOS LOS NIDOS',
  rescue: 'RESCATA A LOS MARINES ATRAPADOS',
  terminals: 'ACTIVA LAS TERMINALES',
  hold: 'VENCE AL JEFE Y AGUANTA 30 SEGUNDOS',
};

/**
 * Coloca lo que pide el objetivo del sector y calcula cuánto hace falta (G.obj.need).
 * @param R Generador de azar.
 * @param Gt Función que lee una casilla.
 * @param reach Casillas accesibles, de reachable().
 */
export function placeObjectives(R, Gt, reach) {
  const o = G.obj;
  const w = world.w;
  const h = world.h;
  if (o.type === 'nests') {
    o.need = enemies.filter((e) => e.type === 'nest').length;
  }
  if (o.type === 'rescue' || o.type === 'terminals') {
    o.need = 3;
    const band = (h - 50) / 3;
    for (let i = 0; i < 3; i++) {
      for (let tries = 0; tries < 200; tries++) {
        const x = (2 + R() * (w - 4)) | 0;
        const y = (26 + (i * band + R() * band)) | 0;
        if ((Gt(x, y) !== T.EMPTY && Gt(x, y) !== T.CREEP) || !reach[y * w + x]) {
          continue;
        }
        if (solidT(Gt(x - 1, y)) && solidT(Gt(x + 1, y))) {
          continue;
        }
        const px = x * TS + 8;
        const py = y * TS + 8;
        if (o.type === 'rescue') {
          allies.push({
            x: px - 5,
            y: py - 5,
            w: 10,
            h: 10,
            vx: 0,
            vy: 0,
            hp: 80,
            state: 'trapped',
            prog: 0,
            cd: 0,
            hurtCd: 0,
            ang: -1.57,
            dead: false,
          });
        } else {
          terms.push({ x: px, y: py, prog: 0, on: false });
        }
        break;
      }
    }
    o.need = o.type === 'rescue' ? allies.length : terms.length;
  }
  if (o.type === 'hold') {
    o.need = 30;
  }
}

/** Indica si el objetivo del sector está cumplido. */
export function objDone() {
  const o = G.obj;
  if (o.type === 'exit') {
    return true;
  }
  if (o.type === 'hold') {
    return G.holdStarted && G.holdT <= 0;
  }
  return o.got >= o.need;
}

/** Texto y color del objetivo para el marcador, o null si no hay nada que mostrar. */
export function objText() {
  const o = G.obj;
  if (objDone() && o.type !== 'exit') {
    return ['OBJETIVO CUMPLIDO', '#7dff3a'];
  }
  switch (o.type) {
    case 'nests':
      return ['NIDOS ' + o.got + '/' + o.need, '#c77dff'];
    case 'rescue':
      return ['MARINES RESCATADOS ' + o.got + '/' + o.need, '#5aa0ff'];
    case 'terminals':
      return ['TERMINALES ' + o.got + '/' + o.need, '#ffd23a'];
    case 'hold':
      return G.holdStarted
        ? ['AGUANTA ' + Math.ceil(G.holdT) + 'S', '#ff6a3a']
        : ['VENCE AL JEFE Y AGUANTA', '#ff6a3a'];
  }
  return null;
}

// ---------- formacion de los marines rescatados ----------
// Cuña detras del jugador: dos a los lados y el tercero cerrando. Mira hacia donde se camina (no hacia donde se apunta) y gira poco a poco.
const FORM = [
  [2.36, 36],
  [-2.36, 36],
  [Math.PI, 48],
];

const FORM_TRY = [0, 0.45, -0.45, 0.9, -0.9, 1.4, -1.4, 2, -2, 2.6, -2.6, Math.PI];

const ALLY_GAP = 22;

const PERM = [
  [0, 1, 2],
  [0, 2, 1],
  [1, 0, 2],
  [1, 2, 0],
  [2, 0, 1],
  [2, 1, 0],
];

/** Calcula el puesto de cada marine rescatado y los separa entre sí. */
function updateFormation(dt) {
  const sq = allies.filter((a) => !a.dead && a.state === 'follow');
  const px = P.x + P.w / 2;
  const py = P.y + P.h / 2;
  if (!sq.length) {
    return;
  }
  if (G.formA === undefined) {
    G.formA = P.aim;
  }
  if (Math.hypot(P.vx, P.vy) > 30) {
    G.formA += clamp(angDiff(Math.atan2(P.vy, P.vx), G.formA), -3.5 * dt, 3.5 * dt);
  }
  // puestos libres: si hay un muro, se prueba mas cerca o girando alrededor del jugador
  const slots = [];
  for (let i = 0; i < sq.length; i++) {
    let s = null;
    for (const f of [1, 0.7]) {
      for (const t of FORM_TRY) {
        const [a0, r0] = sq.length === 1 ? [2.6, 34] : FORM[i % 3];
        const a = G.formA + a0 + t;
        const x = px + Math.cos(a) * r0 * f;
        const y = py + Math.sin(a) * r0 * f;
        if (
          hitSolid(x - 6, y - 6, 12, 12) ||
          !los(px, py, x, y) ||
          slots.some((q) => Math.hypot(q.x - x, q.y - y) < ALLY_GAP)
        ) {
          continue;
        }
        s = { x, y };
        break;
      }
      if (s) {
        break;
      }
    }
    if (s) {
      slots.push(s);
    }
  }
  // cada cierto tiempo se reparten los puestos para que nadie tenga que cruzarse
  G.formT = (G.formT || 0) - dt;
  if (G.formT <= 0 || G.formN !== sq.length) {
    G.formT = 0.5;
    G.formN = sq.length;
    let bc = 1e9;
    for (const p of PERM) {
      let c = 0;
      sq.forEach((a, i) => {
        const s = slots[p[i]];
        c += s ? Math.hypot(s.x - a.x - 5, s.y - a.y - 5) : p[i] < sq.length ? 60 : 1e6;
      });
      if (c < bc - 8) {
        bc = c;
        sq.forEach((a, i) => (a.slot = p[i]));
      }
    }
  }
  for (const a of sq) {
    a.to = slots[a.slot] || null;
  }
  // nunca uno encima de otro ni encima del jugador
  for (let i = 0; i < sq.length; i++) {
    const a = sq[i];
    const push = (ox, oy, share, n) => {
      let dx = a.x + 5 - ox;
      let dy = a.y + 5 - oy;
      let d = Math.hypot(dx, dy);
      if (d >= ALLY_GAP) {
        return null;
      }
      if (d < 0.5) {
        dx = Math.cos(n * 2.1 + 1);
        dy = Math.sin(n * 2.1 + 1);
        d = 1;
      }
      const m = Math.min((ALLY_GAP - d) * share, 160 * dt);
      moveBox(a, (dx / d) * m, (dy / d) * m);
      return [(dx / d) * m, (dy / d) * m];
    };
    if (P.alive) {
      push(px, py, 1, i);
    }
    for (let j = 0; j < i; j++) {
      const b = sq[j];
      const m = push(b.x + 5, b.y + 5, 0.5, i);
      if (m) {
        moveBox(b, -m[0], -m[1]);
      }
    }
  }
}

/**
 * Actualiza terminales, resistencia de 30 segundos y marines aliados (rescate, movimiento, disparo y
 * daño).
 */
export function updateObjectives(dt) {
  const o = G.obj;
  const pcx = P.x + P.w / 2;
  const pcy = P.y + P.h / 2;
  for (const t of terms) {
    if (t.on) {
      continue;
    }
    if (P.alive && Math.hypot(pcx - t.x, pcy - t.y) < 20) {
      t.prog += dt;
      if (((G.t * 10) | 0) % 3 === 0) {
        sparks(t.x, t.y - 4, 1, '#ffd23a');
      }
      if (t.prog >= 2) {
        t.on = true;
        o.got++;
        SFX.buy();
        popup(t.x, t.y - 12, 'TERMINAL ACTIVADA', '#7dff3a');
        flashes.push({ x: t.x, y: t.y, r: 60, life: 0.3, max: 0.3, c: 'y' });
      }
    } else {
      t.prog = Math.max(0, t.prog - dt * 0.5);
    }
  }
  if (o.type === 'hold' && G.bossDone && !G.holdStarted) {
    G.holdStarted = true;
    G.holdT = 30;
    G.msg = '¡RESISTE!';
    G.sub = 'LA EXTRACCION LLEGA EN 30 SEGUNDOS';
    G.sub2 = '';
    G.msgT = 2.4;
    SFX.roar();
  }
  if (G.holdStarted && G.holdT > 0) {
    G.holdT -= dt;
    if (G.holdT <= 0) {
      G.msg = 'EXTRACCION LISTA';
      G.sub = 'CORRE A LA ESCOTILLA';
      G.sub2 = '';
      G.msgT = 2.4;
      SFX.buy();
    }
  }
  updateFormation(dt);
  for (const a of allies) {
    if (a.dead) {
      continue;
    }
    const ax = a.x + 5;
    const ay = a.y + 5;
    const dx = pcx - ax;
    const dy = pcy - ay;
    const d = Math.hypot(dx, dy) || 1;
    if (a.state === 'trapped') {
      if (P.alive && d < 20) {
        a.prog += dt;
        if (a.prog >= 1.2) {
          a.state = 'follow';
          o.got++;
          SFX.pick();
          popup(ax, ay - 12, '¡MARINE RESCATADO!', '#5aa0ff');
          for (let i = 0; i < 14; i++) {
            const an = rand(0, 6.283);
            const s = rand(30, 90);
            parts.push({
              x: ax,
              y: ay,
              vx: Math.cos(an) * s,
              vy: Math.sin(an) * s,
              life: 0.6,
              max: 0.6,
              c: pick(['#8c3fb8', '#4a1f63']),
              sz: 2,
              drag: 3,
              fade: true,
            });
          }
        }
      } else {
        a.prog = Math.max(0, a.prog - dt);
      }
      continue;
    }
    a.cd -= dt;
    a.hurtCd -= dt;
    let tvx = 0;
    let tvy = 0;
    if (P.alive) {
      const to = a.to;
      const sx = to ? to.x - ax : 0;
      const sy = to ? to.y - ay : 0;
      const sd = Math.hypot(sx, sy);
      const top = Math.max(125, Math.hypot(P.vx, P.vy) * 1.35);
      if (to && d < 130 && los(ax, ay, to.x, to.y)) {
        if (sd > 3) {
          const sp = Math.min(top, sd * 7);
          tvx = (sx / sd) * sp;
          tvy = (sy / sd) * sp;
        }
      } else if (d > 30) {
        const [ux, uy] = pathDir(a, dx, dy, d);
        tvx = ux * top;
        tvy = uy * top;
      }
    }
    const k = Math.min(1, dt * 8);
    a.vx += (tvx - a.vx) * k;
    a.vy += (tvy - a.vy) * k;
    moveBox(a, a.vx * dt, a.vy * dt);
    if (d > 260) {
      a.x = a.to ? a.to.x - 5 : P.x;
      a.y = a.to ? a.to.y - 5 : P.y;
      a.vx = a.vy = 0;
      if (hitSolid(a.x, a.y, a.w, a.h)) {
        a.x = P.x;
        a.y = P.y;
      }
    }
    let tg = null;
    let td = 170;
    for (const e of enemies) {
      if (e.dead || e.sleep || e.under) {
        continue;
      }
      const ex = e.x + e.w / 2 - ax;
      const ey = e.y + e.h / 2 - ay;
      const ed = Math.hypot(ex, ey);
      if (ed < td && los(ax, ay, ax + ex, ay + ey)) {
        td = ed;
        tg = e;
      }
    }
    if (tg) {
      const an = Math.atan2(tg.y + tg.h / 2 - ay, tg.x + tg.w / 2 - ax);
      a.ang = an;
      if (a.cd <= 0) {
        a.cd = 0.32;
        bullets.push({
          x: ax + Math.cos(an) * 9 - Math.sin(an) * GUN_SIDE,
          y: ay + Math.sin(an) * 9 + Math.cos(an) * GUN_SIDE,
          vx: Math.cos(an) * 400,
          vy: Math.sin(an) * 400,
          life: 0.6,
          dmg: 7,
        });
        tn('square', 220, 70, 0.05, 0.03);
      }
    } else if (Math.hypot(a.vx, a.vy) > 10) {
      a.ang = Math.atan2(a.vy, a.vx);
    }
    for (const e of enemies) {
      if (e.dead || e.under || STATIC[e.type] || e.sleep) {
        continue;
      }
      if (a.hurtCd <= 0 && overlapRect(a, e)) {
        a.hp -= EDEF[e.type].dmg * 0.7;
        a.hurtCd = 0.7;
        sparks(ax, ay, 4, '#c01818');
      }
    }
    for (const q of eproj) {
      if (!q.dead && q.x > a.x - 2 && q.x < a.x + a.w + 2 && q.y > a.y - 2 && q.y < a.y + a.h + 2) {
        q.dead = true;
        a.hp -= q.dmg;
      }
    }
    if (a.hp <= 0) {
      a.dead = true;
      popup(ax, ay - 10, 'MARINE CAIDO', '#ff3a3a');
      SFX.hurt();
      decalSplat(ax, ay, 'rgba(150,10,10,0.7)', 25, 10);
      for (let i = 0; i < 20; i++) {
        const an = rand(0, 6.283);
        const s = rand(30, 120);
        parts.push({
          x: ax,
          y: ay,
          vx: Math.cos(an) * s,
          vy: Math.sin(an) * s,
          life: 1,
          max: 1,
          c: pick(['#c01818', '#2a4f9a', '#5aa0ff']),
          sz: 2,
          drag: 3,
          col: true,
          fade: true,
        });
      }
    }
  }
}

/** Dibuja terminales y marines aliados. */
export function drawObjectives() {
  for (const t of terms) {
    const X = Math.round(t.x);
    const Y = Math.round(t.y);
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.fillRect(X - 7, Y + 4, 15, 3);
    ctx.fillStyle = '#2a2e33';
    ctx.fillRect(X - 7, Y - 6, 14, 11);
    ctx.fillStyle = '#4a5058';
    ctx.fillRect(X - 7, Y - 6, 14, 2);
    const sc = t.on ? '#3aff6a' : ((G.t * 3) | 0) % 2 ? '#ff3a3a' : '#7a1a1a';
    ctx.fillStyle = '#0a0a0a';
    ctx.fillRect(X - 5, Y - 3, 10, 6);
    ctx.fillStyle = sc;
    ctx.fillRect(X - 4, Y - 2, 8, 4);
    if (t.on) {
      ctx.fillStyle = '#0a3a0a';
      ctx.fillRect(X - 3, Y - 1, 6, 1);
    }
    LIT.push({ x: t.x, y: t.y, r: 30, i: 0.5, c: t.on ? 'g' : 'r', ci: 0.15 });
    if (!t.on) {
      if (t.prog > 0) {
        ctx.fillStyle = '#222';
        ctx.fillRect(X - 8, Y - 11, 16, 3);
        ctx.fillStyle = '#ffd23a';
        ctx.fillRect(X - 8, Y - 11, Math.round((16 * t.prog) / 2), 3);
      } else if (((G.t * 2) | 0) % 2) {
        text('!', X, Y - 14, '#ffd23a', 1, 'center');
      }
    }
  }
  for (const a of allies) {
    if (a.dead) {
      continue;
    }
    const cx = a.x + 5;
    const cy = a.y + 5;
    if (a.state === 'trapped') {
      drawMarine(cx, cy, Math.sin(G.t * 6) * 0.15, SPR_ALLY, 0, 0, null);
      ctx.fillStyle = 'rgba(90,30,110,0.75)';
      for (let i = 0; i < 6; i++) {
        ctx.fillRect(Math.round(cx - 8 + i * 3), Math.round(cy - 7 + ((i * 5) % 4)), 2, 14);
      }
      if (a.prog > 0) {
        ctx.fillStyle = '#222';
        ctx.fillRect(Math.round(cx - 8), Math.round(cy - 12), 16, 3);
        ctx.fillStyle = '#5aa0ff';
        ctx.fillRect(Math.round(cx - 8), Math.round(cy - 12), Math.round((16 * a.prog) / 1.2), 3);
      } else if (((G.t * 2) | 0) % 2) {
        text('SOS', cx, cy - 15, '#5aa0ff', 1, 'center');
      }
      LIT.push({ x: cx, y: cy, r: 28, i: 0.45, c: 'b', ci: 0.12 });
      continue;
    }
    drawMarine(
      cx,
      cy,
      a.ang,
      SPR_ALLY,
      0,
      G.t * 10,
      Math.hypot(a.vx, a.vy) > 15 ? Math.atan2(a.vy, a.vx) : null,
      a.hurtCd > 0.55,
    );
    ctx.fillStyle = '#102040';
    ctx.fillRect(Math.round(cx - 5), Math.round(a.y - 4), 10, 2);
    ctx.fillStyle = '#5aa0ff';
    ctx.fillRect(Math.round(cx - 5), Math.round(a.y - 4), Math.round((10 * Math.max(0, a.hp)) / 80), 2);
    LIT.push({ x: cx, y: cy, r: 40, i: 0.5 });
  }
}
