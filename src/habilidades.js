import { aimMode } from './apuntado.js';
import { SFX } from './audio.js';
import { popup } from './efectos.js';
import { TOUCH, pressed } from './entrada.js';
import { G, P } from './estado.js';
import { text } from './fuente.js';
import { saveRun } from './guardado.js';
import { ctx } from './lapiz.js';
import { W, fullRect, vmx, vmy } from './vista.js';

// Al acabar cada sector se elige una de tres. P.pk guarda el nivel de cada una.
// n nombre, d descripción, max nivel máximo, c color.
export const PERKS = {
  rebote: { n: 'BALAS REBOTADORAS', d: 'TUS BALAS REBOTAN UNA VEZ MAS EN LOS MUROS', max: 2, c: '#9af0ff' },
  perfora: { n: 'PERFORANTES', d: 'TUS BALAS ATRAVIESAN UN ENEMIGO MAS', max: 2, c: '#ffe9a0' },
  critico: { n: 'TIRO CRITICO', d: '+12% DE PROBABILIDAD DE HACER DAÑO TRIPLE', max: 3, c: '#ffd23a' },
  incendio: { n: 'INCENDIARIAS', d: '+20% DE PROBABILIDAD DE QUEMAR AL ENEMIGO', max: 2, c: '#ff9a2a' },
  fuego: { n: 'ESQUIVA ARDIENTE', d: 'AL ESQUIVAR DEJAS UN RASTRO DE FUEGO', max: 1, c: '#ff6a1a' },
  reflejos: { n: 'REFLEJOS', d: 'LA ESQUIVA SE RECARGA UN 25% ANTES', max: 2, c: '#7fe6ff' },
  racimo: { n: 'RACIMO', d: 'LAS GRANADAS SUELTAN TRES CARGAS MAS', max: 1, c: '#7dff3a' },
  carga: { n: 'CARGA EXTRA', d: 'LAS GRANADAS ALCANZAN UN 25% MAS', max: 2, c: '#ff5a3a' },
  sangre: { n: 'SED DE SANGRE', d: 'CADA 8 BAJAS RECUPERAS 5 DE VIDA', max: 3, c: '#ff6a6a' },
  escudo: { n: 'ESCUDO', d: 'ABSORBE UN GOLPE CADA 14 SEGUNDOS', max: 2, c: '#5aa0ff' },
  manos: { n: 'MANOS RAPIDAS', d: 'RECARGAS LA AMETRALLADORA UN 30% ANTES', max: 2, c: '#c8d0c0' },
  iman: { n: 'IMAN', d: 'LOS OBJETOS CERCANOS VIENEN HACIA TI', max: 1, c: '#c77dff' },
};

/** Nivel que tiene el jugador en una habilidad; 0 si no la tiene. */
export const pk = (id) => P.pk[id] || 0;

/**
 * Sortea hasta tres habilidades que no estén al máximo.
 * @returns false si ya no queda ninguna.
 */
export function offerPerks() {
  const ids = Object.keys(PERKS).filter((id) => pk(id) < PERKS[id].max);
  const out = [];
  while (out.length < 3 && ids.length) {
    out.push(ids.splice((Math.random() * ids.length) | 0, 1)[0]);
  }
  G.perkOpts = out;
  G.perkSel = 0;
  G.perkT = 0;
  return out.length > 0;
}

/** Aplica la habilidad elegida, pasa a la armería y guarda. */
function takePerk(i) {
  const id = G.perkOpts[i];
  P.pk[id] = pk(id) + 1;
  SFX.buy();
  G.state = 'shop';
  G.shopSel = 0;
  G.shopMsg = 'NUEVA HABILIDAD: ' + PERKS[id].n;
  saveRun('shop');
}

const PCW = 84;

/** X de la tarjeta de habilidad número i. */
const pcx0 = (i) => 192 - G.perkOpts.length * 45 + 3 + i * 90;

/** Entrada de la pantalla de elegir habilidad. */
export function updatePerk(dt) {
  G.perkT += dt;
  const n = G.perkOpts.length;
  const mx = vmx();
  const my = vmy();
  if (pressed['a'] || pressed['arrowleft'] || pressed['padl']) {
    G.perkSel = (G.perkSel + n - 1) % n;
  }
  if (pressed['d'] || pressed['arrowright'] || pressed['padr']) {
    G.perkSel = (G.perkSel + 1) % n;
  }
  let hov = -1;
  for (let i = 0; i < n; i++) {
    if (mx >= pcx0(i) && mx < pcx0(i) + PCW && my >= 62 && my < 150) {
      hov = i;
    }
  }
  if (hov >= 0 && G.mouseMoved && aimMode === 'mouse') {
    G.perkSel = hov;
  }
  if (G.perkT < 0.5) {
    return;
  } // evita elegir sin querer con la tecla que ya venias pulsando
  for (let i = 0; i < n; i++) {
    if (pressed['' + (i + 1)]) {
      takePerk(i);
      return;
    }
  }
  if (pressed['lmb'] && hov >= 0) {
    takePerk(hov);
  } else if (pressed['enter'] || pressed[' '] || pressed['pada'] || pressed['j']) {
    takePerk(G.perkSel);
  }
}

/** Parte un texto en líneas de `n` caracteres como mucho, sin cortar palabras. */
function wrapText(t, n) {
  const out = [''];
  for (const w of t.split(' ')) {
    const l = out[out.length - 1];
    if (l && (l + ' ' + w).length > n) {
      out.push(w);
    } else {
      out[out.length - 1] = l ? l + ' ' + w : w;
    }
  }
  return out;
}

/** Dibuja las tarjetas de habilidades. */
export function drawPerk() {
  ctx.fillStyle = 'rgba(0,6,2,0.88)';
  fullRect();
  text('ELIGE UNA HABILIDAD', W / 2, 28, '#7dff3a', 2, 'center');
  text('DURA TODA LA PARTIDA', W / 2, 46, '#7fe6ff', 1, 'center');
  G.perkOpts.forEach((id, i) => {
    const k = PERKS[id];
    const x = pcx0(i);
    const sel = i === G.perkSel;
    const cx = x + PCW / 2;
    ctx.fillStyle = sel ? k.c : '#2a3a2a';
    ctx.fillRect(x, 62, PCW, 88);
    ctx.fillStyle = sel ? '#102010' : '#0a100a';
    ctx.fillRect(x + 1, 63, PCW - 2, 86);
    text('' + (i + 1), cx, 69, sel ? k.c : '#7a8a7a', 2, 'center');
    wrapText(k.n, 18).forEach((l, j) => text(l, cx, 86 + j * 7, k.c, 1, 'center'));
    wrapText(k.d, 18).forEach((l, j) => text(l, cx, 102 + j * 8, sel ? '#fff' : '#a8c0a8', 1, 'center'));
    if (k.max > 1) {
      for (let j = 0; j < k.max; j++) {
        ctx.fillStyle = j < pk(id) ? '#7dff3a' : j === pk(id) ? '#ffd23a' : '#2a3a2a';
        ctx.fillRect(Math.round(cx - k.max * 3 + j * 6), 141, 4, 4);
      }
    }
  });
  text(TOUCH ? 'TOCA UNA TARJETA' : 'A / D Y ENTER, O TECLAS 1-3', W / 2, 164, '#7a8a7a', 1, 'center');
}

// racha: cada 5 bajas seguidas suben los puntos; se pierde al recibir un golpe o al parar
export const COMBO_T = 4;

/** Multiplicador de la racha: de x1 a x3, medio punto cada 5 bajas. */
export const comboMul = () => Math.min(3, 1 + Math.floor((G.combo || 0) / 5) * 0.5);

/** Suma una baja a la racha. */
export function comboKill() {
  const a = comboMul();
  G.combo++;
  G.comboT = COMBO_T;
  G.comboMax = Math.max(G.comboMax, G.combo);
  const b = comboMul();
  if (b > a) {
    popup(P.x + 5, P.y - 16, '¡RACHA X' + b + '!', '#ffd23a');
    SFX.pick();
  }
}

/** Corta la racha. */
export function comboBreak() {
  if (G.combo >= 5) {
    popup(P.x + 5, P.y - 16, 'RACHA PERDIDA', '#ff6a3a');
  }
  G.combo = 0;
  G.comboT = 0;
}
