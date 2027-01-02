import { ctx } from './lapiz.js';
import { mk } from './util.js';

// Cada letra son 15 caracteres '0' o '1': 5 filas de 3 puntos.
const FONT = {};

"A010101111101101|B110101110101110|C011100100100011|D110101101101110|E111100110100111|F111100110100100|G011100101101011|H101101111101101|I111010010010111|J001001001101010|K101101110101101|L100100100100111|M101111111101101|N110101101101101|O010101101101010|P110101110100100|Q010101101110011|R110101110101101|S011100010001110|T111010010010010|U101101101101111|V101101101101010|W101101111111101|X101101010101101|Y101101010010010|Z111001010100111|0111101101101111|1010110010010111|2110001010100111|3110001010001110|4101101111001001|5111100110001110|6011100111101111|7111001010010010|8111101111101111|9111101111001110|.000000000000010|,000000000010100|:000010000010000|!010010010000010|?110001010000010|-000000111000000|/001001010100100|%101001010100101|'010010000000000|(010100100100010|)010001001001010|+000010111010000|>100010001010100|<001010100010001|_000000000000111|[110100100100110|]011001001001011|=000111000111000|Ñ111000110101101|¡010000010010010|¿010000010100011|*000101010101000"
  .split('|')
  .forEach((s) => (FONT[s[0]] = s.slice(1)));

/** Pasa un texto a mayúsculas y sin acentos, que es lo que tiene la fuente; conserva la Ñ. */
function norm(s) {
  return String(s)
    .toUpperCase()
    .replace(/Ñ/g, '\u0001')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replaceAll('\u0001', 'Ñ');
}

const GLYPHS = {};

/** Imagen blanca de 3x5 de una letra; se tiñe al dibujarla. */
function glyph(bits) {
  if (!GLYPHS[bits]) {
    const c = (GLYPHS[bits] = mk(3, 5));
    const x = c.getContext('2d');
    x.fillStyle = '#fff';
    for (let k = 0; k < 15; k++) {
      if (bits[k] === '1') {
        x.fillRect(k % 3, (k / 3) | 0, 1, 1);
      }
    }
  }
  return GLYPHS[bits];
}

/**
 * Dibuja un texto ya normalizado, sin sombra ni alineación.
 * @param sc Escala: píxeles por punto de la fuente.
 */
function drawStr(s, x, y, col, sc) {
  ctx.fillStyle = col;
  for (let i = 0; i < s.length; i++) {
    let g = FONT[s[i]];
    if (s[i] === 'Ñ') {
      g = FONT.N;
      ctx.fillRect(x + i * 4 * sc, y - 2 * sc, 3 * sc, sc);
    }
    if (!g) {
      continue;
    }
    ctx.stamp(glyph(g), x + i * 4 * sc, y, 3 * sc, 5 * sc, col);
  }
}

/**
 * Escribe un texto con sombra.
 * @param sc Escala.
 * @param al Alineación respecto a x: 'left', 'center' o 'right'.
 * @param sh Color de la sombra, o null para no ponerla.
 */
export function text(s, x, y, col = '#fff', sc = 1, al = 'left', sh = '#000') {
  s = norm(s);
  const w = s.length * 4 * sc - sc;
  if (al === 'center') {
    x -= w / 2;
  } else if (al === 'right') {
    x -= w;
  }
  x = Math.round(x);
  y = Math.round(y);
  if (sh) {
    drawStr(s, x + sc, y + sc, sh, sc);
  }
  drawStr(s, x, y, col, sc);
}
