import { SFX } from './audio.js';
import { blast, damageCrate, damageEnemy, explode, hurt } from './combate.js';
import { decalSplat, popup, sparks } from './efectos.js';
import { STATIC } from './enemigos.js';
import {
  P,
  bullets,
  enemies,
  eproj,
  flames,
  nades,
  parts,
  setBullets,
  setEproj,
  setFlames,
  setNades,
} from './estado.js';
import { pk } from './habilidades.js';
import { solidAt, solidT, tget } from './mundo.js';
import { T } from './tiles.js';
import { pick, rand, rint } from './util.js';
import { TS } from './vista.js';

/**
 * Mueve las balas del jugador y de los aliados en tres pasos por fotograma, con rebotes, perforación y
 * críticos.
 */
export function updateBullets(dt) {
  for (const b of bullets) {
    b.life -= dt;
    if (b.life <= 0) {
      b.dead = true;
      continue;
    }
    for (let s = 0; s < 3 && !b.dead; s++) {
      const px = b.x;
      const py = b.y;
      b.x += (b.vx * dt) / 3;
      b.y += (b.vy * dt) / 3;
      const tx = Math.floor(b.x / TS);
      const ty = Math.floor(b.y / TS);
      const v = tget(tx, ty);
      if (solidT(v)) {
        if (v === T.CRATE) {
          damageCrate(tx, ty, b.dmg);
        }
        if (b.bounces > 0 && tget(Math.floor(b.x / TS), Math.floor(b.y / TS)) !== T.CRATE) {
          b.bounces--;
          const hx = solidAt(b.x, py);
          const hy = solidAt(px, b.y);
          if (hx || !hy) {
            b.vx = -b.vx;
          }
          if (hy || !hx) {
            b.vy = -b.vy;
          }
          b.x = px;
          b.y = py;
          sparks(px, py, 4, '#9af0ff');
          continue;
        }
        b.dead = true;
        sparks(px, py, 4, '#ffe9a0');
        break;
      }
      for (const e of enemies) {
        if (e.dead || e.under || (b.hit && b.hit.includes(e))) {
          continue;
        }
        if (b.x >= e.x - 1 && b.x <= e.x + e.w + 1 && b.y >= e.y - 1 && b.y <= e.y + e.h + 1) {
          const kb = e.type === 'brute' || e.type === 'nest' || e.type === 'boss' ? 0.02 : b.kb || 0.12;
          const crit = b.own && Math.random() < 0.12 * pk('critico');
          if (crit) {
            popup(b.x, b.y - 6, '¡CRITICO!', '#ffd23a');
            sparks(b.x, b.y, 8, '#ffd23a');
          }
          if (b.own && Math.random() < 0.2 * pk('incendio')) {
            e.burn = Math.max(e.burn, 2.2);
          }
          damageEnemy(e, b.dmg * (crit ? 3 : 1), b.vx * kb, b.vy * kb);
          sparks(b.x, b.y, 3, '#9dff6a');
          if (b.pierce > 0) {
            b.pierce--;
            b.hit.push(e);
            continue;
          }
          b.dead = true;
          break;
        }
      }
    }
  }
  setBullets(bullets.filter((b) => !b.dead));
}

/** Mueve las llamas, que frenan, crecen y queman lo que tocan. */
export function updateFlames(dt) {
  for (const f of flames) {
    f.life -= dt;
    const k = 1 - f.life / f.max;
    const dr = Math.max(0, 1 - 2.6 * dt);
    f.vx *= dr;
    f.vy *= dr;
    const nx = f.x + f.vx * dt;
    const ny = f.y + f.vy * dt;
    const tx = Math.floor(nx / TS);
    const ty = Math.floor(ny / TS);
    const tv = tget(tx, ty);
    if (solidT(tv)) {
      if (tv === T.CRATE && !f.hc) {
        damageCrate(tx, ty, 3);
        f.hc = true;
      }
      f.vx *= -0.2;
      f.vy *= -0.2;
      f.life = Math.min(f.life, f.max * 0.4);
    } else {
      f.x = nx;
      f.y = ny;
    }
    const rad = 2 + k * 6;
    for (const e of enemies) {
      if (e.dead || e.under) {
        continue;
      }
      if (f.x > e.x - rad && f.x < e.x + e.w + rad && f.y > e.y - rad && f.y < e.y + e.h + rad) {
        damageEnemy(e, (50 - 34 * k) * (e.type === 'nest' ? 1.3 : 1) * dt, 0, 0, true);
        e.burn = 2.2;
      }
    }
    if (f.life <= 0) {
      f.dead = true;
      if (Math.random() < 0.3) {
        parts.push({
          x: f.x,
          y: f.y,
          vx: f.vx * 0.3,
          vy: f.vy * 0.3,
          life: 0.7,
          max: 0.7,
          c: '#2b2b2b',
          sz: 4,
          drag: 1,
          fade: true,
        });
      }
    }
  }
  setFlames(flames.filter((f) => !f.dead));
}

/** Mueve las granadas: arco, rebotes y explosión al acabar la mecha o al tocar un enemigo. */
export function updateNades(dt) {
  for (const n of nades) {
    n.fuse -= dt;
    {
      if (n.z > 0 || n.vz > 0) {
        n.vz -= 420 * dt;
        n.z += n.vz * dt;
        if (n.z <= 0) {
          n.z = 0;
          if (n.vz < -60) {
            n.vz = -n.vz * 0.3;
            SFX.bounce();
          } else {
            n.vz = 0;
          }
          n.vx *= 0.6;
          n.vy *= 0.6;
        }
      } else {
        const d = Math.max(0, 1 - 4 * dt);
        n.vx *= d;
        n.vy *= d;
      }
      const nx = n.x + n.vx * dt;
      if (solidAt(nx, n.y)) {
        n.vx *= -0.5;
      } else {
        n.x = nx;
      }
      const ny = n.y + n.vy * dt;
      if (solidAt(n.x, ny)) {
        n.vy *= -0.5;
      } else {
        n.y = ny;
      }
    }
    n.rot += n.vx * dt * 0.2;
    for (const e of enemies) {
      if (
        !e.dead &&
        !e.sleep &&
        !e.under &&
        !STATIC[e.type] &&
        n.z < 8 &&
        n.x > e.x - 2 &&
        n.x < e.x + e.w + 2 &&
        n.y > e.y - 2 &&
        n.y < e.y + e.h + 2
      ) {
        n.fuse = Math.min(n.fuse, 0.04);
      }
    }
    if (n.fuse <= 0) {
      n.dead = true;
      const y = n.y - (n.z || 0);
      if (n.mini) {
        explode(n.x, y, 30, 45, 0);
      } else {
        explode(n.x, y, 48 * blast());
        if (pk('racimo')) {
          for (let i = 0; i < 3; i++) {
            const a = i * 2.094 + rand(-0.4, 0.4);
            nades.push({
              x: n.x,
              y: n.y,
              vx: Math.cos(a) * 75,
              vy: Math.sin(a) * 75,
              z: 0.1,
              vz: 95,
              fuse: rand(0.4, 0.55),
              rot: 0,
              mini: true,
            });
          }
        }
      }
    }
  }
  setNades(nades.filter((n) => !n.dead));
}

/** Mueve los proyectiles enemigos. */
export function updateEproj(dt) {
  for (const q of eproj) {
    q.life -= dt;
    q.x += q.vx * dt;
    q.y += q.vy * dt;
    if (Math.random() < dt * 30) {
      parts.push({
        x: q.x,
        y: q.y,
        vx: rand(-10, 10),
        vy: rand(-10, 10),
        life: 0.3,
        max: 0.3,
        c: q.c2 || (q.c === 't' ? '#ff9a3a' : '#5adc28'),
        sz: 1,
        glow: true,
      });
    }
    let hit = solidAt(q.x, q.y) || q.life <= 0;
    if (!hit && P.alive && q.x > P.x - 2 && q.x < P.x + P.w + 2 && q.y > P.y - 2 && q.y < P.y + P.h + 2) {
      hurt(q.dmg, q.x - q.vx * 0.05, q.y - q.vy * 0.05);
      hit = true;
    }
    if (hit) {
      q.dead = true;
      for (let i = 0; i < 8; i++) {
        const a = rand(0, 6.283);
        const s = rand(20, 80);
        parts.push({
          x: q.x,
          y: q.y,
          vx: Math.cos(a) * s,
          vy: Math.sin(a) * s,
          life: 0.35,
          max: 0.35,
          c: pick(['#7dff3a', '#3fae1a']),
          sz: rint(1, 2),
          drag: 3,
          glow: true,
        });
      }
      decalSplat(q.x, q.y, 'rgba(90,220,40,0.4)', 8, 5);
    }
  }
  setEproj(eproj.filter((q) => !q.dead));
}
