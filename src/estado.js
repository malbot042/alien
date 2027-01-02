import { loadHi, loadRun } from './guardado.js';
import { clamp } from './util.js';

// Estado global. Además de lo que se ve aquí, otras funciones añaden campos. Los menos obvios:
//   kaim     ángulo de la mira con teclado, mando o táctil
//   slow     segundos de cámara lenta
//   inten    intensidad de la música, de 0 a 1
//   obj      objetivo del sector: {type, got, need}
//   cred     créditos; perkOpts, habilidades ofrecidas; save, partida guardada
//   msg, sub, sub2, msgT   aviso central, sus dos líneas y los segundos que le quedan
//   diff, spdMul, cap      vida, velocidad y máximo de enemigos del sector
export const G = {
  kaim: -Math.PI / 2,
  state: 'title',
  sector: 1,
  section: 0,
  score: 0,
  hi: 0,
  t: 0,
  frame: 0,
  shake: 0,
  msg: '',
  sub: '',
  msgT: 0,
  transT: 0,
  transSw: false,
  deadT: 0,
  hurtFlash: 0,
  kills: 0,
  camx: 0,
  camy: 0,
  diff: 1,
  spdMul: 1,
  cap: 18,
  spawnT: 0,
  flowT: 0,
  runSeed: 1,
  newHi: false,
};

// Dificultades. Multiplicadores: dmg daño recibido, ehp vida enemiga, spawn tiempo entre
// apariciones (más alto = menos enemigos), cap máximo de enemigos, drop objetos y score puntos.
// nades son las granadas iniciales.
export const DIFFS = [
  {
    n: 'FACIL',
    c: '#7dff3a',
    dmg: 0.55,
    ehp: 0.75,
    spawn: 1.35,
    cap: 0.7,
    nades: 6,
    drop: 1.6,
    score: 0.75,
    d: 'MENOS ENEMIGOS Y MAS VIDA',
  },
  {
    n: 'MEDIO',
    c: '#ffd23a',
    dmg: 1,
    ehp: 1,
    spawn: 1,
    cap: 1,
    nades: 4,
    drop: 1,
    score: 1,
    d: 'LA EXPERIENCIA EQUILIBRADA',
  },
  {
    n: 'DIFICIL',
    c: '#ff3a3a',
    dmg: 1.45,
    ehp: 1.3,
    spawn: 0.72,
    cap: 1.3,
    nades: 3,
    drop: 0.7,
    score: 1.5,
    d: 'HORDAS SIN PIEDAD. PUNTOS X1.5',
  },
];

export let DFi = 1;

try {
  const v = parseInt(localStorage.getItem('xenomarine_diff'));
  if (v >= 0 && v < 3) {
    DFi = v;
  }
} catch (e) {}

export let DF = DIFFS[DFi];

/** Cambia la dificultad y carga sus récords y su partida guardada. */
export function setDiff(i) {
  DFi = clamp(i, 0, 2);
  DF = DIFFS[DFi];
  loadHi();
  loadRun();
  try {
    localStorage.setItem('xenomarine_diff', DFi);
  } catch (e) {}
}

export let world = null;

/** Cambia `world` desde otro módulo (un import es de solo lectura). */
export const setWorld = (v) => (world = v);

export let P = null;

/** Cambia `P` desde otro módulo (un import es de solo lectura). */
export const setP = (v) => (P = v);

export let flow = null;

/** Cambia `flow` desde otro módulo (un import es de solo lectura). */
export const setFlow = (v) => (flow = v);

export let flowQ = null;

/** Cambia `flowQ` desde otro módulo (un import es de solo lectura). */
export const setFlowQ = (v) => (flowQ = v);

export let corpses = [];

/** Cambia `corpses` desde otro módulo (un import es de solo lectura). */
export const setCorpses = (v) => (corpses = v);

export let allies = [];

/** Cambia `allies` desde otro módulo (un import es de solo lectura). */
export const setAllies = (v) => (allies = v);

export let terms = [];

/** Cambia `terms` desde otro módulo (un import es de solo lectura). */
export const setTerms = (v) => (terms = v);

export let enemies = [];

/** Cambia `enemies` desde otro módulo (un import es de solo lectura). */
export const setEnemies = (v) => (enemies = v);

export let bullets = [];

/** Cambia `bullets` desde otro módulo (un import es de solo lectura). */
export const setBullets = (v) => (bullets = v);

export let eproj = [];

/** Cambia `eproj` desde otro módulo (un import es de solo lectura). */
export const setEproj = (v) => (eproj = v);

export let parts = [];

/** Cambia `parts` desde otro módulo (un import es de solo lectura). */
export const setParts = (v) => (parts = v);

export let pickups = [];

/** Cambia `pickups` desde otro módulo (un import es de solo lectura). */
export const setPickups = (v) => (pickups = v);

export let nades = [];

/** Cambia `nades` desde otro módulo (un import es de solo lectura). */
export const setNades = (v) => (nades = v);

export let popups = [];

/** Cambia `popups` desde otro módulo (un import es de solo lectura). */
export const setPopups = (v) => (popups = v);

export let flames = [];

/** Cambia `flames` desde otro módulo (un import es de solo lectura). */
export const setFlames = (v) => (flames = v);

export let flashes = [];

/** Cambia `flashes` desde otro módulo (un import es de solo lectura). */
export const setFlashes = (v) => (flashes = v);

export let ghosts = [];

/** Cambia `ghosts` desde otro módulo (un import es de solo lectura). */
export const setGhosts = (v) => (ghosts = v);
