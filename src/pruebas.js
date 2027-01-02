/* PRUEBAS — acceso desde la consola del navegador: window.__XM. */
import { AU, curSong } from './audio.js';
import { update } from './bucle.js';
import { damageEnemy } from './combate.js';
import { spawnEnemy } from './enemigos.js';
import { G, P, allies, enemies, terms, world } from './estado.js';
import { confirmIni, continueRun, endRun, loadRun } from './guardado.js';
import { hitSolid } from './mundo.js';
import { nextSection, startGame } from './sector.js';
import { SHOP, shopBuy } from './tienda.js';

/** Publica el estado y las funciones que usan las pruebas automáticas. */
export function exposeTestHook(app) {
  window.__XM = {
    app,
    G,
    AU,
    SHOP,
    get P() {
      return P;
    },
    get world() {
      return world;
    },
    get enemies() {
      return enemies;
    },
    get allies() {
      return allies;
    },
    get terms() {
      return terms;
    },
    get lb() {
      return G.lb;
    },
    startGame,
    continueRun,
    loadRun,
    endRun,
    confirmIni,
    nextSection,
    curSong,
    shopBuy,
    update,
    dmg: (e, a) => damageEnemy(e, a, 0, 0),
    spawn: (t, x, y) => {
      const e = spawnEnemy(t, x, y, false);
      if (hitSolid(e.x, e.y, e.w, e.h)) {
        e.dead = true;
      }
      return e;
    },
  };
}
