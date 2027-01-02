import { TH, setTH, themeFor } from './ambientes.js';
import { setAimMode } from './apuntado.js';
import { SFX, auInit, nz, setFlame } from './audio.js';
import { popup, updateParts } from './efectos.js';
import { STATIC, randType, spawnEnemy, updateEnemies } from './enemigos.js';
import { mouse, pressed } from './entrada.js';
import {
  DF,
  G,
  P,
  allies,
  enemies,
  setAllies,
  setBullets,
  setCorpses,
  setEnemies,
  setEproj,
  setFlames,
  setFlashes,
  setFlow,
  setNades,
  setParts,
  setPickups,
  setPopups,
  setTerms,
  world,
} from './estado.js';
import { endRun, loadHi, saveRun } from './guardado.js';
import { offerPerks } from './habilidades.js';
import { bossCheck, exitLocked, setMarks, updateMarks } from './jefes.js';
import { newPlayer, updatePlayer } from './jugador.js';
import { genTop } from './mapa.js';
import { tget } from './mundo.js';
import { OBJ, updateObjectives } from './objetivos.js';
import { updatePickups } from './objetos.js';
import { updateBullets, updateEproj, updateFlames, updateNades } from './proyectiles.js';
import { computeFlow } from './rutas.js';
import { T } from './tiles.js';
import { clamp, mulberry, rand, rint } from './util.js';
import { H, TS, W, applyView, zf } from './vista.js';

/**
 * Crea enemigos fuera de la pantalla cada cierto tiempo, más a menudo en sectores altos y mientras se
 * resiste.
 */
function spawnDirector(dt) {
  if (!P.alive) {
    return;
  }
  G.spawnT -= dt;
  if (G.spawnT > 0) {
    return;
  }
  G.spawnT =
    Math.max(0.55, 2.2 - 0.14 * (G.sector - 1)) *
    rand(0.7, 1.3) *
    DF.spawn *
    (G.holdStarted && G.holdT > 0 ? 0.4 : 1);
  if (enemies.length >= G.cap * (G.holdStarted && G.holdT > 0 ? 1.4 : 1)) {
    return;
  }
  const n = Math.random() < 0.25 + 0.05 * G.sector ? rint(2, 3) : 1;
  for (let i = 0; i < n; i++) {
    {
      for (let tries = 0; tries < 25; tries++) {
        const a = -Math.PI / 2 + rand(-1.5, 1.5);
        const d = rand(210, 290) * zf();
        const x = P.x + 5 + Math.cos(a) * d;
        const y = P.y + 5 + Math.sin(a) * d;
        if (x < G.camx - 8 || x > G.camx + W + 8 || y < G.camy - 8 || y > G.camy + H + 8) {
          const v = tget(Math.floor(x / TS), Math.floor(y / TS));
          if (v === T.EMPTY || v === T.CREEP) {
            spawnEnemy(randType(), x, y, false);
            break;
          }
        }
      }
    }
  }
}

/** Posición ideal de la cámara: el jugador, algo adelantada hacia la mira y sin salirse del mapa. */
function camTarget() {
  const lx = (mouse.x - W / 2) * 0.28;
  const ly = (mouse.y - H / 2) * 0.28;
  const mx = world.w * TS - W;
  const my = world.h * TS - H;
  return [
    mx < 0 ? mx / 2 : clamp(P.x + P.w / 2 - W * 0.5 + lx, 0, mx),
    my < 0 ? my / 2 : clamp(P.y + P.h / 2 - H * 0.5 + ly, 0, my),
  ];
}

/** Acerca la cámara poco a poco a camTarget(). */
function updateCamera(dt) {
  const [tx, ty] = camTarget();
  const k = Math.min(1, dt * 7);
  G.camx += (tx - G.camx) * k;
  G.camy += (ty - G.camy) * k;
}

/** Indica si dos rectángulos se solapan. */
export function overlapRect(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

/** Un paso de partida; solo se llama en el estado 'play'. */
export function updateGame(dt) {
  if (P.alive) {
    updatePlayer(dt);
  } else {
    P.deathT += dt;
    if (P.deathT > 1.6) {
      endRun();
    }
  }
  G.flowT -= dt;
  if (G.flowT <= 0) {
    computeFlow();
    G.flowT = 0.25;
  }
  spawnDirector(dt);
  updateEnemies(dt);
  updateBullets(dt);
  updateFlames(dt);
  updateNades(dt);
  updateEproj(dt);
  updateParts(dt);
  updatePickups(dt);
  updateCamera(dt);
  G.msgT -= dt;
  if (TH.amb === 'rain') {
    G.bolt = Math.max(0, (G.bolt || 0) - dt);
    if (Math.random() < dt * 0.07) {
      G.bolt = 0.18;
      nz(1.6, 500, 40, 'lowpass', 0.7, 0.6, 0.3);
    }
  }
  bossCheck();
  updateMarks(dt);
  updateObjectives(dt);
  {
    let n = 0;
    const pcx = P.x + P.w / 2;
    const pcy = P.y + P.h / 2;
    for (const en of enemies) {
      if (
        !en.sleep &&
        !en.dead &&
        !STATIC[en.type] &&
        Math.abs(en.x - pcx) < 220 &&
        Math.abs(en.y - pcy) < 200
      ) {
        n++;
      }
    }
    G.inten = (G.inten || 0) + (clamp(n / 8, 0, 1) - (G.inten || 0)) * Math.min(1, dt * 1.5);
  }
  if (P.alive && world.exit && !exitLocked() && overlapRect(P, world.exit)) {
    startTransition();
  }
}

/** Termina el sector: suma la bonificación y los créditos y empieza la transición. */
function startTransition() {
  G.state = 'trans';
  G.transT = 0;
  G.transSw = false;
  SFX.trans();
  setFlame(false);
  G.bonus =
    500 * G.sector +
    allies.filter((a) => !a.dead && a.state === 'follow').length * 300 +
    (G.obj.type !== 'exit' ? 250 * G.sector : 0);
  G.score += G.bonus;
  G.cred += 40 + 20 * G.sector;
}

/** Avanza la transición; a la mitad cambia de sector y al final pasa a habilidades o a la armería. */
export function updateTrans(dt) {
  G.transT += dt;
  updateParts(dt);
  if (!G.transSw && G.transT >= 0.75) {
    G.transSw = true;
    nextSection();
  }
  if (G.transT >= 1.7) {
    G.state = offerPerks() ? 'perk' : 'shop';
    G.mouseMoved = false;
    G.shopSel = 0;
    G.shopMsg = '';
    saveRun(G.state);
  }
}

/**
 * Prepara el sector G.sector: vacía las listas, ajusta la dificultad, elige ambiente y objetivo y
 * genera el mapa.
 */
function buildSection() {
  setEnemies([]);
  setBullets([]);
  setEproj([]);
  setParts([]);
  setPickups([]);
  setNades([]);
  setPopups([]);
  setFlames([]);
  setFlashes([]);
  setFlow(null);
  G.diff = 1 + 0.12 * (G.sector - 1);
  G.spdMul = Math.min(1.5, 1 + 0.04 * (G.sector - 1));
  G.cap = Math.round(Math.min(60, 14 + G.sector * 3) * DF.cap);
  const seed = (G.runSeed + G.section * 7919) | 0;
  setTH(themeFor(G.sector));
  G.bolt = 0;
  G.formA = undefined;
  setAllies([]);
  setTerms([]);
  G.holdStarted = false;
  G.holdT = 0;
  {
    const r = mulberry(seed ^ 0x5f3)();
    G.obj = {
      type: G.sector === 1 ? 'exit' : ['nests', 'rescue', 'terminals', 'hold'][(r * 4) | 0],
      got: 0,
      need: 0,
    };
  }
  genTop(seed);
  setCorpses([]);
  G.kx = G.ky = 0;
  G.boss = null;
  G.bossSpawned = false;
  G.bossDone = false;
  setMarks([]);
  G.flowT = 0;
  G.spawnT = 2.5;
  const [cx, cy] = camTarget();
  G.camx = cx;
  G.camy = cy;
  G.msg = 'SECTOR ' + G.sector;
  G.sub = TH.name;
  G.sub2 = G.obj.type === 'exit' ? TH.sub : 'OBJETIVO: ' + OBJ[G.obj.type];
  G.msgT = 3.2;
}

/** Pasa al sector siguiente. */
export function nextSection() {
  G.section++;
  G.sector++;
  P.nades = Math.min(9, P.nades + 1);
  buildSection();
  if (G.bonus) {
    popup(P.x + P.w / 2, P.y - 10, 'BONUS +' + G.bonus, '#7fe6ff');
  }
}

/**
 * Empieza una partida.
 * @param d Partida guardada que se reanuda; sin valor, empieza de cero.
 */
export function startGame(d) {
  G.state = 'play';
  applyView();
  if (!pressed['lmb']) {
    setAimMode('keys');
  }
  auInit();
  loadHi();
  G.sector = 1;
  G.section = 0;
  G.score = 0;
  G.kills = 0;
  G.bonus = 0;
  G.cred = 0;
  G.runSeed = (Math.random() * 1e9) | 0;
  G.tOrder = [];
  G.newHi = false;
  G.combo = 0;
  G.comboT = 0;
  G.comboMax = 0;
  G.hitT = 0;
  newPlayer();
  P.nades = DF.nades;
  if (d) {
    for (const k of ['sector', 'section', 'score', 'cred', 'kills', 'comboMax', 'runSeed', 'tOrder']) {
      G[k] = d[k];
    }
    Object.assign(P, d.P);
    P.hp = P.max;
    P.mag = P.magMax;
  }
  buildSection();
  G.state = 'play';
  if (d && d.stage !== 'play') {
    G.mouseMoved = false;
    G.shopSel = 0;
    G.shopMsg = '';
    G.perkOpts = d.opts;
    G.perkSel = 0;
    G.perkT = 0;
    G.state = d.stage === 'perk' && d.opts.length ? 'perk' : 'shop';
  }
}
