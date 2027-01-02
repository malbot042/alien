import { clamp, mk, mulberry } from './util.js';
import { TS } from './vista.js';

// Tipos de casilla. WALL y CRATE cierran el paso; ACID hace daño; CREEP es solo decorativa.
export const T = { EMPTY: 0, WALL: 1, CRATE: 2, ACID: 3, EXIT: 4, CREEP: 6 };

/** Atajo para rellenar un rectángulo: contexto, color, x, y, ancho y alto. */
export const F = (x, c, a, b, w = 1, h = 1) => {
  x.fillStyle = c;
  x.fillRect(a, b, w, h);
};

/** Crea una casilla de 16x16 dibujada por `fn(contexto, azar)`; `seed` la hace siempre igual. */
export function T16(fn, seed) {
  const c = mk(TS, TS);
  const x = c.getContext('2d');
  fn(x, mulberry(seed));
  return c;
}

/** Salpica `n` píxeles de colores al azar en una casilla. */
export function speck(x, R, cols, n) {
  for (let i = 0; i < n; i++) {
    F(x, cols[(R() * cols.length) | 0], (R() * 16) | 0, (R() * 16) | 0);
  }
}

export const TL = {};

TL.conc = [0, 1, 2, 3].map((v) =>
  T16(
    (x, R) => {
      F(x, '#222529', 0, 0, 16, 16);
      F(x, '#2b2f33', 0, 0, 16, 1);
      F(x, '#2b2f33', 0, 0, 1, 16);
      F(x, '#16181a', 0, 15, 16, 1);
      F(x, '#16181a', 15, 0, 1, 16);
      speck(x, R, ['#1e2124', '#282b30', '#1b1d20'], 14);
      if (v === 1) {
        [
          [2, 2],
          [13, 2],
          [2, 13],
          [13, 13],
        ].forEach((p) => {
          F(x, '#454a50', p[0], p[1]);
          F(x, '#16181a', p[0] + 1, p[1] + 1);
        });
      }
      if (v === 2) {
        let cx = (R() * 16) | 0;
        let cy = 0;
        for (let i = 0; i < 16; i++) {
          F(x, '#141517', cx, cy);
          cy++;
          cx += R() < 0.3 ? -1 : R() < 0.5 ? 1 : 0;
          cx = clamp(cx, 1, 14);
        }
      }
      if (v === 3) {
        for (let i = 0; i < 18; i++) {
          F(x, R() < 0.5 ? '#3a2a1e' : '#2e221a', (5 + R() * 6) | 0, (5 + R() * 6) | 0);
        }
      }
    },
    v * 31 + 1,
  ),
);

TL.dirt = [0, 1].map((v) =>
  T16(
    (x, R) => {
      F(x, '#29241c', 0, 0, 16, 16);
      speck(x, R, ['#332c21', '#1f1b15', '#3d3529', '#24201a'], 40);
      if (v) {
        for (let i = 0; i < 3; i++) {
          const a = (R() * 13) | 0;
          const b = (R() * 13) | 0;
          F(x, '#4a453c', a, b, 2, 2);
          F(x, '#1a1712', a + 1, b + 2, 2, 1);
        }
      }
    },
    v * 7 + 50,
  ),
);

TL.creep = [0, 1].map((v) =>
  T16(
    (x, R) => {
      for (let i = 0; i < 9; i++) {
        const a = (R() * 13) | 0;
        const b = (R() * 13) | 0;
        const w = 2 + ((R() * 4) | 0);
        F(x, 'rgba(70,20,90,0.45)', a, b, w, 2 + ((R() * 3) | 0));
      }
      for (let i = 0; i < 3; i++) {
        F(x, 'rgba(110,40,140,0.6)', (R() * 15) | 0, (R() * 15) | 0, 2, 1);
      }
      if (R() < 0.6) {
        F(x, '#a65ad6', (R() * 15) | 0, (R() * 15) | 0);
      }
    },
    v * 13 + 70,
  ),
);

TL.wall = T16((x, R) => {
  F(x, '#6a7480', 0, 0, 16, 16);
  speck(x, R, ['#727c88', '#626b76'], 16);
  F(x, '#8d97a3', 0, 0, 16, 1);
  F(x, '#7c8692', 0, 1, 1, 15);
  F(x, '#4e5660', 15, 0, 1, 16);
  F(x, '#4e5660', 0, 15, 16, 1);
  F(x, '#5a636e', 4, 4, 8, 8);
  F(x, '#6a7480', 5, 5, 6, 6);
}, 90);

TL.wallF = T16((x, R) => {
  F(x, '#6a7480', 0, 0, 16, 11);
  speck(x, R, ['#727c88', '#626b76'], 10);
  F(x, '#8d97a3', 0, 0, 16, 1);
  F(x, '#4e5660', 15, 0, 1, 11);
  F(x, '#3a414a', 0, 11, 16, 1);
  F(x, '#262b31', 0, 12, 16, 4);
  for (let i = 0; i < 16; i += 4) {
    F(x, '#6b5a1a', i, 13, 2, 1);
  }
  F(x, '#15181b', 0, 15, 16, 1);
}, 91);

TL.crate = [0, 1].map((v) =>
  T16((x, R) => {
    F(x, '#3a2410', 1, 1, 14, 13);
    F(x, '#6a4422', 2, 2, 12, 11);
    for (let j = 3; j < 13; j += 3) {
      F(x, '#7d522a', 2, j, 12, 1);
    }
    for (let i = 0; i < 12; i++) {
      F(x, '#4a2e14', 2 + i, 2 + (((i * 11) / 12) | 0));
      F(x, '#4a2e14', 13 - i, 2 + (((i * 11) / 12) | 0));
    }
    [
      [1, 1],
      [14, 1],
      [1, 13],
      [14, 13],
    ].forEach((p) => F(x, '#8a8a8a', p[0], p[1]));
    F(x, '#24160a', 1, 14, 14, 2);
    if (v) {
      for (let i = 0; i < 10; i++) {
        F(x, '#1a0f06', (3 + R() * 10) | 0, (3 + R() * 9) | 0, 1, 2);
      }
    }
  }, v + 100),
);
