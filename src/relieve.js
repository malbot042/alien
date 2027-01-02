import { ctx, reserve } from './lapiz.js';
import { clamp, mk } from './util.js';

// Paleta: cada letra de los sprites de texto es uno de estos colores.
const PAL = {
  d: '#10140e',
  G: '#5b8a3c',
  g: '#3a5c28',
  H: '#9aa77a',
  h: '#64704c',
  v: '#7fe6ff',
  k: '#26262c',
  K: '#6c6c78',
  W: '#c8c8d0',
  s: '#d29a74',
  p: '#4a1f63',
  P: '#8c3fb8',
  L: '#c77dff',
  l: '#2a0f3a',
  e: '#fff36b',
  r: '#7a1020',
  R: '#d0303a',
  a: '#2f7a1a',
  A: '#7dff3a',
  o: '#ff9a2a',
  y: '#ffd23a',
  w: '#ffffff',
  b: '#2a4f9a',
  B: '#5aa0ff',
  n: '#5a3a20',
  N: '#9a6a3a',
};

/**
 * Convierte filas de texto en un canvas: cada letra es un color de PAL y el resto queda transparente.
 * Añade `.white`, una silueta blanca.
 */
export function sprite(rows) {
  const h = rows.length;
  const w = Math.max(...rows.map((r) => r.length));
  const c = mk(w, h);
  const x = c.getContext('2d');
  rows.forEach((r, j) => {
    for (let i = 0; i < r.length; i++) {
      const col = PAL[r[i]];
      if (col) {
        x.fillStyle = col;
        x.fillRect(i, j, 1, 1);
      }
    }
  });
  const o = mk(w, h);
  const ox = o.getContext('2d');
  ox.drawImage(c, 0, 0);
  ox.globalCompositeOperation = 'source-in';
  ox.fillStyle = '#fff';
  ox.fillRect(0, 0, w, h);
  c.white = o;
  return c;
}

/**
 * Completa por simetría un sprite del que solo se escribe la mitad superior (la última fila es el
 * eje).
 */
export const sym = (r) => r.concat(r.slice(0, -1).reverse());

// ---------- volumen ----------
// Gira un sprite y le da relieve con una luz fija (arriba a la izquierda), asi la luz no gira con el personaje.
// Cada pose se calcula una vez. Devuelve: c (color), w (blanco, para destellos), s (sombra) y g (borde y ojos que brillan en la oscuridad).
export const ROT = 48;

/** Convierte '#rrggbb' en un entero 0xRRGGBB. */
export const rgbOf = (h) => parseInt(h.slice(1), 16);

const SEP = rgbOf(PAL.d);

const EYES = new Set([PAL.e, PAL.v, PAL.w].map(rgbOf));

/**
 * Devuelve un sprite girado y con relieve, listo para drawLit(). Cada pose se calcula una vez.
 * @param img Sprite original.
 * @param ang Ángulo en radianes; se redondea a una de las ROT poses.
 * @param pvx Centro de giro en X.
 * @param pvy Centro de giro en Y.
 */
export function lit(img, ang, pvx = img.width >> 1, pvy = img.height >> 1) {
  const ix = ((Math.round((ang / (Math.PI * 2)) * ROT) % ROT) + ROT) % ROT;
  const cache = img.lit || (img.lit = []);
  if (cache[ix]) {
    return cache[ix];
  }
  const w = img.width;
  const h = img.height;
  const px = img.px || (img.px = img.getContext('2d').getImageData(0, 0, w, h).data);
  const R = Math.ceil(Math.hypot(Math.max(pvx, w - pvx), Math.max(pvy, h - pvy))) + 2;
  const S = R * 2;
  const a = (ix / ROT) * Math.PI * 2;
  const C = Math.cos(a);
  const N = Math.sin(a);
  const col = new Int32Array(S * S).fill(-1);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const dx = x + 0.5 - R;
      const dy = y + 0.5 - R;
      const u = Math.floor(dx * C + dy * N + pvx + 1e-6);
      const v = Math.floor(-dx * N + dy * C + pvy + 1e-6);
      if (u < 0 || v < 0 || u >= w || v >= h) {
        continue;
      }
      const k = (v * w + u) * 4;
      if (px[k + 3]) {
        col[y * S + x] = (px[k] << 16) | (px[k + 1] << 8) | px[k + 2];
      }
    }
  }
  // altura: crece al alejarse del borde de cada pieza (las lineas oscuras separan piezas)
  const solid = (i) => col[i] >= 0 && col[i] !== SEP;
  const D = new Float32Array(S * S);
  for (let y = 1; y < S - 1; y++) {
    for (let x = 1; x < S - 1; x++) {
      const i = y * S + x;
      if (solid(i)) {
        D[i] = Math.min(D[i - 1] + 1, D[i - S] + 1, D[i - S - 1] + 1.4, D[i - S + 1] + 1.4);
      }
    }
  }
  for (let y = S - 2; y > 0; y--) {
    for (let x = S - 2; x > 0; x--) {
      const i = y * S + x;
      if (solid(i)) {
        D[i] = Math.min(D[i], D[i + 1] + 1, D[i + S] + 1, D[i + S + 1] + 1.4, D[i + S - 1] + 1.4);
      }
    }
  }
  const M = 5;
  const hgt = (i) => {
    const k = 1 - Math.min(D[i], M) / M;
    return Math.sqrt(1 - k * k) * M;
  };
  const out = { R };
  const layer = () => {
    const c = mk(S, S);
    const x = c.getContext('2d');
    const d = x.createImageData(S, S);
    return {
      c,
      x,
      d: d.data,
      end() {
        x.putImageData(d, 0, 0);
        return c;
      },
    };
  };
  const A = layer();
  const B = layer();
  const Z = layer();
  const E = layer();
  const put = (L, i, r, g, b, al = 255) => {
    const k = i * 4;
    L.d[k] = r;
    L.d[k + 1] = g;
    L.d[k + 2] = b;
    L.d[k + 3] = al;
  };
  for (let y = 1; y < S - 1; y++) {
    for (let x = 1; x < S - 1; x++) {
      const i = y * S + x;
      const c = col[i];
      if (c < 0) {
        if (solid(i - 1) || solid(i + 1) || solid(i - S) || solid(i + S)) {
          put(A, i, 4, 5, 8);
          put(Z, i, 0, 0, 0);
        }
        continue;
      }
      put(B, i, 255, 255, 255);
      put(Z, i, 0, 0, 0);
      let r = c >> 16;
      let g = (c >> 8) & 255;
      let b = c & 255;
      if (c === SEP) {
        const edge = col[i - 1] < 0 || col[i + 1] < 0 || col[i - S] < 0 || col[i + S] < 0;
        if (edge) {
          put(A, i, 4, 5, 8);
        } else {
          put(A, i, 24, 32, 22);
        }
        continue;
      }
      if (EYES.has(c)) {
        put(A, i, r, g, b);
        put(E, i, r, g, b, 230);
        continue;
      }
      const nx = hgt(i - 1) - hgt(i + 1);
      const ny = hgt(i - S) - hgt(i + S);
      const q = (-0.5 * nx - 0.62 * ny + 1.2) / Math.hypot(nx, ny, 2) / 0.6;
      let f = clamp(Math.round(q * 7) / 7, 0.45, 1.45);
      const rim = !D[i - 1] || !D[i - S];
      const low = !D[i + 1] || !D[i + S];
      const outR =
        col[i - 1] < 0 ||
        col[i - S] < 0 ||
        (col[i - 1] === SEP && col[i - 2] < 0) ||
        (col[i - S] === SEP && col[i - S * 2] < 0);
      const outL = col[i + 1] < 0 || col[i + S] < 0;
      if (rim && !low) {
        f = outR ? 1.42 : 1.2;
      } else if (low && !rim) {
        f = outL ? 0.5 : 0.78;
      } else if (rim && low) {
        f = 1;
      }
      const ad = f > 1 ? (f - 1) * 70 : 0;
      r = Math.min(255, r * f + ad);
      g = Math.min(255, g * f + ad);
      b = Math.min(255, b * f + ad);
      put(A, i, r, g, b);
      if (rim && !low && outR) {
        put(E, i, r, g, b, 120);
      }
    }
  }
  out.c = A.end();
  out.w = B.end();
  out.s = Z.end();
  out.g = E.end();
  // Las cuatro a la vez, para subirlas a la GPU de una sola tacada.
  [out.c, out.w, out.s, out.g].forEach(reserve);
  return (cache[ix] = out);
}

export const GLOWS = [];

/**
 * Dibuja una pose de lit() centrada en (x, y), con su sombra, y apunta su brillo en GLOWS.
 * @param L Resultado de lit().
 * @param white true para el destello blanco de impacto.
 * @param sh Desplazamiento de la sombra; 0 para no dibujarla.
 */
export function drawLit(L, x, y, white, sh = 3) {
  const X = Math.round(x) - L.R;
  const Y = Math.round(y) - L.R;
  if (sh) {
    const o = ctx.globalAlpha;
    ctx.globalAlpha = o * 0.5;
    ctx.drawImage(L.s, X + sh - 1, Y + sh);
    ctx.globalAlpha = o;
  }
  ctx.drawImage(white ? L.w : L.c, X, Y);
  if (sh && !white) {
    GLOWS.push(L.g, X, Y);
  }
}
