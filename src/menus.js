import { TH } from './ambientes.js';
import { AU } from './audio.js';
import { TOUCH } from './entrada.js';
import { DF, DFi, DIFFS, G, P } from './estado.js';
import { text } from './fuente.js';
import { saveText } from './guardado.js';
import { PERKS } from './habilidades.js';
import { drawLB } from './iniciales.js';
import { ctx } from './lapiz.js';
import { hash } from './util.js';
import { CRT, H, W, ZI, ZOOMS, fullRect, vmx, vmy } from './vista.js';

/** Dibuja el texto de la transición. */
export function drawTransText() {
  const t = G.transT;
  if (t > 0.3 && t < 1.5) {
    text(G.transSw ? 'SECTOR ' + G.sector : 'EXTRACCION EN CURSO', W / 2, H / 2 - 14, '#7dff3a', 2, 'center');
    if (G.transSw) {
      text(TH.name, W / 2, H / 2 + 2, TH.hud, 1, 'center');
    }
    text('BONUS DE SECTOR +' + G.bonus, W / 2, H / 2 + 14, '#ffd23a', 1, 'center');
  }
}

const STARS = Array.from({ length: 110 }, () => ({ x: Math.random(), y: Math.random(), z: Math.random() }));

const SHIPS = [
  { x: 60, y: 40, s: 1 },
  { x: 300, y: 70, s: 0.7 },
  { x: 200, y: 20, s: 0.5 },
];

/** Dibuja el fondo del título: estrellas, la Tierra y naves. */
export function drawTitleBG() {
  ctx.fillStyle = '#03030a';
  ctx.fillRect(0, 0, W, H);
  for (const s of STARS) {
    s.x -= (s.z * 8) / 60 / W;
    if (s.x < 0) {
      s.x += 1;
    }
    ctx.fillStyle = s.z > 0.7 ? '#fff' : s.z > 0.4 ? '#99a' : '#446';
    ctx.fillRect((s.x * W) | 0, (s.y * H) | 0, 1, 1);
  }
  ctx.fillStyle = '#0d2a5a';
  ctx.beginPath();
  ctx.arc(W / 2, H + 260, 330, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1d4a26';
  for (let i = 0; i < 9; i++) {
    const x = ((hash(i, 1) * W + G.t * 4) % (W + 80)) - 40;
    const y = H - 70 + hash(i, 2) * 70;
    const w = (30 + hash(i, 3) * 50) | 0;
    const h = (8 + hash(i, 4) * 12) | 0;
    // fila a fila, sin salirse del disco
    for (let r = y | 0; r < (y | 0) + h; r++) {
      const half = Math.sqrt(Math.max(0, 330 ** 2 - (H + 260 - r) ** 2));
      const x0 = Math.max(x | 0, W / 2 - half);
      ctx.fillRect(x0, r, Math.min((x | 0) + w, W / 2 + half) - x0, 1);
    }
  }
  ctx.strokeStyle = '#4f8fff';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(W / 2, H + 260, 330, Math.PI * 1.2, Math.PI * 1.8);
  ctx.stroke();
  for (const s of SHIPS) {
    const x = Math.round((s.x * W) / 384 + Math.sin(G.t * 0.6 + s.y) * 20);
    const y = Math.round(s.y + Math.sin(G.t * 1.3 + s.x) * 4);
    const w = Math.round(30 * s.s);
    ctx.fillStyle = 'rgba(109,255,74,0.08)';
    ctx.beginPath();
    ctx.moveTo(x - w / 4, y + 3);
    ctx.lineTo(x + w / 4, y + 3);
    ctx.lineTo(x + w * 0.9, H);
    ctx.lineTo(x - w * 0.9, H);
    ctx.fill();
    ctx.fillStyle = '#3a1650';
    ctx.fillRect((x - w / 2) | 0, y, w, Math.max(2, (4 * s.s) | 0));
    ctx.fillStyle = '#8c3fb8';
    ctx.fillRect((x - w / 4) | 0, y - Math.max(2, (4 * s.s) | 0), (w / 2) | 0, Math.max(2, (4 * s.s) | 0));
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = (((G.t * 6) | 0) + i) % 4 === 0 ? '#7dff3a' : '#2a7d14';
      ctx.fillRect((x - w / 2 + 3 + (i * (w - 6)) / 3) | 0, y + 1, 1, 1);
    }
  }
}

/** Indica si el ratón está sobre el botón de partida nueva. */
export const inNew = () => {
  const r = G.newRect;
  const x = vmx();
  const y = vmy();
  return !!(G.save && r && x >= r[0] && x < r[0] + r[2] && y >= r[1] - 3 && y < r[1] + r[3] + 3);
};

/** Dibuja los botones de continuar y de partida nueva. */
function drawContinue(y) {
  const a = (TOUCH ? '' : 'ENTER: ') + saveText();
  const b = (TOUCH ? '' : 'R: ') + 'PARTIDA NUEVA';
  const wa = a.length * 4 + 9;
  const wb = b.length * 4 + 9;
  const x = Math.round((W - wa - wb - 8) / 2);
  const on = ((G.t * 2) | 0) % 2;
  ctx.fillStyle = on ? '#7dff3a' : '#3a7a1a';
  ctx.fillRect(x, y, wa, 11);
  ctx.fillStyle = '#061006';
  ctx.fillRect(x + 1, y + 1, wa - 2, 9);
  text(a, x + 5, y + 3, '#7dff3a');
  const xb = x + wa + 8;
  ctx.fillStyle = '#555';
  ctx.fillRect(xb, y, wb, 11);
  ctx.fillStyle = '#0a0a0a';
  ctx.fillRect(xb + 1, y + 1, wb - 2, 9);
  text(b, xb + 5, y + 3, '#aaa');
  G.newRect = [xb, y, wb, 11];
}

/** Dibuja el título, los controles o récords, la dificultad y el filtro CRT. */
export function drawTitle() {
  text('XENO', W / 2, 26, '#7dff3a', 7, 'center', '#0a3a0a');
  text('MARINE', W / 2, 66, '#e8f0d0', 4, 'center', '#333');
  text('DEFENSA DE LA TIERRA', W / 2, 90, '#ffd23a', 1, 'center');
  const L = TOUCH
    ? [
        ['IZQUIERDA', 'MOVERSE'],
        ['DERECHA', 'APUNTAR Y DISPARAR'],
        ['ESQ', 'ESQUIVA'],
        ['GRN', 'GRANADA'],
        ['ARM', 'CAMBIAR ARMA'],
        ['II / Z', 'PAUSA / ZOOM'],
      ]
    : [
        ['WASD', 'MOVERSE'],
        ['RATON + CLIC', 'APUNTAR Y DISPARAR'],
        ['J / ENTER', 'DISPARAR AL DE DELANTE'],
        ['FLECHAS', 'ELEGIR HACIA DONDE DISPARAR'],
        ['ESPACIO / CLIC DER', 'GRANADA'],
        ['SHIFT', 'ESQUIVA'],
        ['1-3 Q / R', 'ARMA / RECARGAR'],
        ['P / M / N', 'PAUSA / SONIDO / MAPA'],
        ['Z', 'ZOOM DEL JUEGO: ' + ZOOMS[ZI][2]],
        ['C', 'FILTRO CRT: ' + CRT],
        ['MANDO', 'COMPATIBLE'],
      ];
  if (((G.t / 7) | 0) % 2 === 0 || !G.lb.length) {
    L.forEach((l, i) => {
      text(l[0], W / 2 - 6, 96 + i * 6, '#7fe6ff', 1, 'right');
      text(l[1], W / 2 + 6, 96 + i * 6, '#c8d0c0', 1, 'left');
    });
  } else {
    drawLB(W / 2, 99, 6, -1);
  }
  G.diffRects = [];
  const dy = 172;
  text('DIFICULTAD', W / 2, dy - 8, '#9a9a9a', 1, 'center');
  DIFFS.forEach((d, i) => {
    const x = W / 2 - 84 + i * 56;
    const sel = i === DFi;
    ctx.fillStyle = sel ? d.c : '#222';
    ctx.fillRect(x, dy - 1, 52, 11);
    ctx.fillStyle = sel ? '#000' : '#111';
    ctx.fillRect(x + 1, dy, 50, 9);
    text(d.n, x + 26, dy + 2, sel ? d.c : '#777', 1, 'center');
    G.diffRects.push([x, dy - 1, 52, 11]);
  });
  text(DF.d, W / 2, dy + 13, DF.c, 1, 'center');
  G.crtRects = [];
  text('CRT', W / 2 - 46, dy + 23, '#9a9a9a', 1, 'right');
  for (let i = 0; i < 6; i++) {
    const x = W / 2 - 42 + i * 15;
    const sel = i === CRT;
    ctx.fillStyle = sel ? '#7fe6ff' : '#222';
    ctx.fillRect(x, dy + 20, 13, 11);
    ctx.fillStyle = sel ? '#000' : '#111';
    ctx.fillRect(x + 1, dy + 21, 11, 9);
    text('' + i, x + 5, dy + 23, sel ? '#7fe6ff' : '#777');
    G.crtRects.push([x, dy + 20, 13, 11]);
  }
  if (G.save) {
    drawContinue(H - 12);
  } else if (((G.t * 2) | 0) % 2) {
    text(TOUCH ? 'TOCA PARA DESPLEGAR' : 'CLIC / ENTER PARA DESPLEGAR', W / 2, H - 8, '#fff', 1, 'center');
  }
  text('RECORD ' + DF.n + ' ' + G.hi, W / 2, 12, '#9aaa9a', 1, 'center');
}

/** Dibuja la pantalla de muerte. */
export function drawDead() {
  const a = Math.min(1, G.deadT * 1.5);
  ctx.fillStyle = `rgba(0,0,0,${0.75 * a})`;
  fullRect();
  text('CAIDO EN COMBATE', W / 2, 18, '#ff3a3a', 3, 'center');
  text(
    'SECTOR ' + G.sector + '   BAJAS ' + G.kills + '   RACHA ' + G.comboMax + '   PUNTOS ' + G.score,
    W / 2,
    42,
    '#e8f0d0',
    1,
    'center',
  );
  if (G.newHi && ((G.t * 3) | 0) % 2) {
    text('¡NUEVO RECORD!', W / 2, 52, '#7dff3a', 1, 'center');
  }
  drawLB(W / 2, 64, 10, G.lbHi);
  if (G.save) {
    if (G.deadT > 1.2) {
      drawContinue(H - 22);
      if (!TOUCH) {
        text('ESC: MENU', W / 2, H - 7, '#7a8a7a', 1, 'center');
      }
    }
  } else if (G.deadT > 1.2 && ((G.t * 2) | 0) % 2) {
    text(
      TOUCH ? 'TOCA PARA VOLVER AL FRENTE' : 'CLIC: VOLVER AL FRENTE   ESC: MENU',
      W / 2,
      H - 12,
      '#fff',
      1,
      'center',
    );
  }
}

/** Dibuja la pausa y las habilidades conseguidas. */
export function drawPause() {
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  fullRect();
  text('PAUSA', W / 2, 70, '#7fe6ff', 4, 'center');
  text(TOUCH ? 'TOCA PARA CONTINUAR' : 'P / ESC PARA CONTINUAR', W / 2, 110, '#fff', 1, 'center');
  text('M SONIDO: ' + (AU.on ? 'SI' : 'NO'), W / 2, 122, '#c8d0c0', 1, 'center');
  text('Z ZOOM DEL JUEGO: ' + ZOOMS[ZI][2], W / 2, 132, '#c8d0c0', 1, 'center');
  text('C FILTRO CRT: ' + CRT + ' DE 5', W / 2, 142, '#c8d0c0', 1, 'center');
  Object.keys(P.pk).forEach((id, i) =>
    text(
      PERKS[id].n + (PERKS[id].max > 1 ? ' ' + P.pk[id] : ''),
      W / 2 + (i % 2 ? 6 : -6),
      156 + (i >> 1) * 8,
      PERKS[id].c,
      1,
      i % 2 ? 'left' : 'right',
    ),
  );
}

/** Aviso de que el móvil está en vertical. */
export function drawRotate() {
  ctx.fillStyle = 'rgba(0,0,0,0.85)';
  fullRect();
  text('GIRA EL MOVIL', W / 2, H / 2 - 10, '#ffd23a', 3, 'center');
  text('SE JUEGA EN HORIZONTAL', W / 2, H / 2 + 14, '#c8d0c0', 1, 'center');
}
