import { TH } from './ambientes.js';
import { TCH, TOUCH, drawTouch, mouse } from './entrada.js';
import { DF, G, P, enemies, world } from './estado.js';
import { text } from './fuente.js';
import { COMBO_T, comboMul, pk } from './habilidades.js';
import { ctx } from './lapiz.js';
import { drawMinimap } from './minimapa.js';
import { objText } from './objetivos.js';
import { NADE, WPN } from './sprites.js';
import { clamp } from './util.js';
import { H, TS, W } from './vista.js';

/** Avance hacia la salida, de 0 a 1. */
function progress() {
  const e = world.exit;
  const s = (world.h - 4) * TS;
  return clamp(1 - (P.y - e.y) / (s - e.y), 0, 1);
}

/** Dibuja el marcador: vida, granadas, arma, puntos, jefe, objetivo y mensajes. */
export function drawHUD() {
  text('HP', 5, 5, '#9fdf8f');
  ctx.fillStyle = '#1a0505';
  ctx.fillRect(17, 5, 66, 7);
  for (let i = 0; i < 16; i++) {
    const on = P.hp / P.max > i / 16;
    ctx.fillStyle = on ? (P.hp < 30 ? (((G.t * 6) | 0) % 2 ? '#ff3a3a' : '#a01010') : '#e8402a') : '#3a0e0e';
    ctx.fillRect(18 + i * 4, 6, 3, 5);
  }
  text('GR', 5, 15, '#9fdf8f');
  for (let i = 0; i < P.nades; i++) {
    ctx.drawImage(NADE, 18 + i * 6, 15);
  }
  {
    const r = clamp(1 - P.dashCd / 0.85, 0, 1);
    text('ESQ', 5, 24, r >= 1 ? '#7fe6ff' : '#4a6a7a');
    ctx.fillStyle = '#0a2030';
    ctx.fillRect(18, 25, 30, 3);
    ctx.fillStyle = r >= 1 ? '#7fe6ff' : '#3a7a9a';
    ctx.fillRect(18, 25, Math.round(30 * r), 3);
  }
  drawMinimap();
  const y0 = H - 21;
  const w = P.weapon;
  const wc = WPN[w].c;
  ctx.fillStyle = 'rgba(0,12,0,0.6)';
  ctx.fillRect(3, y0 - 3, 128, 21);
  ctx.fillStyle = '#1d3a1d';
  ctx.fillRect(3, y0 - 3, 128, 1);
  text(w + 1 + ' ' + WPN[w].n + (w === 0 ? ' MK' + P.lvl : ''), 5, y0, wc);
  if (w === 0) {
    if (P.reload > 0) {
      text('RECARGA', 128, y0, ((G.t * 8) | 0) % 2 ? '#ff5a3a' : '#7a2a1a', 1, 'right');
    } else {
      text(P.mag + '/' + P.magMax, 128, y0, P.mag < 10 ? '#ff5a3a' : wc, 1, 'right');
    }
  } else if (w === 2) {
    text('' + P.ammo[w], 128, y0, P.ammo[w] < 3 ? '#ff5a3a' : wc, 1, 'right');
  }
  for (let i = 0; i < WPN.length; i++) {
    const x = 5 + i * 11;
    const own = P.has[i];
    const sel = i === w;
    ctx.fillStyle = sel ? WPN[i].c : own ? '#2a3a2a' : '#111';
    ctx.fillRect(x, y0 + 8, 9, 8);
    ctx.fillStyle = sel ? '#000' : own ? '#0a140a' : '#080808';
    ctx.fillRect(x + 1, y0 + 9, 7, 6);
    text('' + (i + 1), x + 3, y0 + 9, sel ? WPN[i].c : own ? '#8aa08a' : '#333', 1, 'left', null);
  }
  text('FUEL', 62, y0 + 10, '#7a5a2a');
  ctx.fillStyle = '#2a1500';
  ctx.fillRect(80, y0 + 10, 48, 5);
  ctx.fillStyle = P.fuel < 20 ? '#ff3a1a' : '#ff9a2a';
  ctx.fillRect(80, y0 + 10, Math.round((48 * P.fuel) / 100), 5);
  text('CR ' + G.cred, 5, 32, '#5aa0ff');
  if (G.combo >= 2) {
    const m = comboMul();
    const c = m >= 3 ? '#ff5a3a' : m >= 2 ? '#ff9a2a' : m > 1 ? '#ffd23a' : '#c8d0c0';
    text('RACHA ' + G.combo, 5, 42, c);
    if (m > 1) {
      text('X' + m, 5, 50, c, 2);
    }
    ctx.fillStyle = '#2a2010';
    ctx.fillRect(5, m > 1 ? 62 : 49, 44, 2);
    ctx.fillStyle = c;
    ctx.fillRect(5, m > 1 ? 62 : 49, Math.round(44 * clamp(G.comboT / COMBO_T, 0, 1)), 2);
  }
  if (pk('escudo')) {
    text('ESC', 54, 24, P.shT <= 0 ? '#5aa0ff' : '#33485a');
  }
  text(String(G.score).padStart(7, '0'), W - 5, 5, '#fff', 1, 'right');
  text('REC ' + G.hi, W - 5, 13, '#7a8a7a', 1, 'right');
  text(DF.n, W - 5, 21, DF.c, 1, 'right');
  if (G.hazWarn > 0 && P.alive) {
    G.hazWarn -= 1 / 60;
    text(
      '¡' + TH.hazN + '! SAL DE AHI',
      W / 2,
      H - 44,
      ((G.t * 8) | 0) % 2 ? '#ff3a3a' : TH.haz[2],
      1,
      'center',
    );
  }
  text('SECTOR ' + G.sector + ' - ' + TH.name, W / 2, 4, TH.hud, 1, 'center');
  if (G.boss && !G.boss.dead) {
    const b = G.boss;
    text(b.B.n, W / 2, 19, b.B.col[2], 1, 'center');
    ctx.fillStyle = '#200';
    ctx.fillRect(W / 2 - 80, 26, 160, 5);
    ctx.fillStyle = b.B.col[1];
    ctx.fillRect(W / 2 - 80, 26, Math.round((160 * Math.max(0, b.hp)) / b.max), 5);
    ctx.fillStyle = '#fff';
    ctx.fillRect(W / 2 - 80, 26, Math.round((160 * Math.max(0, b.hp)) / b.max), 1);
  }
  {
    const ot = objText();
    if (ot) {
      text(ot[0], W / 2, G.boss && !G.boss.dead ? 35 : 19, ot[1], 1, 'center');
    }
  }
  ctx.fillStyle = '#0a2a30';
  ctx.fillRect(W / 2 - 50, 12, 100, 3);
  ctx.fillStyle = '#7fe6ff';
  ctx.fillRect(W / 2 - 50, 12, Math.round(100 * progress()), 3);
  if (G.msgT > 0 && G.state === 'play') {
    const c = ((G.t * 4) | 0) % 2 ? '#ffd23a' : '#fff6c0';
    text(G.msg, W / 2, 52, c, 3, 'center');
    if (G.sub) {
      text(G.sub, W / 2, 74, TH.hud, 1, 'center');
    }
    if (G.sub2) {
      text(G.sub2, W / 2, 84, '#e8f0d0', 1, 'center');
    }
  }
  if (TOUCH && G.state === 'play') {
    drawTouch();
  }
}

/**
 * Flechas rojas hacia enemigos cercanos fuera de la pantalla y arco que indica de dónde vino el último
 * golpe.
 * @param q Escala según el ancho de la vista.
 */
function drawThreats(q) {
  const px = P.x + P.w / 2;
  const py = P.y + P.h / 2;
  const x0 = G.camx;
  const y0 = G.camy;
  const far = [];
  for (const e of enemies) {
    if (e.dead || e.sleep || e.type === 'nest' || e.type === 'boss') {
      continue;
    }
    const x = e.x + e.w / 2;
    const y = e.y + e.h / 2;
    if (x >= x0 && x <= x0 + W && y >= y0 && y <= y0 + H) {
      continue;
    }
    const out = Math.max(x0 - x, x - x0 - W, y0 - y, y - y0 - H);
    if (out < 110) {
      far.push([out, x - x0, y - y0]);
    }
  }
  far.sort((a, b) => a[0] - b[0]);
  for (const [out, x, y] of far.slice(0, 6)) {
    const m = 5 * q;
    const ax = clamp(x, m, W - m);
    const ay = clamp(y, m, H - m);
    const a = Math.atan2(y - ay, x - ax);
    const l = (6 - out / 40) * q;
    ctx.globalAlpha = 0.9 - out / 180;
    ctx.fillStyle = '#ff3a2a';
    ctx.beginPath();
    ctx.moveTo(ax + Math.cos(a) * l * 0.7, ay + Math.sin(a) * l * 0.7);
    ctx.lineTo(ax + Math.cos(a + 2.3) * l, ay + Math.sin(a + 2.3) * l);
    ctx.lineTo(ax + Math.cos(a - 2.3) * l, ay + Math.sin(a - 2.3) * l);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  if (G.hitT > 0 && P.alive) {
    ctx.globalAlpha = Math.min(1, G.hitT * 1.6);
    ctx.strokeStyle = '#ff2a1a';
    ctx.lineWidth = 3 * q;
    ctx.beginPath();
    ctx.arc(px - x0, py - y0, 26 * q, G.hitA - 0.45, G.hitA + 0.45);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.lineWidth = 1;
  }
}

/** Dibuja lo que va pegado a la escena: avisos de amenaza, flecha de salida y mira. */
export function drawSceneHUD() {
  if (G.state === 'play') {
    drawThreats(W / 384);
  }
  const q = W / 384;
  const e = world.exit;
  const ex = e.x + e.w / 2 - G.camx;
  const ey = e.y + e.h / 2 - G.camy;
  if (G.state === 'play' && (ex < 0 || ex > W || ey < 0 || ey > H)) {
    const ax = clamp(ex, 16, W - 44 * q);
    const ay = clamp(ey, 46 * q, H - 30 * q);
    const a = Math.atan2(ey - ay, ex - ax);
    ctx.fillStyle = ((G.t * 3) | 0) % 2 ? '#6dff4a' : '#2a7d14';
    ctx.beginPath();
    ctx.moveTo(ax + Math.cos(a) * 7, ay + Math.sin(a) * 7);
    ctx.lineTo(ax + Math.cos(a + 2.4) * 5, ay + Math.sin(a + 2.4) * 5);
    ctx.lineTo(ax + Math.cos(a - 2.4) * 5, ay + Math.sin(a - 2.4) * 5);
    ctx.fill();
    text('SALIDA', ax, ay + 7, '#6dff4a', 1, 'center');
  }
  if (G.state === 'play' && P.alive && !(TOUCH && !TCH.fire)) {
    const mx = Math.round(mouse.x);
    const my = Math.round(mouse.y);
    const g = P.mflash > 0 ? 4 : 3;
    ctx.fillStyle = P.weapon ? WPN[P.weapon].c : '#7dff3a';
    ctx.fillRect(mx - g - 3, my, 3, 1);
    ctx.fillRect(mx + g + 1, my, 3, 1);
    ctx.fillRect(mx, my - g - 3, 1, 3);
    ctx.fillRect(mx, my + g + 1, 1, 3);
    ctx.fillRect(mx, my, 1, 1);
  }
}
