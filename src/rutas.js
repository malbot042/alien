import { P, flow, flowQ, setFlow, setFlowQ, world } from './estado.js';
import { los, solidT, tget } from './mundo.js';
import { clamp } from './util.js';
import { TS } from './vista.js';

/**
 * Calcula en `flow` a cuántas casillas está cada punto del jugador (búsqueda en anchura, máximo 60).
 * Los enemigos lo siguen para rodear muros.
 */
export function computeFlow() {
  const w = world.w;
  const h = world.h;
  const N = w * h;
  if (!flow || flow.length !== N) {
    setFlow(new Int16Array(N));
    setFlowQ(new Int32Array(N));
  }
  flow.fill(-1);
  const px = clamp(Math.floor((P.x + P.w / 2) / TS), 0, w - 1);
  const py = clamp(Math.floor((P.y + P.h / 2) / TS), 0, h - 1);
  const q = flowQ;
  const t = world.t;
  let hd = 0;
  let tl = 0;
  flow[py * w + px] = 0;
  q[tl++] = py * w + px;
  while (hd < tl) {
    const i = q[hd++];
    const d = flow[i];
    if (d >= 60) {
      continue;
    }
    const x = i % w;
    const nd = d + 1;
    let j;
    if (x > 0) {
      j = i - 1;
      if (flow[j] < 0 && !solidT(t[j])) {
        flow[j] = nd;
        q[tl++] = j;
      }
    }
    if (x < w - 1) {
      j = i + 1;
      if (flow[j] < 0 && !solidT(t[j])) {
        flow[j] = nd;
        q[tl++] = j;
      }
    }
    if (i >= w) {
      j = i - w;
      if (flow[j] < 0 && !solidT(t[j])) {
        flow[j] = nd;
        q[tl++] = j;
      }
    }
    if (i < N - w) {
      j = i + w;
      if (flow[j] < 0 && !solidT(t[j])) {
        flow[j] = nd;
        q[tl++] = j;
      }
    }
  }
}

/**
 * Dirección que debe tomar `e` para llegar al jugador: recta si está cerca y lo ve, o siguiendo
 * `flow`.
 * @param dx Distancia en X al jugador.
 * @param dy Distancia en Y al jugador.
 * @param dd Distancia total.
 * @returns Vector unitario [x, y].
 */
export function pathDir(e, dx, dy, dd) {
  const cx = e.x + e.w / 2;
  const cy = e.y + e.h / 2;
  if (dd < 36 || !flow || (dd < 100 && los(cx, cy, cx + dx, cy + dy))) {
    return [dx / dd, dy / dd];
  }
  const w = world.w;
  const tx = Math.floor(cx / TS);
  const ty = Math.floor(cy / TS);
  const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= world.h ? -1 : flow[y * w + x]);
  const cur = at(tx, ty);
  if (cur < 0) {
    return [dx / dd, dy / dd];
  }
  let best = cur;
  let bx = 0;
  let by = 0;
  for (let oy = -1; oy <= 1; oy++) {
    for (let ox = -1; ox <= 1; ox++) {
      if (!ox && !oy) {
        continue;
      }
      if (ox && oy && (solidT(tget(tx + ox, ty)) || solidT(tget(tx, ty + oy)))) {
        continue;
      }
      const v = at(tx + ox, ty + oy);
      if (v >= 0 && v < best) {
        best = v;
        bx = ox;
        by = oy;
      }
    }
  }
  if (!bx && !by) {
    return [dx / dd, dy / dd];
  }
  const gx = (tx + bx) * TS + 8 - cx;
  const gy = (ty + by) * TS + 8 - cy;
  const gl = Math.hypot(gx, gy) || 1;
  return [gx / gl, gy / gl];
}
