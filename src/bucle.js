import { pollPad } from './apuntado.js';
import { AU, SFX, setFlame, toggleMute } from './audio.js';
import { updateParts } from './efectos.js';
import { updateEnemies } from './enemigos.js';
import { pressed } from './entrada.js';
import { DFi, G, setDiff } from './estado.js';
import { continueRun } from './guardado.js';
import { updatePerk } from './habilidades.js';
import { updateInitials } from './iniciales.js';
import { inNew } from './menus.js';
import { startGame, updateGame, updateTrans } from './sector.js';
import { updateShop } from './tienda.js';
import { CRT, setCRT, vmx, vmy, zoomStep } from './vista.js';

/**
 * Actualiza el juego un paso: teclas generales y lógica del estado actual.
 * @param dt Segundos desde el paso anterior.
 */
export function update(dt) {
  pollPad();
  G.t += dt;
  G.frame++;
  G.shake = Math.max(0, G.shake - dt * 22);
  G.hurtFlash = Math.max(0, G.hurtFlash - dt);
  if (pressed['m'] && G.state !== 'initials') {
    toggleMute();
  }
  if (pressed['z'] && G.state !== 'initials' && G.state !== 'shop' && G.state !== 'perk') {
    zoomStep();
  }
  if (pressed['c'] && G.state !== 'initials') {
    setCRT(CRT + 1);
  }
  if (AU.mus) {
    AU.mus.gain.value =
      G.state === 'pause' || G.state === 'shop' || G.state === 'perk' ? 0.07 : G.state === 'dead' ? 0.1 : 0.2;
  }
  if (pressed['n'] && G.state !== 'initials') {
    G.noMap = !G.noMap;
  }
  switch (G.state) {
    case 'title': {
      if (pressed['arrowleft'] || pressed['a'] || pressed['padl']) {
        setDiff(DFi - 1);
      }
      if (pressed['arrowright'] || pressed['d'] || pressed['padr']) {
        setDiff(DFi + 1);
      }
      if (pressed['1']) {
        setDiff(0);
      }
      if (pressed['2']) {
        setDiff(1);
      }
      if (pressed['3']) {
        setDiff(2);
      }
      let hit = -1;
      if (pressed['lmb'] && G.diffRects) {
        G.diffRects.forEach((r, i) => {
          const mx = vmx();
          const my = vmy();
          if (mx >= r[0] && mx < r[0] + r[2] && my >= r[1] - 3 && my < r[1] + r[3] + 3) {
            hit = i;
          }
        });
      }
      let hc = -1;
      if (pressed['lmb'] && G.crtRects) {
        G.crtRects.forEach((r, i) => {
          const mx = vmx();
          const my = vmy();
          if (mx >= r[0] - 1 && mx < r[0] + r[2] + 1 && my >= r[1] && my < r[1] + r[3] + 1) {
            hc = i;
          }
        });
      }
      if (hit >= 0) {
        setDiff(hit);
        SFX.sw();
      } else if (hc >= 0) {
        setCRT(hc);
        SFX.sw();
      } else if (pressed['r'] || (pressed['lmb'] && inNew())) {
        startGame();
      } else if (pressed['lmb'] || pressed['enter'] || pressed[' '] || pressed['pada']) {
        continueRun();
      }
      break;
    }
    case 'play':
      if (pressed['escape'] || pressed['p']) {
        G.state = 'pause';
        setFlame(false);
        break;
      }
      updateGame(dt);
      break;
    case 'pause':
      if ((pressed['arrowleft'] || pressed['padl']) && CRT > 0) {
        setCRT(CRT - 1);
      }
      if ((pressed['arrowright'] || pressed['padr']) && CRT < 5) {
        setCRT(CRT + 1);
      }
      if (pressed['escape'] || pressed['p'] || pressed['lmb']) {
        G.state = 'play';
      }
      break;
    case 'trans':
      updateTrans(dt);
      break;
    case 'perk':
      updatePerk(dt);
      break;
    case 'shop':
      updateShop();
      break;
    case 'initials':
      G.deadT += dt;
      updateParts(dt);
      updateInitials();
      break;
    case 'dead':
      G.deadT += dt;
      updateParts(dt);
      updateEnemies(dt);
      if (G.deadT > 1.2 && (pressed['r'] || (pressed['lmb'] && inNew()))) {
        startGame();
      } else if (G.deadT > 1.2 && (pressed['lmb'] || pressed['enter'] || pressed[' '] || pressed['pada'])) {
        continueRun();
      } else if (G.deadT > 1.2 && (pressed['escape'] || pressed['p'])) {
        G.state = 'title';
      }
      break;
  }
}
