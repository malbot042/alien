import { TH } from './ambientes.js';
import { G, P, allies, enemies, pickups, terms, world } from './estado.js';
import { ctx, liveCanvas, touch } from './lapiz.js';
import { T } from './tiles.js';
import { clamp } from './util.js';
import { H, TS, W } from './vista.js';

let mini = null; // el mismo canvas para todos los sectores

/** Prepara la imagen del minimapa, con un píxel por casilla. */
export function buildMini() {
  const w = world.w;
  const h = world.h;
  const c = (mini ||= liveCanvas(w, h));
  c.width = w;
  c.height = h;
  const x = c.getContext('2d');
  const id = x.createImageData(w, h);
  const d = id.data;
  const hx = (s) => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];
  const cw = hx(TH.rim || '#8a8a8a');
  const cc = [150, 100, 50];
  const ca = hx(TH.haz[2]);
  const ce = [109, 255, 74];
  for (let i = 0; i < w * h; i++) {
    const v = world.t[i];
    let c3;
    let a = 255;
    if (v === T.WALL) {
      c3 = cw;
    } else if (v === T.CRATE) {
      c3 = cc;
    } else if (v === T.ACID) {
      c3 = ca;
    } else if (v === T.EXIT) {
      c3 = ce;
    } else {
      c3 = [20, 26, 24];
      a = 150;
    }
    d[i * 4] = c3[0];
    d[i * 4 + 1] = c3[1];
    d[i * 4 + 2] = c3[2];
    d[i * 4 + 3] = a;
  }
  x.putImageData(id, 0, 0);
  touch(c);
  world.mini = c;
  world.mctx = x;
}

/** Dibuja el minimapa y los puntos de objetos, aliados, enemigos, salida y jugador. */
export function drawMinimap() {
  if (G.noMap || !world.mini) {
    return;
  }
  const mw = world.w;
  const mh = Math.min(world.h, Math.round((46 * H) / 216));
  const x0 = W - 6 - mw;
  const y0 = 31;
  const sy = clamp(Math.floor((P.y + P.h / 2) / TS) - (mh >> 1), 0, world.h - mh);
  ctx.fillStyle = 'rgba(0,0,0,0.75)';
  ctx.fillRect(x0 - 2, y0 - 2, mw + 4, mh + 4);
  ctx.fillStyle = '#1d3a1d';
  ctx.fillRect(x0 - 2, y0 - 2, mw + 4, 1);
  ctx.fillRect(x0 - 2, y0 + mh + 1, mw + 4, 1);
  ctx.globalAlpha = 0.85;
  ctx.drawImage(world.mini, 0, sy, mw, mh, x0, y0, mw, mh);
  ctx.globalAlpha = 1;
  const dot = (wx, wy, c, s = 1) => {
    const tx = Math.floor(wx / TS);
    const ty = Math.floor(wy / TS) - sy;
    if (ty >= 0 && ty < mh && tx >= 0 && tx < mw) {
      ctx.fillStyle = c;
      ctx.fillRect(x0 + tx - (s >> 1), y0 + ty - (s >> 1), s, s);
    }
  };
  for (const p of pickups) {
    dot(p.x, p.y, '#ffd23a');
  }
  for (const t of terms) {
    if (!t.on) {
      dot(t.x, t.y, ((G.t * 4) | 0) % 2 ? '#ffd23a' : '#7a5a10', 2);
    }
  }
  for (const a of allies) {
    if (!a.dead) {
      dot(a.x + 5, a.y + 5, '#5aa0ff', a.state === 'trapped' ? 2 : 1);
    }
  }
  for (const e of enemies) {
    if (e.type === 'nest') {
      dot(e.x + e.w / 2, e.y + e.h / 2, '#c77dff', 2);
    } else if (e.type === 'turret') {
      dot(e.x + e.w / 2, e.y + e.h / 2, '#ff6a3a', 2);
    } else if (e.type === 'boss') {
      dot(e.x + e.w / 2, e.y + e.h / 2, '#ff2020', 3);
    } else if (!e.sleep && ((G.t * 6) | 0) % 2) {
      dot(e.x + e.w / 2, e.y + e.h / 2, '#ff3a3a');
    }
  }
  const ex = world.exit;
  if (Math.floor(ex.y / TS) < sy) {
    ctx.fillStyle = ((G.t * 3) | 0) % 2 ? '#6dff4a' : '#2a7d14';
    ctx.fillRect(x0 + Math.floor((ex.x + ex.w / 2) / TS) - 1, y0, 3, 1);
  }
  if (((G.t * 4) | 0) % 2) {
    dot(P.x + P.w / 2, P.y + P.h / 2, '#ffffff', 2);
  }
}
