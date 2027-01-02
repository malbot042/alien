import { THEMES } from './ambientes.js';
import { SFX } from './audio.js';
import { DFi, G, P } from './estado.js';
import { PERKS } from './habilidades.js';
import { startGame } from './sector.js';
import { WPN } from './sprites.js';

/** Lee la tabla de récords de la dificultad actual; lista vacía si falta o está dañada. */
function loadLB() {
  try {
    const v = JSON.parse(localStorage.getItem('xenomarine_lb_' + DFi) || '[]');
    return Array.isArray(v) ? v.filter((r) => r && typeof r.s === 'number').slice(0, 10) : [];
  } catch (e) {
    return [];
  }
}

/** Guarda la tabla de récords. */
function saveLB() {
  try {
    localStorage.setItem('xenomarine_lb_' + DFi, JSON.stringify(G.lb));
  } catch (e) {}
}

/** Carga la tabla y el récord de la dificultad actual en G.lb y G.hi. */
export function loadHi() {
  G.lb = loadLB();
  let old = 0;
  try {
    old = parseInt(localStorage.getItem('xenomarine_hi_' + DFi)) || 0;
  } catch (e) {}
  G.hi = Math.max(old, G.lb[0] ? G.lb[0].s : 0);
}

// ---------- partida guardada (una por dificultad) ----------
// Se guarda al empezar cada sector, desde el 2, y en cada eleccion o compra de la armeria. Al continuar se vuelve al principio del sector.
const SAVE_P = ['max', 'nades', 'lvl', 'weapon', 'magMax', 'spdMul', 'armor', 'blood'];

/** Clave de localStorage de la partida guardada. */
const saveKey = () => 'xenomarine_save_' + DFi;

/**
 * Guarda la partida.
 * @param stage Dónde se reanuda: 'perk' (elegir habilidad), 'shop' (armería) o 'play' (jugando).
 */
export function saveRun(stage) {
  if (G.sector < 2) {
    return;
  }
  const p = { has: P.has, ammo: P.ammo, up: P.up, pk: P.pk };
  for (const k of SAVE_P) {
    p[k] = P[k];
  }
  G.save = {
    v: 1,
    stage,
    opts: stage === 'perk' ? G.perkOpts : [],
    sector: G.sector,
    section: G.section,
    score: G.score,
    cred: G.cred,
    kills: G.kills,
    comboMax: G.comboMax,
    runSeed: G.runSeed,
    tOrder: G.tOrder,
    P: p,
  };
  try {
    const t = JSON.stringify(G.save);
    G.save = JSON.parse(t);
    localStorage.setItem(saveKey(), t);
  } catch (e) {}
}

/** Lee la partida guardada en G.save. Si no supera todas las comprobaciones, G.save queda en null. */
export function loadRun() {
  G.save = null;
  try {
    const d = JSON.parse(localStorage.getItem(saveKey()));
    const n = Number.isFinite;
    if (
      d &&
      d.v === 1 &&
      ['sector', 'section', 'score', 'cred', 'kills', 'comboMax', 'runSeed'].every((k) => n(d[k])) &&
      d.sector >= 2 &&
      d.tOrder.every((i) => THEMES[i]) &&
      d.opts.every((id) => PERKS[id]) &&
      SAVE_P.every((k) => n(d.P[k])) &&
      WPN[d.P.weapon] &&
      d.P.has.length === WPN.length &&
      d.P.ammo.length === WPN.length &&
      d.P.up &&
      Object.keys(d.P.pk).every((id) => PERKS[id])
    ) {
      G.save = d;
    }
  } catch (e) {}
}

/** Reanuda la partida guardada, o empieza una nueva si no hay. */
export function continueRun() {
  if (!G.save) {
    startGame();
    return;
  }
  const d = JSON.parse(JSON.stringify(G.save));
  startGame(d);
}

/** Texto del botón de continuar. */
export const saveText = () => {
  const d = G.save;
  const n = Object.values(d.P.pk).reduce((a, b) => a + b, 0);
  return 'CONTINUAR SECTOR ' + d.sector + '  MK' + d.P.lvl + '  HABILIDADES ' + n;
};

/** Cierra la partida al morir: actualiza el récord y pasa a pedir iniciales o a la pantalla de muerte. */
export function endRun() {
  G.newHi = G.score > G.hi;
  if (G.newHi) {
    G.hi = G.score;
    try {
      localStorage.setItem('xenomarine_hi_' + DFi, G.hi);
    } catch (e) {}
  }
  G.lbHi = -1;
  G.deadT = 0;
  if (
    G.score > 0 &&
    (G.lb.length < 10 || G.score > G.lb[G.lb.length - 1].s) &&
    !G.lb.some((r) => r.id === G.runSeed && r.s >= G.score)
  ) {
    let nm = 'AAA';
    try {
      nm = (localStorage.getItem('xenomarine_name') || 'AAA').slice(0, 3);
    } catch (e) {}
    G.ini = nm.padEnd(3, 'A').split('');
    G.iniPos = 0;
    G.state = 'initials';
  } else {
    G.state = 'dead';
  }
}

/** Guarda las iniciales y apunta la puntuación en la tabla. */
export function confirmIni() {
  const n = G.ini.join('');
  try {
    localStorage.setItem('xenomarine_name', n);
  } catch (e) {}
  const r = { n, s: G.score, sec: G.sector, id: G.runSeed };
  G.lb = G.lb.filter((q) => q.id !== r.id);
  G.lb.push(r); // una partida continuada ocupa un solo puesto
  G.lb.sort((a, b) => b.s - a.s);
  G.lb = G.lb.slice(0, 10);
  G.lbHi = G.lb.indexOf(r);
  saveLB();
  G.state = 'dead';
  G.deadT = 0.6;
  SFX.buy();
}
