import { G } from './estado.js';
import { F, T16, TL, speck } from './tiles.js';
import { clamp } from './util.js';

/** Dibuja un círculo relleno pixelado. */
function disc(x, cx, cy, r, c) {
  x.fillStyle = c;
  for (let dy = -r; dy <= r; dy++) {
    for (let dx = -r; dx <= r; dx++) {
      if (dx * dx + dy * dy <= r * r + r * 0.6) {
        x.fillRect(cx + dx, cy + dy, 1, 1);
      }
    }
  }
}

/** Dibuja un trazo errante de `n` pasos (grietas, venas) dentro de una casilla. */
function walk(x, R, c, n, sx, sy) {
  let a = sx ?? (R() * 16) | 0;
  let b = sy ?? (R() * 16) | 0;
  for (let i = 0; i < n; i++) {
    F(x, c, a, b);
    if (R() < 0.5) {
      a += R() < 0.5 ? -1 : 1;
    } else {
      b += R() < 0.5 ? -1 : 1;
    }
    a = clamp(a, 0, 15);
    b = clamp(b, 0, 15);
  }
}

/**
 * Dibuja una casilla de suelo.
 * @param x Contexto de dibujo.
 * @param R Generador de azar.
 * @param st Estilo (`floor` o `alt` del ambiente).
 * @param v Variante.
 */
function floorStyle(x, R, st, v) {
  switch (st) {
    case 'grass':
      F(x, '#1d3516', 0, 0, 16, 16);
      speck(x, R, ['#25421c', '#172c12', '#2d5222'], 40);
      for (let i = 0; i < 6; i++) {
        const a = (R() * 15) | 0;
        const b = (1 + R() * 14) | 0;
        F(x, '#3f7a2a', a, b - 1, 1, 2);
      }
      if (v === 1) {
        for (let i = 0; i < 3; i++) {
          F(x, R() < 0.5 ? '#d8d04a' : '#d86aa0', (R() * 15) | 0, (R() * 15) | 0);
        }
      }
      if (v === 2) {
        for (let i = 0; i < 8; i++) {
          F(x, '#4a3a1a', (R() * 15) | 0, (R() * 15) | 0, 2, 1);
        }
      }
      if (v === 3) {
        for (let i = 0; i < 4; i++) {
          F(x, '#54a83a', (R() * 14) | 0, (R() * 14) | 0, 1, 3);
        }
      }
      break;
    case 'mud':
      F(x, '#3a3020', 0, 0, 16, 16);
      speck(x, R, ['#443826', '#30281a', '#4a3e2a'], 40);
      if (v) {
        F(x, '#1a160d', (3 + R() * 6) | 0, (3 + R() * 6) | 0, 6, 3);
      }
      break;
    case 'grid':
      F(x, '#1b1e21', 0, 0, 16, 16);
      speck(x, R, ['#202326', '#17191c'], 12);
      F(x, '#272b2f', 0, 0, 16, 1);
      F(x, '#272b2f', 0, 8, 16, 1);
      F(x, '#272b2f', 0, 0, 1, 16);
      F(x, '#272b2f', 8, 0, 1, 16);
      if (v === 1) {
        F(x, '#3a4046', 2, 2);
        F(x, '#3a4046', 10, 10);
      }
      if (v === 2) {
        for (let i = 0; i < 16; i += 4) {
          F(x, '#8a7010', i, 12, 2, 4);
          F(x, '#111', i + 2, 12, 2, 4);
        }
      }
      if (v === 3) {
        F(x, '#0e1012', 4, 4, 8, 8);
        for (let j = 5; j < 12; j += 2) {
          F(x, '#2a2e33', 4, j, 8, 1);
        }
      }
      break;
    case 'tiles':
      for (let j = 0; j < 16; j += 8) {
        for (let i = 0; i < 16; i += 8) {
          F(x, ((i + j) / 8) % 2 ? '#25282c' : '#1f2225', i, j, 8, 8);
        }
      }
      speck(x, R, ['#2a2d31', '#1a1c1f'], 10);
      if (v) {
        walk(x, R, '#141518', 12);
      }
      break;
    case 'gravel':
      F(x, '#2a2420', 0, 0, 16, 16);
      speck(x, R, ['#352d27', '#1e1a17', '#40362e'], 45);
      if (v) {
        for (let i = 0; i < 3; i++) {
          const a = (R() * 13) | 0;
          const b = (R() * 13) | 0;
          F(x, '#4d4238', a, b, 2, 2);
          F(x, '#1a1612', a + 1, b + 2, 2, 1);
        }
      }
      break;
    case 'crystal':
      F(x, '#2a2420', 0, 0, 16, 16);
      speck(x, R, ['#352d27', '#1e1a17'], 35);
      for (let i = 0; i < 2 + v; i++) {
        const a = (1 + R() * 12) | 0;
        const b = (1 + R() * 11) | 0;
        F(x, '#2a6aa0', a, b, 2, 3);
        F(x, '#7fd0ff', a, b, 1, 2);
      }
      break;
    case 'hull':
      F(x, '#1e1a24', 0, 0, 16, 16);
      F(x, '#2a2433', 0, 0, 16, 1);
      F(x, '#2a2433', 0, 0, 1, 16);
      F(x, '#14111a', 0, 15, 16, 1);
      F(x, '#14111a', 15, 0, 1, 16);
      F(x, '#352c40', 4, 4, 2, 2);
      F(x, '#352c40', 10, 10, 2, 2);
      if (v === 1) {
        F(x, '#2a7d14', 7, 7, 2, 2);
        F(x, '#6dff4a', 7, 7, 1, 1);
      }
      if (v === 2) {
        for (let i = 2; i < 14; i++) {
          F(x, '#262030', i, i);
        }
      }
      if (v === 3) {
        speck(x, R, ['#2a2433'], 10);
      }
      break;
    case 'scorch':
      F(x, '#1a1714', 0, 0, 16, 16);
      speck(x, R, ['#2b2520', '#110f0d', '#241f1b'], 45);
      if (v) {
        for (let i = 0; i < 3; i++) {
          F(x, '#7a3a1a', (R() * 15) | 0, (R() * 15) | 0);
        }
      }
      break;
    case 'flesh':
      F(x, '#2a1230', 0, 0, 16, 16);
      speck(x, R, ['#33163a', '#22102a'], 30);
      walk(x, R, '#4a1d55', 14);
      if (v === 1) {
        F(x, '#a65ad6', (R() * 14) | 0, (R() * 14) | 0, 2, 2);
      }
      if (v === 2) {
        walk(x, R, '#5c2774', 10);
      }
      break;
    case 'ribs':
      F(x, '#1f0f25', 0, 0, 16, 16);
      for (let j = 1; j < 16; j += 5) {
        F(x, '#3a1848', 0, j, 16, 2);
        F(x, '#4f2060', 0, j, 16, 1);
      }
      speck(x, R, ['#2a1230'], 12);
      break;
  }
}

/**
 * Dibuja una casilla de muro.
 * @param x Contexto de dibujo.
 * @param R Generador de azar.
 * @param st Estilo (`wall` del ambiente).
 * @param front true si se ve la cara frontal, es decir, si debajo hay suelo.
 */
function wallStyle(x, R, st, front) {
  const fh = front ? 11 : 16;
  switch (st) {
    case 'tree':
      F(x, '#122a14', 0, 0, 16, fh);
      for (let i = 0; i < 7; i++) {
        const cx = (R() * 16) | 0;
        const cy = (R() * fh) | 0;
        const r = 2 + ((R() * 2) | 0);
        disc(x, cx, cy, r, '#1f4a22');
        disc(x, cx - 1, cy - 1, r - 1, '#2c6630');
        F(x, '#3f8a3a', cx - 1, cy - 1);
      }
      if (front) {
        F(x, '#0d1c0e', 0, 11, 16, 5);
        F(x, '#3a2614', 6, 11, 4, 5);
        F(x, '#24170c', 6, 15, 4, 1);
      }
      break;
    case 'rock':
      F(x, '#6e5b4a', 0, 0, 16, fh);
      speck(x, R, ['#7d6855', '#5e4d3f', '#86705c'], 34);
      F(x, '#9a8268', 0, 0, 16, 1);
      F(x, '#806a56', 0, 1, 1, fh - 1);
      walk(x, R, '#3a2e24', 8);
      if (front) {
        F(x, '#2e2620', 0, 11, 16, 5);
        F(x, '#3a3029', 0, 11, 16, 1);
        speck(x, R, ['#241e19'], 0);
        F(x, '#1a1511', 0, 15, 16, 1);
      }
      break;
    case 'concrete':
      F(x, '#5d5d57', 0, 0, 16, fh);
      speck(x, R, ['#66665f', '#545450'], 16);
      F(x, '#7a7a72', 0, 0, 16, 1);
      F(x, '#4e4e49', 0, fh - 1, 16, 1);
      F(x, '#52524d', 3, 3, 10, fh - 6);
      if (front) {
        F(x, '#2a2a28', 0, 11, 16, 5);
        for (let i = 0; i < 16; i += 4) {
          F(x, '#c09a1a', i, 12, 2, 2);
          F(x, '#151515', i + 2, 12, 2, 2);
        }
        F(x, '#111', 0, 15, 16, 1);
      }
      break;
    case 'alien':
      F(x, '#3a2e4a', 0, 0, 16, fh);
      speck(x, R, ['#41344f', '#33283f'], 14);
      F(x, '#5a4a70', 0, 0, 16, 1);
      F(x, '#2a2236', 0, 7, 16, 1);
      {
        const vx = (3 + R() * 10) | 0;
        F(x, '#2a7d14', vx, 0, 1, fh);
        F(x, '#6dff4a', vx, (2 + R() * 6) | 0, 1, 2);
      }
      if (front) {
        F(x, '#1a1422', 0, 11, 16, 5);
        F(x, '#6dff4a', 4, 13);
        F(x, '#6dff4a', 11, 13);
        F(x, '#0e0a14', 0, 15, 16, 1);
      }
      break;
    case 'organic':
      F(x, '#4a1f5a', 0, 0, 16, fh);
      for (let j = 2; j < fh; j += 4) {
        F(x, '#6a3380', 0, j, 16, 1);
      }
      speck(x, R, ['#3a1648', '#5a2770'], 20);
      for (let i = 0; i < 3; i++) {
        F(x, '#2a0f33', (R() * 14) | 0, (R() * (fh - 2)) | 0, 2, 2);
      }
      F(x, '#8c4fa8', 0, 0, 16, 1);
      if (front) {
        F(x, '#200a28', 0, 11, 16, 5);
        for (let i = 0; i < 5; i++) {
          F(x, '#5c2774', (R() * 16) | 0, 11, 1, 1 + ((R() * 4) | 0));
        }
      }
      break;
  }
}

/**
 * Dibuja una caja, barril, vaina o roca rompible.
 * @param x Contexto de dibujo.
 * @param R Generador de azar.
 * @param st Estilo (`crate` del ambiente).
 * @param dmg Distinto de 0 si está dañada.
 */
function crateStyle(x, R, st, dmg) {
  switch (st) {
    case 'barrel':
      disc(x, 8, 9, 6, '#1a1a10');
      disc(x, 8, 8, 6, '#a08a1a');
      disc(x, 8, 8, 4, '#c8aa22');
      disc(x, 8, 8, 2, '#3a3010');
      F(x, '#e8d050', 5, 4, 2, 1);
      if (dmg) {
        F(x, '#5a4a10', 4, 9, 3, 2);
        F(x, '#d8f02a', 9, 11, 2, 2);
      }
      break;
    case 'pod':
      for (let y = 2; y < 15; y++) {
        const hw = Math.round(Math.sin(((y - 1) / 14) * Math.PI) * 6);
        F(x, '#3a1648', 8 - hw, y, hw * 2, 1);
        if (hw > 1) {
          F(x, '#8c3fb8', 9 - hw, y, hw * 2 - 2, 1);
        }
      }
      F(x, '#c77dff', 5, 4, 2, 3);
      F(x, '#200a28', 8, 6, 1, 6);
      if (dmg) {
        F(x, '#7dff3a', 7, 8, 3, 3);
        F(x, '#200a28', 6, 5, 1, 8);
      }
      break;
    case 'boulder':
      disc(x, 8, 9, 6, '#2a221c');
      disc(x, 8, 8, 6, '#4a3f36');
      disc(x, 7, 7, 4, '#5a4c40');
      disc(x, 6, 6, 1, '#6e5e50');
      F(x, '#2a6aa0', 9, 9, 2, 3);
      F(x, '#a0e0ff', 9, 9, 1, 1);
      if (dmg) {
        walk(x, R, '#1a1511', 10, 8, 3);
      }
      break;
  }
}

// Ambientes. Campos principales:
//   gen     forma del mapa: 'rooms' (edificios), 'organic' (cuevas) o 'grid' (salas)
//   p       densidad de muros en 'organic'
//   dark    oscuridad, de 0 a 1
//   floor, alt, wall, crate   estilos de casilla; sin 'floor' se usan los básicos (TL)
//   haz     colores del suelo peligroso; hazN es su nombre, hazD su daño y hazL su luz
//   amb     clima; deco, adornos; nests, multiplicador de nidos; rim, borde de los muros
export const THEMES = [
  {
    name: 'BASE EN RUINAS',
    rim: '#a8b2be',
    hazN: 'ACIDO',
    sub: 'LA TIERRA ARDE: ABRETE PASO A LA EXTRACCION',
    gen: 'rooms',
    dark: 0.5,
    haz: ['#103a0a', '#2a7d14', '#7dff3a', '#9dff6a'],
    hazL: 'g',
    hazD: 5,
    amb: 'ash',
    nests: 1,
    deco: 'ruins',
    hud: '#7fe6ff',
  },
  {
    name: 'SELVA',
    rim: '#5ab04a',
    hazN: 'PANTANO TOXICO',
    sub: 'CRUZA LA JUNGLA INFESTADA',
    gen: 'organic',
    p: 0.41,
    dark: 0.42,
    floor: 'mud',
    alt: 'grass',
    wall: 'tree',
    crate: 'box',
    haz: ['#1e3a0c', '#3f6a18', '#b8f040', '#e0ff80'],
    hazL: 'g',
    hazD: 4,
    amb: 'rain',
    nests: 1,
    deco: 'jungle',
    hud: '#9fe07f',
  },
  {
    name: 'BUNKER MILITAR',
    rim: '#9a9a90',
    hazN: 'RADIACION',
    sub: 'RECUPERA EL BUNKER SALA A SALA',
    gen: 'grid',
    dark: 0.62,
    floor: 'grid',
    alt: 'tiles',
    wall: 'concrete',
    crate: 'barrel',
    haz: ['#2a3008', '#6a7a10', '#d8f02a', '#f0ff80'],
    hazL: 'y',
    hazD: 6,
    amb: 'alarm',
    nests: 0.8,
    deco: 'bunker',
    hud: '#ffd23a',
  },
  {
    name: 'INTERIOR DE LA MONTAÑA',
    rim: '#c0a080',
    hazN: 'LAVA',
    sub: 'ATRAVIESA LAS GALERIAS DE LAVA',
    gen: 'organic',
    p: 0.46,
    dark: 0.6,
    floor: 'gravel',
    alt: 'crystal',
    wall: 'rock',
    crate: 'boulder',
    haz: ['#5a1000', '#b03008', '#ff8a20', '#ffe060'],
    hazL: 'o',
    hazD: 9,
    amb: 'dust',
    nests: 1,
    deco: 'cave',
    hud: '#ff9a2a',
  },
  {
    name: 'CASCO DE LA NAVE NODRIZA',
    rim: '#7a6a98',
    hazN: 'ACIDO',
    sub: 'ASALTA LA NAVE ALIENIGENA',
    gen: 'rooms',
    dark: 0.55,
    floor: 'hull',
    alt: 'scorch',
    wall: 'alien',
    crate: 'pod',
    haz: ['#103a0a', '#2a7d14', '#7dff3a', '#9dff6a'],
    hazL: 'g',
    hazD: 6,
    amb: 'spores',
    nests: 1.3,
    deco: 'alien',
    hud: '#6dff4a',
  },
  {
    name: 'ENTRAÑAS DE LA NAVE',
    rim: '#b070d0',
    hazN: 'ACIDO ALIENIGENA',
    sub: 'DESTRUYE LA COLMENA DESDE DENTRO',
    gen: 'grid',
    dark: 0.64,
    floor: 'flesh',
    alt: 'ribs',
    wall: 'organic',
    crate: 'pod',
    haz: ['#3a0a3a', '#7a1a7a', '#ff4adc', '#ffb0f0'],
    hazL: 'p',
    hazD: 7,
    amb: 'spores',
    nests: 1.7,
    deco: 'alien',
    hud: '#c77dff',
  },
];

THEMES.forEach((th, i) => {
  const sd = 1000 + i * 97;
  if (!th.floor) {
    th.tl = { floor: TL.conc, alt: TL.dirt, wall: TL.wall, wallF: TL.wallF, crate: TL.crate };
    return;
  }
  th.tl = {
    floor: [0, 1, 2, 3].map((v) => T16((x, R) => floorStyle(x, R, th.floor, v), sd + v)),
    alt: [0, 1].map((v) => T16((x, R) => floorStyle(x, R, th.alt, v), sd + 10 + v)),
    wall: T16((x, R) => wallStyle(x, R, th.wall, false), sd + 20),
    wallF: T16((x, R) => wallStyle(x, R, th.wall, true), sd + 21),
    crate:
      th.crate === 'box'
        ? TL.crate
        : [0, 1].map((v) => T16((x, R) => crateStyle(x, R, th.crate, v), sd + 30 + v)),
  };
});

export let TH = THEMES[0];

/** Cambia `TH` desde otro módulo (un import es de solo lectura). */
export const setTH = (v) => (TH = v);

/** Devuelve el ambiente de un sector. */
export function themeFor(sec) {
  // orden de ambientes barajado por partida; cada ciclo de 6 los recorre todos sin repetir el ambiente anterior
  if (!G.tOrder) {
    G.tOrder = [];
  }
  while (G.tOrder.length < sec) {
    const o = THEMES.map((_, i) => i);
    for (let i = o.length - 1; i > 0; i--) {
      const j = (Math.random() * (i + 1)) | 0;
      [o[i], o[j]] = [o[j], o[i]];
    }
    if (G.tOrder.length && o[0] === G.tOrder[G.tOrder.length - 1]) {
      [o[0], o[o.length - 1]] = [o[o.length - 1], o[0]];
    }
    G.tOrder.push(...o);
  }
  return THEMES[G.tOrder[sec - 1]];
}
