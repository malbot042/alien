import { TH } from './ambientes.js';
import { gunPoint } from './armas.js';
import { drawAmbient } from './clima.js';
import {
  G,
  P,
  bullets,
  corpses,
  enemies,
  eproj,
  flames,
  flashes,
  ghosts,
  nades,
  parts,
  pickups,
  popups,
  world,
} from './estado.js';
import { text } from './fuente.js';
import { drawBoss, exitLocked, marks } from './jefes.js';
import { ctx, liveCanvas, touch } from './lapiz.js';
import { GL, LIT, LS } from './luces.js';
import { solidT, tget } from './mundo.js';
import { drawObjectives } from './objetivos.js';
import { GLOWS, drawLit, lit } from './relieve.js';
import {
  NADE,
  NEST,
  PICK,
  SPR_M,
  TOP_BOMB,
  TOP_BRUTE,
  TOP_BURROW,
  TOP_CARRIER,
  TOP_CRAWL,
  TOP_SPIT,
  TURRET_GUN,
  drawMarine,
} from './sprites.js';
import { T, TL } from './tiles.js';
import { clamp, hash } from './util.js';
import { H, TS, W, zf } from './vista.js';

/**
 * Dibuja una casilla de suelo peligroso animada.
 * @param surf true para dibujar la superficie con ondas.
 */
function drawAcid(X, Y, tx, ty, surf) {
  const t = G.t * (TH.hazL === 'o' ? 0.5 : 1);
  const y0 = surf ? 3 : 0;
  const c = TH.haz;
  ctx.fillStyle = c[0];
  ctx.fillRect(X, Y + y0, 16, 16 - y0);
  ctx.fillStyle = c[1];
  for (let j = y0 + 1; j < 16; j += 4) {
    const o = (Math.sin(t * 2 + tx * 1.3 + ty * 0.7 + j) * 5 + 8) | 0;
    ctx.fillRect(X + o - 3, Y + j, 6, 1);
  }
  if (TH.hazL === 'o') {
    ctx.fillStyle = c[2];
    const o = (Math.sin(t * 1.5 + tx * 2.1 + ty) * 4 + 6) | 0;
    ctx.fillRect(X + o, Y + 5, 3, 1);
    ctx.fillRect(X + 12 - o, Y + 11, 3, 1);
  }
  const b = hash(tx * 7 + ((t * 3) | 0), ty);
  if (b < 0.3) {
    ctx.fillStyle = c[3];
    ctx.fillRect(X + (((b * 50) | 0) % 13) + 1, Y + y0 + (((b * 90) | 0) % 10) + 2, 2, 2);
  }
  if (surf) {
    ctx.fillStyle = c[2];
    for (let i = 0; i < 16; i++) {
      ctx.fillRect(X + i, Y + 2 + Math.round(Math.sin(t * 4 + (X + i) * 0.4)), 1, 1);
    }
  }
}

/**
 * Dibuja las casillas visibles.
 * @param cx X de la cámara.
 * @param cy Y de la cámara.
 */
function drawTiles(cx, cy) {
  const tl = TH.tl;
  const x0 = Math.floor(cx / TS);
  const x1 = Math.floor((cx + W) / TS);
  const y0 = Math.floor(cy / TS);
  const y1 = Math.floor((cy + H) / TS);
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      if (tx < 0 || ty < 0 || tx >= world.w || ty >= world.h) {
        ctx.drawImage(tl.wall, tx * TS, ty * TS);
        continue;
      }
      const v = world.t[ty * world.w + tx];
      const X = tx * TS;
      const Y = ty * TS;
      const hh = hash(tx, ty);
      {
        if (v === T.WALL) {
          ctx.drawImage(solidT(tget(tx, ty + 1)) && tget(tx, ty + 1) !== T.CRATE ? tl.wall : tl.wallF, X, Y);
          continue;
        }
        if (v === T.ACID) {
          drawAcid(X, Y, tx, ty, false);
        } else if (hash(tx >> 2, ty >> 2) < 0.3) {
          ctx.drawImage(tl.alt[hh < 0.7 ? 0 : 1], X, Y);
        } else {
          ctx.drawImage(tl.floor[hh < 0.6 ? 0 : hh < 0.75 ? 1 : hh < 0.9 ? 2 : 3], X, Y);
        }
        if (v === T.CREEP) {
          ctx.drawImage(TL.creep[hh < 0.5 ? 0 : 1], X, Y);
        }
        if (v === T.CRATE) {
          ctx.drawImage(tl.crate[(world.crateHp.get(ty * world.w + tx) ?? 30) < 16 ? 1 : 0], X, Y);
        }
      }
      if (v === T.ACID && (tx + ty) & 1) {
        LIT.push({
          x: X + 8,
          y: Y + 8,
          r: TH.hazL === 'o' ? 34 : 24,
          i: TH.hazL === 'o' ? 0.55 : 0.3,
          c: TH.hazL,
          ci: TH.hazL === 'o' ? 0.16 : 0.08,
        });
      }
    }
  }
}

/** Dibuja una punta de flecha de la salida. */
function chev(x, y, down) {
  for (let i = 0; i < 4; i++) {
    const yy = y + (down ? i : 3 - i);
    ctx.fillRect(x - 4 + i, yy, 2, 1);
    ctx.fillRect(x + 2 - i, yy, 2, 1);
  }
}

/** Dibuja la escotilla de extracción, abierta o bloqueada. */
function drawExit() {
  const e = world.exit;
  if (!e) {
    return;
  }
  const t = G.t;
  {
    ctx.fillStyle = '#d4a017';
    ctx.fillRect(e.x - 3, e.y - 3, e.w + 6, e.h + 6);
    ctx.fillStyle = '#141414';
    for (let i = 0; i < e.w + 6; i += 6) {
      ctx.fillRect(e.x - 3 + i, e.y - 3, 3, 3);
      ctx.fillRect(e.x + i, e.y + e.h, 3, 3);
    }
    for (let j = 0; j < e.h + 6; j += 6) {
      ctx.fillRect(e.x - 3, e.y + j, 3, 3);
      ctx.fillRect(e.x + e.w, e.y - 3 + j, 3, 3);
    }
    ctx.fillStyle = '#090b0c';
    ctx.fillRect(e.x, e.y, e.w, e.h);
    ctx.fillStyle = '#15191c';
    for (let j = 2; j < e.h; j += 4) {
      ctx.fillRect(e.x + 2, e.y + j, e.w - 4, 1);
    }
    for (let k = 0; k < 3; k++) {
      const ph = (t * 1.2 + k / 3) % 1;
      ctx.fillStyle = `rgba(109,255,74,${(1 - ph) * 0.9})`;
      chev(e.x + e.w / 2, e.y + 3 + ph * (e.h - 10), true);
    }
    if (exitLocked()) {
      ctx.fillStyle = 'rgba(180,0,0,0.55)';
      ctx.fillRect(e.x, e.y, e.w, e.h);
      ctx.fillStyle = '#ff3a3a';
      for (let i = 0; i < e.h; i++) {
        ctx.fillRect((e.x + 12 + i * 0.75) | 0, e.y + i, 3, 1);
        ctx.fillRect((e.x + e.w - 15 - i * 0.75) | 0, e.y + i, 3, 1);
      }
      text('BLOQUEADA', e.x + e.w / 2, e.y - 11, ((G.t * 3) | 0) % 2 ? '#ff3a3a' : '#a01010', 1, 'center');
    } else {
      text('EXTRACCION', e.x + e.w / 2, e.y - 11, '#6dff4a', 1, 'center');
    }
  }
  LIT.push({ x: e.x + e.w / 2, y: e.y + e.h / 2, r: 80, i: 0.9, c: exitLocked() ? 'r' : 'g', ci: 0.25 });
}

/**
 * Franja roja que avisa por donde va a embestir
 * @param len Largo de la franja.
 * @param wd Ancho de la franja.
 */
function drawCharge(e, len, wd) {
  const cx = e.x + e.w / 2;
  const cy = e.y + e.h / 2;
  ctx.save();
  ctx.translate(Math.round(cx), Math.round(cy));
  ctx.rotate(Math.atan2(e.cdy, e.cdx));
  ctx.fillStyle = ((G.t * 16) | 0) % 2 ? 'rgba(255,50,30,0.4)' : 'rgba(255,50,30,0.2)';
  ctx.fillRect(0, -wd / 2, len, wd);
  ctx.fillStyle = 'rgba(255,90,50,0.8)';
  ctx.fillRect(0, -wd / 2, len, 1);
  ctx.fillRect(0, wd / 2 - 1, len, 1);
  ctx.restore();
  text('!', cx, e.y - 14, '#ff3a3a', 2, 'center');
  LIT.push({ x: cx, y: cy, r: 50, i: 0.6, c: 'r', ci: 0.25 });
}

/** Dibuja un enemigo y su barra de vida. */
function drawEnemy(e) {
  if (e.tele > 0 && (e.type === 'brute' || (e.type === 'boss' && e.act === 'charge'))) {
    drawCharge(e, e.type === 'boss' ? 170 : 110, e.w);
  }
  const cx = e.x + e.w / 2;
  const cy = e.y + e.h / 2;
  const fl = e.flash > 0;
  if (e.type === 'boss') {
    drawBoss(e);
    return;
  }
  if (e.type === 'burrower' && e.under) {
    ctx.fillStyle = '#2a2216';
    ctx.fillRect(Math.round(cx - 6), Math.round(cy - 2), 12, 5);
    ctx.fillStyle = '#5a4a30';
    ctx.fillRect(Math.round(cx - 5), Math.round(cy - 3), 10, 3);
    ctx.fillStyle = '#7a6a4a';
    ctx.fillRect(Math.round(cx - 3 + Math.sin(e.t * 12) * 1), Math.round(cy - 4), 5, 2);
    return;
  }
  if (e.type === 'turret') {
    const X = Math.round(cx);
    const Y = Math.round(cy);
    const f = fl ? '#fff' : null;
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.fillRect(X - 7, Y + 4, 15, 4);
    ctx.fillStyle = f || '#2a2236';
    ctx.fillRect(X - 7, Y - 6, 14, 13);
    ctx.fillStyle = f || '#4a3c5e';
    ctx.fillRect(X - 6, Y - 7, 12, 13);
    ctx.fillStyle = f || '#6a5a80';
    ctx.fillRect(X - 5, Y - 6, 10, 2);
    ctx.fillStyle = ((G.t * 3) | 0) % 2 && !e.sleep ? '#ff3a1a' : '#5a1a10';
    ctx.fillRect(X - 1, Y - 1, 3, 3);
    drawLit(lit(TURRET_GUN, e.ang, 2, 1), X, Y, fl, 2);
    if (!e.sleep) {
      LIT.push({ x: cx, y: cy, r: 26, i: 0.3, c: 'r', ci: 0.12 });
    }
    if (e.hp < e.max) {
      ctx.fillStyle = '#300';
      ctx.fillRect(X - 8, Math.round(e.y - 6), 16, 2);
      ctx.fillStyle = '#e33';
      ctx.fillRect(X - 8, Math.round(e.y - 6), Math.max(0, (16 * e.hp) / e.max), 2);
    }
    return;
  }
  const set = {
    crawler: TOP_CRAWL,
    spitter: TOP_SPIT,
    brute: TOP_BRUTE,
    nest: [NEST],
    bomber: TOP_BOMB,
    carrier: TOP_CARRIER,
    burrower: TOP_BURROW,
  }[e.type];
  const moving = Math.abs(e.vx) + Math.abs(e.vy) > 5;
  const img0 =
    set[
      e.type === 'bomber'
        ? ((e.t * (Math.hypot(P.x - e.x, P.y - e.y) < 70 ? 16 : 6)) | 0) % 2
        : moving
          ? ((e.t * 8) | 0) % set.length
          : 0
    ];
  if (e.type === 'bomber') {
    LIT.push({ x: cx, y: cy, r: 22, i: 0.45, c: 'o', ci: 0.2 });
  }
  if (e.type === 'nest') {
    const s = 1 + Math.sin(e.t * 3) * 0.07;
    ctx.save();
    ctx.translate(Math.round(cx), Math.round(cy));
    ctx.scale(s, 1 / s);
    drawLit(lit(img0, 0), 0, 0, fl, 0);
    ctx.restore();
    LIT.push({ x: cx, y: cy, r: 40, i: 0.45, c: 'p', ci: 0.25 });
  } else {
    drawLit(lit(img0, e.ang), cx, cy, fl);
  }
  if ((e.type === 'brute' || e.type === 'nest' || e.type === 'carrier') && e.hp < e.max) {
    ctx.fillStyle = '#300';
    ctx.fillRect(Math.round(cx - 8), Math.round(e.y - 5), 16, 2);
    ctx.fillStyle = '#e33';
    ctx.fillRect(Math.round(cx - 8), Math.round(e.y - 5), Math.max(0, (16 * e.hp) / e.max), 2);
  }
}

/** Dibuja contornos y sombras de los muros y los bordes y avisos del suelo peligroso. */
function drawEdges(cx, cy) {
  const x0 = Math.floor(cx / TS);
  const x1 = Math.floor((cx + W) / TS);
  const y0 = Math.floor(cy / TS);
  const y1 = Math.floor((cy + H) / TS);
  const pu = 0.5 + 0.5 * Math.sin(G.t * 6);
  const hc = TH.haz[2];
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      if (tx < 0 || ty < 0 || tx >= world.w || ty >= world.h) {
        continue;
      }
      const v = world.t[ty * world.w + tx];
      const X = tx * TS;
      const Y = ty * TS;
      if (v === T.WALL) {
        const up = !solidT(tget(tx, ty - 1));
        const dn = !solidT(tget(tx, ty + 1));
        const lf = !solidT(tget(tx - 1, ty));
        const rt = !solidT(tget(tx + 1, ty));
        ctx.fillStyle = 'rgba(0,0,0,0.5)';
        if (dn) {
          ctx.fillRect(X, Y + 16, 16, 4);
        }
        if (rt) {
          ctx.fillRect(X + 16, Y + (dn ? 0 : 0), 3, 16);
        }
        ctx.fillStyle = '#000';
        if (up) {
          ctx.fillRect(X, Y, 16, 1);
        }
        if (dn) {
          ctx.fillRect(X, Y + 15, 16, 1);
        }
        if (lf) {
          ctx.fillRect(X, Y, 1, 16);
        }
        if (rt) {
          ctx.fillRect(X + 15, Y, 1, 16);
        }
        ctx.fillStyle = TH.rim || 'rgba(255,255,255,0.25)';
        if (up) {
          ctx.fillRect(X + 1, Y + 1, 14, 1);
        }
        if (lf) {
          ctx.fillRect(X + 1, Y + 1, 1, 10);
        }
      } else if (v === T.ACID) {
        ctx.globalAlpha = 0.55 + 0.45 * pu;
        ctx.fillStyle = hc;
        if (tget(tx, ty - 1) !== T.ACID) {
          ctx.fillRect(X, Y, 16, 2);
        }
        if (tget(tx, ty + 1) !== T.ACID) {
          ctx.fillRect(X, Y + 14, 16, 2);
        }
        if (tget(tx - 1, ty) !== T.ACID) {
          ctx.fillRect(X, Y, 2, 16);
        }
        if (tget(tx + 1, ty) !== T.ACID) {
          ctx.fillRect(X + 14, Y, 2, 16);
        }
        ctx.globalAlpha = 1;
        if (hash(tx * 3, ty * 5) < 0.22 && pu > 0.3) {
          const sx = X + 4;
          const sy = Y + 3;
          ctx.fillStyle = '#000';
          ctx.fillRect(sx + 3, sy, 2, 1);
          ctx.fillRect(sx + 2, sy + 1, 4, 2);
          ctx.fillRect(sx + 1, sy + 3, 6, 2);
          ctx.fillRect(sx, sy + 5, 8, 3);
          ctx.fillStyle = '#ffd23a';
          ctx.fillRect(sx + 3, sy + 1, 2, 1);
          ctx.fillRect(sx + 2, sy + 3, 4, 2);
          ctx.fillRect(sx + 1, sy + 5, 6, 2);
          ctx.fillStyle = '#000';
          ctx.fillRect(sx + 3, sy + 3, 2, 2);
          ctx.fillRect(sx + 3, sy + 6, 2, 1);
        }
      }
    }
  }
}

/** Dibuja al jugador y la estela de la esquiva; parpadea mientras es invulnerable. */
function drawPlayer() {
  for (const g of ghosts) {
    ctx.globalAlpha = g.life * 2;
    drawMarine(g.x, g.y, g.a, SPR_M, P.weapon, 0, null, true);
  }
  ctx.globalAlpha = 1;
  if (!P.alive) {
    return;
  }
  if (P.inv > 0.05 && P.dashT <= 0 && ((G.t * 24) | 0) % 2) {
    return;
  }
  const cx = P.x + P.w / 2;
  const cy = P.y + P.h / 2;
  {
    drawMarine(
      cx,
      cy,
      P.aim,
      SPR_M,
      P.weapon,
      P.anim,
      Math.hypot(P.vx, P.vy) > 15 ? Math.atan2(P.vy, P.vx) : null,
      false,
      P.mflash > 0,
    );
  }
}

let lightC = null;

/** Cubre la escena con la oscuridad del ambiente y abre un hueco por cada luz de LIT. */
function drawDarkness(cx, cy) {
  if (!lightC) {
    lightC = liveCanvas(W, H, true);
  } else if (lightC.width !== W || lightC.height !== H) {
    lightC.width = W;
    lightC.height = H;
  }
  const lctx = lightC.getContext('2d');
  lctx.imageSmoothingEnabled = false;
  lctx.globalCompositeOperation = 'source-over';
  lctx.globalAlpha = 1;
  lctx.clearRect(0, 0, W, H);
  lctx.fillStyle = `rgba(2,4,10,${TH.dark})`;
  lctx.fillRect(0, 0, W, H);
  lctx.globalCompositeOperation = 'destination-out';
  for (const l of LIT) {
    lctx.globalAlpha = Math.min(1, l.i);
    lctx.drawImage(LS, l.x - cx - l.r, l.y - cy - l.r, l.r * 2, l.r * 2);
  }
  lctx.globalAlpha = 1;
  touch(lightC);
  ctx.drawImage(lightC, 0, 0);
}

/**
 * Dibuja la escena por orden: suelo, entidades, oscuridad con luces, elementos que brillan, clima y
 * avisos de daño.
 */
export function drawWorld() {
  LIT.length = 0;
  GLOWS.length = 0;
  const sx = (Math.random() - 0.5) * G.shake * 2;
  const sy = (Math.random() - 0.5) * G.shake * 2;
  G.kx = (G.kx || 0) * 0.8;
  G.ky = (G.ky || 0) * 0.8;
  const cx = Math.round(G.camx + sx + G.kx);
  const cy = Math.round(G.camy + sy + G.ky);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.translate(-cx, -cy);
  drawTiles(cx, cy);
  world.decal.render(cx, cy, W, H);
  drawEdges(cx, cy);
  drawExit();
  for (const m of marks) {
    const k = 1 - m.t / m.max;
    const r = Math.round(6 + k * 18);
    ctx.strokeStyle = ((G.t * 12) | 0) % 2 ? m.c : '#ff2020';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(Math.round(m.x), Math.round(m.y), r, 0, 6.283);
    ctx.stroke();
    ctx.fillStyle = m.c;
    ctx.fillRect(Math.round(m.x - 1), Math.round(m.y - 4), 2, 8);
    ctx.fillRect(Math.round(m.x - 4), Math.round(m.y - 1), 8, 2);
    LIT.push({ x: m.x, y: m.y, r: 30, i: 0.4, c: 'r', ci: 0.15 });
  }
  for (const p of pickups) {
    if (p.ttl !== undefined && p.ttl < 3 && ((G.t * 10) | 0) % 2) {
      continue;
    }
    const img = PICK[p.type];
    const bob = Math.round(Math.sin(p.t * 4) * 1.5);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(Math.round(p.x - 4), Math.round(p.y + 3), 8, 2);
    ctx.drawImage(img, Math.round(p.x - img.width / 2), Math.round(p.y - img.height / 2 + bob - 2));
    LIT.push({
      x: p.x,
      y: p.y,
      r: p.type[0] === 'w' ? 28 : 20,
      i: 0.45,
      c: p.type === 'up' || p.type[0] === 'w' ? 'y' : null,
      ci: 0.18,
    });
  }
  for (const c of corpses) {
    ctx.globalAlpha = clamp((c.life / c.max) * 2, 0, 1) * 0.9;
    ctx.save();
    ctx.translate(Math.round(c.x), Math.round(c.y));
    ctx.rotate(c.a);
    ctx.scale(1.1, 0.8);
    ctx.drawImage(c.img, -(c.img.width >> 1), -(c.img.height >> 1));
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  drawObjectives();
  for (const e of enemies) {
    drawEnemy(e);
  }
  for (const n of nades) {
    if (n.z > 0 && !n.mini) {
      ctx.strokeStyle = ((G.t * 12) | 0) % 2 ? '#7dff3a' : '#2a7d14';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(Math.round(n.tx), Math.round(n.ty), 9, 0, 6.283);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.fillRect(Math.round(n.x - 2), Math.round(n.y), 4, 2);
    ctx.save();
    ctx.translate(Math.round(n.x), Math.round(n.y - (n.z || 0)));
    ctx.rotate(n.rot);
    ctx.drawImage(NADE, -2, -2);
    ctx.restore();
    if (n.fuse < 0.6 && ((G.t * 16) | 0) % 2) {
      ctx.fillStyle = '#ff3030';
      ctx.fillRect(Math.round(n.x), Math.round(n.y - (n.z || 0)) - 3, 1, 1);
    }
  }
  drawPlayer();
  for (const p of parts) {
    if (p.glow) {
      continue;
    }
    ctx.globalAlpha = p.fade ? clamp((p.life / p.max) * 1.5, 0, 1) : 1;
    ctx.fillStyle = p.c;
    const s = p.sz;
    ctx.fillRect(Math.round(p.x - s / 2), Math.round(p.y - s / 2), s, s);
  }
  ctx.globalAlpha = 1;
  ctx.restore();
  // luces
  const pcx = P.x + P.w / 2;
  const pcy = P.y + P.h / 2;
  if (P.alive) {
    const z = zf();
    LIT.push({ x: pcx, y: pcy, r: 105 * z, i: 1 });
    const ca = Math.cos(P.aim);
    const sa = Math.sin(P.aim);
    LIT.push({ x: pcx + ca * 45 * z, y: pcy + sa * 45 * z, r: 55 * z, i: 0.7 });
    LIT.push({ x: pcx + ca * 95 * z, y: pcy + sa * 95 * z, r: 60 * z, i: 0.55 });
    if (z > 1.2) {
      LIT.push({ x: pcx + ca * 150 * z, y: pcy + sa * 150 * z, r: 60 * z, i: 0.4 });
    }
  } else {
    LIT.push({ x: pcx, y: pcy, r: 70, i: 0.6 });
  }
  if (P.mflash > 0) {
    const [x, y] = gunPoint(15);
    LIT.push({ x, y, r: 70, i: 0.9, c: 'y', ci: 0.35 });
  }
  for (const f of flashes) {
    const k = f.life / f.max;
    LIT.push({ x: f.x, y: f.y, r: f.r, i: k, c: f.c, ci: 0.6 * k });
  }
  for (let i = 0; i < flames.length; i += 3) {
    const f = flames[i];
    LIT.push({ x: f.x, y: f.y, r: 30, i: 0.45, c: 'o', ci: 0.07 });
  }
  for (const b of bullets) {
    LIT.push({ x: b.x, y: b.y, r: 14, i: 0.35 });
  }
  for (const q of eproj) {
    LIT.push({ x: q.x, y: q.y, r: 20, i: 0.5, c: q.gl || (q.c === 't' ? 'o' : 'g'), ci: 0.2 });
  }
  drawDarkness(cx, cy);
  ctx.globalCompositeOperation = 'lighter';
  for (const l of LIT) {
    if (!l.c) {
      continue;
    }
    ctx.globalAlpha = Math.min(1, l.ci || 0.2);
    ctx.drawImage(GL[l.c], l.x - cx - l.r, l.y - cy - l.r, l.r * 2, l.r * 2);
  }
  ctx.globalAlpha = 1;
  // pasada emisiva
  ctx.save();
  ctx.translate(-cx, -cy);
  ctx.globalAlpha = 0.55;
  for (let i = 0; i < GLOWS.length; i += 3) {
    ctx.drawImage(GLOWS[i], GLOWS[i + 1], GLOWS[i + 2]);
  }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = '#fff3a0';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (const b of bullets) {
    const k = b.kind === 'pellet' ? 0.01 : 0.016;
    ctx.moveTo(b.x - b.vx * k, b.y - b.vy * k);
    ctx.lineTo(b.x, b.y);
  }
  ctx.stroke();
  for (const f of flames) {
    const k = 1 - f.life / f.max;
    const s = Math.round(2 + k * 7);
    ctx.fillStyle = k < 0.15 ? '#fff6c0' : k < 0.4 ? '#ffc040' : k < 0.7 ? '#ff6a1a' : '#a02010';
    ctx.globalAlpha = k < 0.7 ? 0.9 : 0.5;
    ctx.fillRect(Math.round(f.x - s / 2), Math.round(f.y - s / 2), s, s);
  }
  ctx.globalAlpha = 1;
  for (const q of eproj) {
    ctx.fillStyle = q.c1 || (q.c === 't' ? '#ff6a1a' : '#3fae1a');
    ctx.fillRect(Math.round(q.x - 2), Math.round(q.y - 2), 4, 4);
    ctx.fillStyle = q.c2 || (q.c === 't' ? '#ffe0a0' : '#d0ff9a');
    ctx.fillRect(Math.round(q.x - 1), Math.round(q.y - 1), 2, 2);
  }
  for (const p of parts) {
    if (!p.glow) {
      continue;
    }
    ctx.globalAlpha = clamp((p.life / p.max) * 1.4, 0, 1);
    ctx.fillStyle = p.c;
    const s = p.sz;
    ctx.fillRect(Math.round(p.x - s / 2), Math.round(p.y - s / 2), s, s);
  }
  ctx.globalAlpha = 1;
  if (P.alive && P.mflash > 0 && P.weapon === 0) {
    const [mx, my] = gunPoint(16);
    ctx.fillStyle = '#fff6c0';
    ctx.fillRect(Math.round(mx - 2), Math.round(my - 2), 4, 4);
    ctx.fillStyle = '#ffc040';
    ctx.fillRect(Math.round(mx - 4), Math.round(my), 8, 1);
    ctx.fillRect(Math.round(mx), Math.round(my - 4), 1, 8);
  }
  ctx.restore();
  ctx.globalCompositeOperation = 'source-over';
  drawAmbient(cx, cy);
  for (const p of popups) {
    ctx.globalAlpha = clamp(p.life * 2, 0, 1);
    text(p.txt, p.x - cx, p.y - cy, p.c, 1, 'center');
  }
  ctx.globalAlpha = 1;
  if (G.slow > 0.15) {
    ctx.fillStyle = `rgba(255,240,200,${Math.min(0.08, G.slow * 0.06)})`;
    ctx.fillRect(0, 0, W, H);
  }
  if (G.hurtFlash > 0) {
    ctx.fillStyle = `rgba(255,0,0,${G.hurtFlash})`;
    ctx.fillRect(0, 0, W, H);
  }
  if (P.alive && P.hp < 30) {
    const a = 0.12 + Math.sin(G.t * 6) * 0.08;
    ctx.fillStyle = `rgba(200,0,0,${a})`;
    ctx.fillRect(0, 0, W, 4);
    ctx.fillRect(0, H - 4, W, 4);
    ctx.fillRect(0, 0, 4, H);
    ctx.fillRect(W - 4, 0, 4, H);
  }
}
