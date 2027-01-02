import { ROT, drawLit, lit, rgbOf, sprite, sym } from './relieve.js';
import { clamp, mk } from './util.js';

// Marine visto desde arriba, mirando a la derecha: cuerpo, arma y botas van por separado.
const MARINE_ROWS = [
  '.....ddddd........',
  '....dGGGGGd.......',
  '...dGGGGGGGd......',
  '...dGGGGGGGGd.....',
  '...dgGGGGGdGGd....',
  '..dddgggddddGGd...',
  '.dKKKddHHHd.dGGd..',
  '.dKKKdHHHHHd.dGGd.',
  '.dKRKdHHHHHvd.dGGd',
  '.dKKKdHHHHHvd.dsss',
  '.dKKKddHHHd..ddsss',
  '..dddgggddGGGss...',
  '...dgGGGGGGGGss...',
  '...dGGGGGGGGdd....',
  '...dGGGGGGGd......',
  '....dGGGGGd.......',
  '.....ddddd........',
];

export const SPR_M = sprite(MARINE_ROWS);

export const SPR_ALLY = sprite(MARINE_ROWS.map((r) => r.replace(/G/g, 'B').replace(/g/g, 'b')));

// Armas apoyadas en el hombro derecho; se dibujan debajo del cuerpo para que las manos queden encima.
export const GUN_SIDE = 3;

const GUNS = [
  sprite(['kkkkkkk....', 'KKWKKKKkkkW', 'kkkKk......']),
  sprite(['ooookkk....', 'oyyKKKKKKko', 'ooookkk....']),
  sprite(['nn.kkkkkkkk', 'nNNKKKKKKKW', 'nn.knNNk...']),
];

const BOOT = sprite(['ddddd', 'dnnNd', 'ddddd']);

// esfera con relieve para los cuerpos de los jefes
const BALLS = {};

/**
 * Círculo con aspecto de esfera, para los cuerpos de los jefes. Se calcula una vez.
 * @param r Radio.
 * @param c Color '#rrggbb'.
 */
export function ball(r, c) {
  const k = r + c;
  if (BALLS[k]) {
    return BALLS[k];
  }
  const b = mk(r * 2 + 1, r * 2 + 1);
  const x = b.getContext('2d');
  const n = rgbOf(c);
  for (let j = -r; j <= r; j++) {
    for (let i = -r; i <= r; i++) {
      const d = Math.hypot(i, j) / (r + 0.4);
      if (d > 1) {
        continue;
      }
      const nz = Math.sqrt(1 - d * d);
      const q = (-i / r) * 0.5 - (j / r) * 0.62 + nz * 0.62;
      const f = clamp(0.45 + (Math.round(q * 6) / 6) * 0.9, 0.4, 1.45);
      const ad = f > 1 ? (f - 1) * 70 : 0;
      x.fillStyle = `rgb(${[n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.min(255, v * f + ad) | 0)})`;
      x.fillRect(i + r, j + r, 1, 1);
    }
  }
  return (BALLS[k] = b);
}

/**
 * Marine con su arma en una sola pieza, para que la luz y el contorno los unan
 * @param spr Sprite del marine.
 * @param gun Índice del arma.
 * @param rec true si el arma retrocede por el disparo.
 */
function armed(spr, gun, rec) {
  const k = gun * 2 + (rec ? 1 : 0);
  const a = spr.armed || (spr.armed = []);
  if (!a[k]) {
    const c = mk(24, 17);
    const x = c.getContext('2d');
    const g = GUNS[gun];
    x.drawImage(g, rec ? 10 : 11, 8 + GUN_SIDE - (g.height >> 1));
    x.drawImage(spr, 0, 0);
    a[k] = c;
  }
  return a[k];
}

/**
 * Dibuja un marine (jugador o aliado): botas y, encima, cuerpo con arma.
 * @param walk Fase del paso.
 * @param mv Dirección de avance en radianes, o null si está quieto.
 * @param white true para dibujar solo la silueta blanca.
 * @param recoil true mientras dura el fogonazo.
 */
export function drawMarine(x, y, ang, spr, gun, walk, mv, white, recoil) {
  if (!white) {
    const ma = mv ?? ang;
    const st = mv == null ? 0 : Math.sin(walk) * 5;
    const c = Math.cos(ma);
    const n = Math.sin(ma);
    for (const s of [-1, 1]) {
      drawLit(lit(BOOT, ma), x + c * s * st - n * s * 3, y + n * s * st + c * s * 3, false, 0);
    }
  }
  drawLit(lit(armed(spr, gun, recoil), ang, 7, 8), x, y, white, white ? 0 : 3);
}

export const TOP_CRAWL = [
  sprite(
    sym([
      '..l......l....',
      '...l....l.....',
      '....l..l......',
      '...ppppppp....',
      '..pPPPLPPPp...',
      '.lpPPLLLPPPpe.',
      '..pPPPLPPPPPpp',
    ]),
  ),
  sprite(
    sym([
      '.....l...l....',
      '....l...l.....',
      '....l..l......',
      '...ppppppp....',
      '.lpPPPLPPPp...',
      '..pPPLLLPPPpe.',
      '.lpPPPLPPPPPpp',
    ]),
  ),
];

export const TOP_SPIT = [
  sprite(
    sym([
      '................',
      '...aaaaa........',
      '..aAAAAAa...l...',
      '.aAAwAAAAa.l....',
      '.aAAAAAAAappp...',
      '.aAAAAAAAapPPpe.',
      '.aAAAAAAAapPPPPo',
    ]),
  ),
  sprite(
    sym([
      '................',
      '...aaaaa....l...',
      '..aAAAAAa..l....',
      '.aAAwAAAAa.l....',
      '.aAAAAAAAappp...',
      '.aAAAAAAAapPPpe.',
      '.aAAAAAAAapPPPPo',
    ]),
  ),
];

export const TOP_BRUTE = [
  sprite(
    sym([
      '......l......l......',
      '.....l..rrrrr.l.....',
      '....l.rrRRRRRr.l....',
      '......rRRrRRRRRr....',
      '....rrRRRrRRRRRRr...',
      '...rRRRRRrRRRRRRRr..',
      '..rRRRRRRrRRRRRRRRe.',
      '..rRRRRRRRrRRRRRRRRw',
      '..rRRRRRRRrRRRRRRRRw',
    ]),
  ),
  sprite(
    sym([
      '........l...l.......',
      '......l.rrrrr.l.....',
      '....l.rrRRRRRr..l...',
      '......rRRrRRRRRr....',
      '....rrRRRrRRRRRRr...',
      '...rRRRRRrRRRRRRRr..',
      '..rRRRRRRrRRRRRRRRe.',
      '..rRRRRRRRrRRRRRRRRw',
      '..rRRRRRRRrRRRRRRRRw',
    ]),
  ),
];

export const TOP_BOMB = [
  sprite(sym(['...l..l...', '..oooooo..', '.oyyyyyoo.', 'oyywwyyyoe', 'oyywwyyyyo'])),
  sprite(sym(['..l....l..', '..oooooo..', '.oRRRRRoo.', 'oRRwwRRRoe', 'oRRwwRRRRo'])),
];

export const TOP_CARRIER = [
  sprite(
    sym([
      '.....l.....l....',
      '...pppppppp.....',
      '..pAAAAAAAApp...',
      '.pAAaAAAaAAAPp..',
      '.pAAAAAAAAAAPPpe',
      'pAAAaAAAAaAAPPPp',
      'pAAAAAAAAAAAPPPw',
    ]),
  ),
  sprite(
    sym([
      '...l.....l......',
      '...pppppppp.....',
      '..pAAAAAAAApp...',
      '.pAAaAAAaAAAPp..',
      '.pAAAAAAAAAAPPpe',
      'pAAAaAAAAaAAPPPp',
      'pAAAAAAAAAAAPPPw',
    ]),
  ),
];

export const TOP_BURROW = [
  sprite(sym(['...nnnnn.....', '.nnNNNNNnn...', 'nNNrNNNNNNnn.', 'nNNNNNNNNNNNw', 'nNNNNNNNNNNwR'])),
];

export const TURRET_GUN = sprite(['..kkkkkkkK', 'kKKKKKKKKW', '..kkkkkkkK']);

export const NEST = sprite(
  sym([
    '................',
    '.....pppppp.....',
    '...ppPPPPPPpp...',
    '..pPPLPPPPLPPp..',
    '.pPPPPPAAPPPPPp.',
    '.pPLPPAeeAPPLPp.',
    'pPPPPAeeeeAPPPPp',
    'pPPPPAeewwAPPPPp',
  ]),
);

export const NADE = sprite(['.kK.', 'gggg', 'gGgg', 'ggGg', '.gg.']);

export const WPN = [
  { n: 'AMETRALLADORA', c: '#ffd23a' },
  { n: 'LANZALLAMAS', c: '#ff9a2a' },
  { n: 'ESCOPETA', c: '#e0b070', pick: 14, max: 42 },
];

export const PICK = {
  w2: sprite(['..........', 'nnNNkkkkkK', 'nNNnkKKKKk', 'nn...k....', '...ww.....']),
  med: sprite(['.wwwwwww.', 'wwwwRwwww', 'wwwwRwwww', 'wwRRRRRww', 'wwwwRwwww', 'wwwwRwwww', '.wwwwwww.']),
  fuel: sprite(['..kkk..', '.ooooo.', 'ooyoooo', 'oyyyooo', 'ooyoooo', 'ooooooo', '.ooooo.']),
  nade: sprite(['..kK..kK.', '.ggg..ggg', 'gGgg.gGgg', 'ggGg.ggGg', 'gggg.gggg', '.gg...gg.']),
  up: sprite(['.BBBBBBB.', 'BbbbWbbbB', 'BbbWWWbbB', 'BbWbWbWbB', 'BbbbWbbbB', 'BbbbWbbbB', '.BBBBBBB.']),
};

// Sprites que giran durante la partida, con su centro de giro si no es el centro: se preparan antes de jugar.
const turning = [
  ...[TOP_CRAWL, TOP_SPIT, TOP_BRUTE, TOP_BOMB, TOP_CARRIER, TOP_BURROW].flat().map((img) => [img]),
  [BOOT],
  [TURRET_GUN, 2, 1],
  ...[SPR_M, SPR_ALLY].flatMap((spr) => GUNS.flatMap((_, g) => [0, 1].map((r) => [armed(spr, g, r), 7, 8]))),
];
let warmed = 0;

/** Calcula poses por adelantado durante `ms` milisegundos; así no hay tirones al salir cada enemigo. */
export function warmPoses(ms) {
  const end = performance.now() + ms;
  while (warmed < turning.length * ROT && performance.now() < end) {
    const [img, px, py] = turning[(warmed / ROT) | 0];
    lit(img, ((warmed % ROT) / ROT) * Math.PI * 2, px, py);
    warmed++;
  }
}
