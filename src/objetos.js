import { SFX } from './audio.js';
import { popup } from './efectos.js';
import { TOUCH } from './entrada.js';
import { G, P, pickups, setPickups } from './estado.js';
import { pk } from './habilidades.js';
import { WPN } from './sprites.js';

/**
 * Suelta un objeto al azar.
 * @param ttl Segundos hasta desaparecer; sin valor, no caduca.
 * @param upChance Probabilidad de mejora de ametralladora.
 * @param wChance Probabilidad de escopeta.
 */
export function dropPickup(x, y, ttl, upChance, wChance = 0) {
  let type;
  if (Math.random() < wChance) {
    type = 'w2';
  } else if (Math.random() < upChance) {
    type = 'up';
  } else {
    const r = Math.random();
    type = r < 0.38 ? 'med' : r < 0.7 ? 'fuel' : 'nade';
  }
  pickups.push({ type, x, y, t: 0, ttl });
}

/** Actualiza los objetos del suelo y los recoge al tocarlos. */
export function updatePickups(dt) {
  const pcx = P.x + P.w / 2;
  const pcy = P.y + P.h / 2;
  for (const p of pickups) {
    if (P.alive && pk('iman')) {
      const dx = pcx - p.x;
      const dy = pcy - p.y;
      const d = Math.hypot(dx, dy);
      if (d < 90 && d > 1) {
        p.x += (dx / d) * 150 * dt;
        p.y += (dy / d) * 150 * dt;
      }
    }
    p.t += dt;
    if (p.ttl !== undefined) {
      p.ttl -= dt;
      if (p.ttl <= 0) {
        p.dead = true;
        continue;
      }
    }
    if (P.alive && Math.abs(p.x - pcx) < 11 && Math.abs(p.y - pcy) < 11) {
      p.dead = true;
      SFX.pick();
      if (p.type === 'med') {
        P.hp = Math.min(P.max, P.hp + 30);
        popup(p.x, p.y - 8, '+30 SALUD', '#ff6a6a');
      } else if (p.type === 'fuel') {
        P.fuel = Math.min(100, P.fuel + 50);
        popup(p.x, p.y - 8, '+COMBUSTIBLE', '#ff9a2a');
      } else if (p.type === 'nade') {
        P.nades = Math.min(9, P.nades + 2);
        popup(p.x, p.y - 8, '+2 GRANADAS', '#7dff3a');
      } else if (p.type[0] === 'w') {
        const i = +p.type[1];
        const W2 = WPN[i];
        if (!P.has[i]) {
          P.has[i] = 1;
          G.msg = 'NUEVA ARMA';
          G.sub = W2.n;
          G.sub2 = TOUCH ? 'BOTON ARM PARA CAMBIAR' : 'PULSA ' + (i + 1) + ' PARA USARLA';
          G.msgT = 2.2;
        }
        P.ammo[i] = Math.min(W2.max, P.ammo[i] + W2.pick);
        popup(p.x, p.y - 8, W2.n + ' +' + W2.pick, W2.c);
      } else {
        if (P.lvl < 3) {
          P.lvl++;
          popup(p.x, p.y - 8, 'AMETRALLADORA MK' + P.lvl + '!', '#5aa0ff');
          G.msg = 'AMETRALLADORA MEJORADA';
          G.sub = 'NIVEL ' + P.lvl;
          G.sub2 = '';
          G.msgT = 1.8;
        } else {
          G.score += 500;
          popup(p.x, p.y - 8, '+500', '#5aa0ff');
        }
      }
    }
  }
  setPickups(pickups.filter((p) => !p.dead));
}
