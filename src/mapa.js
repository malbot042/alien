import { TH } from './ambientes.js';
import { decorate } from './clima.js';
import { randType, spawnEnemy } from './enemigos.js';
import { G, pickups, setWorld, world } from './estado.js';
import { placePlayer } from './jugador.js';
import { buildMini } from './minimapa.js';
import { makeWorld, reachable, solidT } from './mundo.js';
import { placeObjectives } from './objetivos.js';
import { T } from './tiles.js';
import { clamp, mulberry } from './util.js';
import { TS, W } from './vista.js';

/**
 * Une al resto del mapa cada zona cerrada con una puerta de 3 casillas por el muro mas fino; los
 * huecos minimos se rellenan.
 */
function openPockets(sx, sy, R) {
  const w = world.w;
  const h = world.h;
  const t = world.t;
  const inner = (x, y) => x > 0 && x < w - 1 && y > 1 && y < h - 1;
  let seen = reachable(sx, sy);
  for (let i = 0; i < w * h; i++) {
    if (seen[i] || t[i] === T.WALL) {
      continue;
    }
    const zone = [i];
    const prev = new Int32Array(w * h).fill(-1);
    prev[i] = i;
    for (let n = 0; n < zone.length; n++) {
      for (const d of [1, -1, w, -w]) {
        const j = zone[n] + d;
        if (prev[j] < 0 && t[j] !== T.WALL) {
          prev[j] = j;
          zone.push(j);
        }
      }
    }
    if (zone.length < 30) {
      for (const j of zone) {
        t[j] = T.WALL;
      }
      continue;
    }
    let front = zone;
    const hits = [];
    while (front.length && !hits.length) {
      const next = [];
      for (const a of front) {
        for (const d of [1, -1, w, -w]) {
          const j = a + d;
          if (prev[j] >= 0 || !inner(j % w, (j / w) | 0)) {
            continue;
          }
          prev[j] = a;
          next.push(j);
          if (seen[j]) {
            hits.push(j);
          }
        }
      }
      front = next;
    }
    if (!hits.length) {
      continue;
    }
    let j = hits[(R() * hits.length) | 0];
    while (prev[j] !== j) {
      const a = prev[j];
      const side = Math.abs(j - a) === 1 ? w : 1;
      for (const k of [j, a, j + side, a + side, j - side, a - side]) {
        if (inner(k % w, (k / w) | 0) && t[k] === T.WALL) {
          t[k] = T.EMPTY;
        }
      }
      j = a;
    }
    seen = reachable(sx, sy);
  }
}

/**
 * Quita recovecos: tapa todo hueco donde no quepa un cuadro de 3x3 y borra los muros sueltos pequeños.
 * @param keep Función (x, y) que indica las casillas del camino principal, que no se tapan.
 */
function openUp(keep) {
  const w = world.w;
  const h = world.h;
  const t = world.t;
  const ok = new Uint8Array(w * h);
  const small = () => {
    const seen = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) {
      if (seen[i] || t[i] !== T.WALL) {
        continue;
      }
      const z = [i];
      seen[i] = 1;
      for (let n = 0; n < z.length; n++) {
        for (const d of [1, -1, w, -w]) {
          const j = z[n] + d;
          if (j >= 0 && j < w * h && !seen[j] && t[j] === T.WALL) {
            seen[j] = 1;
            z.push(j);
          }
        }
      }
      if (z.length < 10) {
        for (const j of z) {
          t[j] = T.EMPTY;
        }
      }
    }
  };
  small();
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      let c = true;
      for (let b = -1; b <= 1 && c; b++) {
        for (let a = -1; a <= 1; a++) {
          if (t[(y + b) * w + x + a] === T.WALL) {
            c = false;
            break;
          }
        }
      }
      if (c) {
        for (let b = -1; b <= 1; b++) {
          for (let a = -1; a <= 1; a++) {
            ok[(y + b) * w + x + a] = 1;
          }
        }
      }
    }
  }
  for (let y = 10; y < h - 9; y++) {
    for (let x = 1; x < w - 1; x++) {
      if (!ok[y * w + x] && !keep(x, y)) {
        t[y * w + x] = T.WALL;
      }
    }
  }
  small();
}

/**
 * Genera el mapa del sector: camino garantizado de abajo arriba, obstáculos según TH.gen ('organic',
 * 'grid' o 'rooms'), coberturas, peligros, cajas, arena del jefe, nidos, torretas, salida, objetivos,
 * enemigos dormidos y objetos.
 * @param seed Semilla del mapa.
 */
export function genTop(seed) {
  const R = mulberry(seed);
  const w = Math.max(49, Math.ceil(W / TS) + 4);
  const h = Math.min(120 + G.sector * 12, 220);
  const wf = w / 30;
  setWorld(makeWorld(w, h));
  const t = world.t;
  const S = (x, y, v) => {
    if (x > 0 && x < w - 1 && y > 1 && y < h - 1) {
      t[y * w + x] = v;
    }
  };
  const Gt = (x, y) => t[y * w + x];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      t[y * w + x] = x === 0 || x === w - 1 || y < 2 || y === h - 1 ? T.WALL : T.EMPTY;
    }
  }
  const kc = new Int16Array(h);
  let cx = w >> 1;
  let dr = 0;
  for (let y = h - 1; y >= 0; y--) {
    if (R() < 0.12) {
      dr = ((R() * 3) | 0) - 1;
    }
    if (y % 2 === 0) {
      cx = clamp(cx + dr, 5, w - 6);
    }
    if (cx === 5 || cx === w - 6) {
      dr = -dr;
    }
    kc[y] = cx;
  }
  const kw = TH.gen === 'grid' ? 2 : 3;
  const keep = (x, y) => y < 0 || y >= h || Math.abs(x - kc[y]) <= kw;
  if (TH.gen === 'organic') {
    let g = new Uint8Array(w * h);
    for (let y = 2; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        g[y * w + x] = !keep(x, y) && y > 9 && y < h - 9 && R() < TH.p ? 1 : 0;
      }
    }
    for (let it = 0; it < 4; it++) {
      const n = new Uint8Array(w * h);
      for (let y = 2; y < h - 1; y++) {
        for (let x = 1; x < w - 1; x++) {
          let c = 0;
          for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
              if (dx || dy) {
                const xx = x + dx;
                const yy = y + dy;
                c += xx < 1 || xx >= w - 1 ? 1 : g[yy * w + xx];
              }
            }
          }
          n[y * w + x] = keep(x, y) || y <= 9 || y >= h - 9 ? 0 : c >= 5 || (c >= 4 && g[y * w + x]) ? 1 : 0;
        }
      }
      g = n;
    }
    for (let y = 2; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        if (g[y * w + x]) {
          S(x, y, T.WALL);
        }
      }
    }
    // claros: uno a cada lado, alternando, con el borde irregular
    let side = R() < 0.5 ? 1 : -1;
    for (let y = 30; y < h - 16; y += (13 + R() * 4) | 0) {
      side = -side;
      const rx = 9 + R() * 3;
      const ry = 6 + R() * 2;
      const px = clamp((kc[y] + side * (5 + R() * 5)) | 0, 10, w - 11);
      const f = R() * 6;
      for (let yy = -9; yy <= 9; yy++) {
        for (let xx = -13; xx <= 13; xx++) {
          const a = Math.atan2(yy, xx);
          if (Math.hypot(xx / rx, yy / ry) < 1 + 0.12 * Math.sin(a * 3 + f)) {
            S(px + xx, y + yy, T.EMPTY);
          }
        }
      }
    }
  } else if (TH.gen === 'grid') {
    // salas grandes con puertas anchas; algunas se unen quitando el tabique entero
    for (let y = 10; y < h - 9; y++) {
      for (let x = 1; x < w - 1; x++) {
        S(x, y, T.WALL);
      }
    }
    const cw = 16;
    const chh = 13;
    for (let gy = 10; gy < h - 9; gy += chh) {
      for (let gx = 0; gx < w - 1; gx += cw) {
        for (let y = gy + 1; y < Math.min(gy + chh, h - 9); y++) {
          for (let x = gx + 1; x < Math.min(gx + cw, w - 1); x++) {
            S(x, y, T.EMPTY);
          }
        }
        const a = R();
        const b = R();
        const da = (2 + R() * 5) | 0;
        const db = (2 + R() * 7) | 0;
        if (a < 0.85) {
          for (let y = gy + (a < 0.25 ? 1 : da); y <= gy + (a < 0.25 ? chh - 1 : da + 4); y++) {
            S(gx + cw, y, T.EMPTY);
          }
        }
        if (b < 0.85) {
          for (let x = gx + (b < 0.25 ? 1 : db); x <= gx + (b < 0.25 ? cw - 1 : db + 4); x++) {
            S(x, gy + chh, T.EMPTY);
          }
        }
      }
    }
    for (let y = 10; y < h - 9; y++) {
      for (let x = 1; x < w - 1; x++) {
        if (keep(x, y)) {
          S(x, y, T.EMPTY);
        }
      }
    }
  } else {
    // edificios separados por calles, con dos entradas anchas
    const B = [];
    for (let i = 0; i < h * 3; i++) {
      const rw = (12 + R() * 6) | 0;
      const rh = (9 + R() * 4) | 0;
      const rx = (1 + R() * (w - rw - 1)) | 0;
      const ry = (27 + R() * (h - rh - 40)) | 0;
      if (
        B.some(
          (b) => rx < b[0] + b[2] + 4 && rx + rw + 4 > b[0] && ry < b[1] + b[3] + 4 && ry + rh + 4 > b[1],
        )
      ) {
        continue;
      }
      B.push([rx, ry, rw, rh]);
      const dx = (rx + 2 + R() * (rw - 8)) | 0;
      const dy = (ry + 1 + R() * (rh - 6)) | 0;
      const q = R() < 0.5;
      for (let y = ry; y < ry + rh; y++) {
        for (let x = rx; x < rx + rw; x++) {
          if ((y > ry && y < ry + rh - 1 && x > rx && x < rx + rw - 1) || keep(x, y)) {
            continue;
          }
          if (
            q
              ? (y === ry || y === ry + rh - 1) && x >= dx && x < dx + 5
              : (x === rx || x === rx + rw - 1) && y >= dy && y < dy + 4
          ) {
            continue;
          }
          S(x, y, T.WALL);
        }
      }
    }
  }
  openUp(keep);
  // coberturas sueltas, siempre con hueco de sobra alrededor
  for (let i = 0; i < h * wf * 0.5; i++) {
    const bw = (2 + R() * 2) | 0;
    const bh = bw === 3 ? 2 : (2 + R() * 2) | 0;
    const bx = (6 + R() * (w - bw - 12)) | 0;
    const by = (27 + R() * (h - 42)) | 0;
    let ok = true;
    for (let y = by - 5; y < by + bh + 5 && ok; y++) {
      for (let x = bx - 5; x < bx + bw + 5; x++) {
        if (Gt(x, y) === T.WALL) {
          ok = false;
          break;
        }
      }
    }
    if (ok) {
      for (let y = by; y < by + bh; y++) {
        for (let x = bx; x < bx + bw; x++) {
          S(x, y, T.WALL);
        }
      }
    }
  }
  for (let i = 0; i < (3 + G.sector) * wf; i++) {
    const ax = (2 + R() * (w - 4)) | 0;
    const ay = (14 + R() * (h - 30)) | 0;
    const r = 1 + R() * 1.8;
    for (let y = ay - 2; y <= ay + 2; y++) {
      for (let x = ax - 2; x <= ax + 2; x++) {
        if (y > 1 && y < h - 1 && Math.hypot(x - ax, y - ay) <= r && Gt(x, y) === T.EMPTY && !keep(x, y)) {
          S(x, y, T.ACID);
        }
      }
    }
  }
  // cajas en montones de 2 a 4, casi siempre junto a un muro para no estorbar en medio
  for (let i = 0; i < w * h * 0.0075; i++) {
    let x = 0;
    let y = 0;
    for (let k = 0; k < 8; k++) {
      x = (2 + R() * (w - 4)) | 0;
      y = (10 + R() * (h - 20)) | 0;
      if (
        Gt(x, y) === T.EMPTY &&
        (Gt(x - 1, y) === T.WALL ||
          Gt(x + 1, y) === T.WALL ||
          Gt(x, y - 1) === T.WALL ||
          Gt(x, y + 1) === T.WALL)
      ) {
        break;
      }
    }
    for (let k = (2 + R() * 3) | 0; k > 0; k--) {
      if (Gt(x, y) === T.EMPTY && !keep(x, y)) {
        S(x, y, T.CRATE);
      }
      if (R() < 0.5) {
        x = clamp(x + (R() < 0.5 ? 1 : -1), 1, w - 2);
      } else {
        y = clamp(y + (R() < 0.5 ? 1 : -1), 10, h - 11);
      }
    }
  }
  for (let i = 0; i < (h / 18) * TH.nests * wf; i++) {
    const ax = (2 + R() * (w - 4)) | 0;
    const ay = (12 + R() * (h - 30)) | 0;
    for (let y = ay - 2; y <= ay + 2; y++) {
      for (let x = ax - 3; x <= ax + 3; x++) {
        if (y > 1 && y < h - 1 && x > 0 && x < w - 1 && Gt(x, y) === T.EMPTY && R() < 0.6) {
          S(x, y, T.CREEP);
        }
      }
    }
  }
  for (let y = 9; y <= 22; y++) {
    for (let x = 1; x < w - 1; x++) {
      S(x, y, T.EMPTY);
    }
  }
  for (const [px, py] of [
    [5, 12],
    [w - 7, 12],
    [5, 18],
    [w - 7, 18],
    [(w >> 1) - 1, 15],
  ]) {
    for (let y = py; y < py + 2; y++) {
      for (let x = px; x < px + 2; x++) {
        S(x, y, T.WALL);
      }
    }
  }
  world.arenaY = 23 * TS;
  for (let y = h - 9; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      S(x, y, T.EMPTY);
    }
  }
  openPockets(kc[h - 4], h - 4, R);
  const reach = reachable(kc[h - 4], h - 4);
  const nn = Math.max(
    G.obj.type === 'nests' ? 4 : 0,
    Math.min(Math.round((2 + G.sector * 0.8) * TH.nests), 12),
  );
  for (let i = 0; i < nn; i++) {
    for (let tries = 0; tries < 100; tries++) {
      const x = (2 + R() * (w - 4)) | 0;
      const y = (26 + R() * (h - 46)) | 0;
      const v = Gt(x, y);
      if ((v !== T.EMPTY && v !== T.CREEP) || !reach[y * w + x]) {
        continue;
      }
      for (let yy = y - 3; yy <= y + 3; yy++) {
        for (let xx = x - 3; xx <= x + 3; xx++) {
          if (
            yy > 1 &&
            yy < h - 1 &&
            xx > 0 &&
            xx < w - 1 &&
            Gt(xx, yy) === T.EMPTY &&
            Math.hypot(xx - x, yy - y) < 3.2 &&
            R() < 0.85
          ) {
            S(xx, yy, T.CREEP);
          }
        }
      }
      spawnEnemy('nest', x * TS + 8, y * TS + 8, true);
      break;
    }
  }
  if (TH.deco === 'bunker' || TH.deco === 'alien') {
    const nt = Math.min(3 + (G.sector >> 1), 8);
    for (let i = 0; i < nt; i++) {
      for (let tries = 0; tries < 40; tries++) {
        const x = (1 + R() * (w - 2)) | 0;
        const y = (26 + R() * (h - 46)) | 0;
        if (Gt(x, y) !== T.EMPTY || keep(x, y)) {
          continue;
        }
        if (!(solidT(Gt(x - 1, y)) || solidT(Gt(x + 1, y)) || solidT(Gt(x, y - 1)) || solidT(Gt(x, y + 1)))) {
          continue;
        }
        spawnEnemy('turret', x * TS + 8, y * TS + 8, true);
        break;
      }
    }
  }
  const ex = kc[3];
  for (let y = 2; y <= 8; y++) {
    for (let x = ex - 4; x <= ex + 4; x++) {
      S(x, y, T.EMPTY);
    }
  }
  for (let y = 3; y <= 4; y++) {
    for (let x = ex - 1; x <= ex + 1; x++) {
      S(x, y, T.EXIT);
    }
  }
  world.exit = { x: (ex - 1) * TS, y: 3 * TS, w: 48, h: 32 };
  placePlayer(kc[h - 4] * TS + 8, (h - 4) * TS + 8);
  placeObjectives(R, Gt, reach);
  decorate(R);
  buildMini();
  const ne = 8 + G.sector * 3;
  for (let i = 0; i < ne; i++) {
    for (let tries = 0; tries < 20; tries++) {
      const x = (1 + R() * (w - 2)) | 0;
      const y = (26 + R() * (h - 50)) | 0;
      const v = Gt(x, y);
      if (v !== T.EMPTY && v !== T.CREEP) {
        continue;
      }
      spawnEnemy(randType(R), x * TS + 8, y * TS + 8, true);
      break;
    }
  }
  for (let i = 0; i < 6; i++) {
    for (let tries = 0; tries < 20; tries++) {
      const x = (1 + R() * (w - 2)) | 0;
      const y = (12 + R() * (h - 30)) | 0;
      if (Gt(x, y) !== T.EMPTY) {
        continue;
      }
      pickups.push({
        type: i === 5 ? 'w2' : ['med', 'fuel', 'nade', 'fuel', 'med'][i],
        x: x * TS + 8,
        y: y * TS + 8,
        vy: 0,
        t: R() * 9,
      });
      break;
    }
  }
}
