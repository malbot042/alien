import { padKeys } from './apuntado.js';
import { SFX } from './audio.js';
import { TOUCH, pressed } from './entrada.js';
import { DF, G } from './estado.js';
import { text } from './fuente.js';
import { confirmIni } from './guardado.js';
import { ctx } from './lapiz.js';
import { H, W, fullRect, vmx, vmy } from './vista.js';

const INI_CH = 'ABCDEFGHIJKLMNÑOPQRSTUVWXYZ0123456789-';

/** Posición de las tres casillas de iniciales. */
function iniBoxes() {
  return [0, 1, 2].map((i) => ({ x: 192 - 30 + i * 22, y: 96 }));
}

/** Entrada de la pantalla de iniciales: teclado, mando, ratón y táctil. */
export function updateInitials() {
  const mouse = { x: vmx(), y: vmy() };
  const W = 384;
  const ch = (d) => {
    const i = INI_CH.indexOf(G.ini[G.iniPos]);
    G.ini[G.iniPos] = INI_CH[(i + d + INI_CH.length) % INI_CH.length];
    SFX.sw();
  };
  if (pressed['arrowup'] || pressed['padu']) {
    ch(1);
  }
  if (pressed['arrowdown'] || pressed['padd']) {
    ch(-1);
  }
  if (pressed['arrowleft'] || pressed['padl']) {
    G.iniPos = Math.max(0, G.iniPos - 1);
  }
  if (pressed['arrowright'] || pressed['padr']) {
    G.iniPos = Math.min(2, G.iniPos + 1);
  }
  if (pressed['backspace']) {
    G.iniPos = Math.max(0, G.iniPos - 1);
  }
  for (const k in pressed) {
    if (!padKeys[k] && k.length === 1 && /[a-zñ0-9-]/.test(k)) {
      G.ini[G.iniPos] = k.toUpperCase();
      G.iniPos = Math.min(2, G.iniPos + 1);
      SFX.sw();
    }
  }
  if (pressed['lmb']) {
    const bx = iniBoxes();
    bx.forEach((b, i) => {
      if (Math.abs(mouse.x - (b.x + 8)) < 10) {
        if (mouse.y > b.y - 18 && mouse.y < b.y - 2) {
          G.iniPos = i;
          ch(1);
        } else if (mouse.y > b.y + 16 && mouse.y < b.y + 32) {
          G.iniPos = i;
          ch(-1);
        } else if (mouse.y >= b.y - 2 && mouse.y <= b.y + 16) {
          G.iniPos = i;
        }
      }
    });
    if (mouse.x > W / 2 - 24 && mouse.x < W / 2 + 24 && mouse.y > 140 && mouse.y < 156) {
      confirmIni();
    }
  }
  if (pressed['enter'] || pressed[' '] || pressed['pada']) {
    confirmIni();
  }
}

/** Dibuja la pantalla de iniciales. */
export function drawInitials() {
  ctx.fillStyle = 'rgba(0,0,0,0.8)';
  fullRect();
  text('¡NUEVO RECORD!', W / 2, 26, ((G.t * 4) | 0) % 2 ? '#7dff3a' : '#ffd23a', 3, 'center');
  text('PUNTUACION ' + G.score + '   SECTOR ' + G.sector + '   ' + DF.n, W / 2, 52, '#e8f0d0', 1, 'center');
  text('INTRODUCE TUS INICIALES', W / 2, 66, '#7fe6ff', 1, 'center');
  iniBoxes().forEach((b, i) => {
    const sel = i === G.iniPos;
    ctx.fillStyle = sel ? '#7dff3a' : '#2a3a2a';
    ctx.fillRect(b.x - 2, b.y - 2, 20, 20);
    ctx.fillStyle = '#000';
    ctx.fillRect(b.x - 1, b.y - 1, 18, 18);
    text(G.ini[i], b.x + 3, b.y + 2, sel ? '#7dff3a' : '#c8d0c0', 3, 'left');
    text('+', b.x + 8, b.y - 12, sel ? '#ffd23a' : '#556', 1, 'center');
    text('-', b.x + 8, b.y + 22, sel ? '#ffd23a' : '#556', 1, 'center');
  });
  ctx.fillStyle = '#1d3a1d';
  ctx.fillRect(W / 2 - 24, 140, 48, 16);
  ctx.fillStyle = '#7dff3a';
  ctx.fillRect(W / 2 - 24, 140, 48, 1);
  text('OK', W / 2, 145, '#7dff3a', 1, 'center');
  text(
    TOUCH ? 'TOCA + / - Y LUEGO OK' : 'ESCRIBE O USA LAS FLECHAS. ENTER PARA CONFIRMAR',
    W / 2,
    H - 16,
    '#7a8a7a',
    1,
    'center',
  );
}

/**
 * Dibuja la tabla de récords.
 * @param n Cuántas filas.
 * @param hl Fila que parpadea, o -1.
 */
export function drawLB(x, y, n, hl) {
  text('RECORDS - ' + DF.n, x, y, DF.c, 1, 'center');
  if (!G.lb.length) {
    text('SIN RECORDS TODAVIA', x, y + 12, '#556', 1, 'center');
    return;
  }
  G.lb.slice(0, n).forEach((r, i) => {
    const yy = y + 11 + i * 8;
    const c = i === hl ? (((G.t * 6) | 0) % 2 ? '#7dff3a' : '#fff') : i === 0 ? '#ffd23a' : '#a8c0a8';
    text((i + 1 + '.').padStart(3, ' '), x - 70, yy, c);
    text(r.n, x - 50, yy, c);
    text('S' + r.sec, x - 14, yy, c);
    text(String(r.s).padStart(7, '0'), x + 70, yy, c, 1, 'right');
  });
}
