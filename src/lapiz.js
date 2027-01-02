/*
 * LÁPIZ — dibuja con el renderer de melonJS usando la API habitual de canvas.
 *
 * El resto del juego usa `ctx.fillRect`, `ctx.drawImage`, `ctx.fillStyle`… y aquí cada llamada se
 * convierte en un rectángulo con textura del motor. Para que la GPU los pinte en pocas tandas, los
 * sprites pequeños se copian a páginas de 512x512 y los rectángulos lisos usan un píxel blanco de esa
 * misma página, teñido del color que toque.
 */
import { CanvasRenderTarget, Color } from 'melonjs';
import { mk } from './util.js';

const PAGE = 512;
const pages = [];
const slots = new WeakMap();
let shelfX = 0;
let shelfY = 0;
let shelfH = 0;

/**
 * Canvas que cambia durante la partida (luces, minimapa, manchas). Tras pintar en él, llama a touch().
 * @param gpu true si se repinta entero en cada fotograma; los de retoques sueltos van mejor en memoria normal.
 */
export function liveCanvas(w, h, gpu = false) {
  const target = new CanvasRenderTarget(w, h, { context: '2d', transparent: true, willReadFrequently: !gpu });
  const c = target.canvas;
  c.target = target;
  c.dirty = false;
  return c;
}

/** Avisa de que un liveCanvas ha cambiado, para que se vuelva a subir a la GPU antes de usarlo. */
export const touch = (c) => {
  c.dirty = true;
};

/** Abre una página nueva; su esquina superior izquierda es un bloque blanco para los colores lisos. */
function newPage() {
  const c = liveCanvas(PAGE, PAGE);
  const x = c.getContext('2d');
  x.imageSmoothingEnabled = false;
  x.fillStyle = '#fff';
  x.fillRect(0, 0, 6, 6);
  pages.push(c);
  shelfX = 8;
  shelfY = 0;
  shelfH = 8;
  return c;
}

/** Busca sitio para un sprite en las páginas y lo copia, con el borde repetido para que no se cuele el vecino. */
function place(img) {
  const w = img.width + 2;
  const h = img.height + 2;
  let page = pages.at(-1) || newPage();
  if (shelfX + w > PAGE) {
    shelfX = 0;
    shelfY += shelfH;
    shelfH = 0;
  }
  if (shelfY + h > PAGE) {
    page = newPage();
  }
  const x = shelfX + 1;
  const y = shelfY + 1;
  const g = page.getContext('2d');
  const iw = img.width;
  const ih = img.height;
  g.drawImage(img, 0, 0, iw, 1, x, y - 1, iw, 1);
  g.drawImage(img, 0, ih - 1, iw, 1, x, y + ih, iw, 1);
  g.drawImage(img, 0, 0, 1, ih, x - 1, y, 1, ih);
  g.drawImage(img, iw - 1, 0, 1, ih, x + iw, y, 1, ih);
  g.drawImage(img, x, y);
  touch(page);
  shelfX += w;
  shelfH = Math.max(shelfH, h);
  const slot = { page, x, y };
  slots.set(img, slot);
  return slot;
}

/** Copia ya un sprite a las páginas, para que no haya que hacerlo al dibujarlo. */
export const reserve = (img) => slots.get(img) || place(img);

const colors = new Map();

/**
 * Color de melonJS para un color CSS: `tint` opaco y `alpha` aparte, que es como los quiere el renderer.
 * Se guardan los ya usados; la lista se vacía si crece demasiado.
 */
function colorOf(css) {
  let c = colors.get(css);
  if (!c) {
    if (colors.size > 3000) {
      colors.clear();
    }
    const tint = new Color().parseCSS(css);
    c = { tint, alpha: tint.alpha, css };
    tint.alpha = 1;
    colors.set(css, c);
  }
  return c;
}
const WHITE = { tint: new Color(255, 255, 255, 1), alpha: 1 };

/** Copia coloreada de una imagen blanca, para el renderer Canvas. */
function inked(img, color) {
  const key = color.tint.toHex();
  const all = (img.inked ||= {});
  if (!all[key]) {
    const c = (all[key] = mk(img.width, img.height));
    const x = c.getContext('2d');
    x.drawImage(img, 0, 0);
    x.globalCompositeOperation = 'source-in';
    x.fillStyle = key;
    x.fillRect(0, 0, c.width, c.height);
  }
  return all[key];
}

class Pen {
  /** Empieza a dibujar en un renderer, con todos los ajustes en su valor inicial. */
  begin(renderer) {
    this.r = renderer;
    // Sin GPU, teñir imágenes es lento: se usan rectángulos y letras ya coloreadas.
    this.slow = renderer.type.startsWith('CANVAS') || renderer.type === 'Canvas';
    this.fillStyle = '#000';
    this.strokeStyle = '#000';
    this.globalAlpha = 1;
    this.lineWidth = 1;
    this.stack = [];
    this.path = [];
    this.blend = 'source-over';
    renderer.setGlobalAlpha(1);
    renderer.setBlendMode('normal');
  }

  /** Devuelve el renderer a su estado normal para lo que dibuje melonJS después. */
  end() {
    this.r.setGlobalAlpha(1);
    this.r.clearTint();
    this.r.setBlendMode('normal');
  }

  get globalCompositeOperation() {
    return this.blend;
  }

  /** Solo se usan 'source-over' y 'lighter' (suma de luz). */
  set globalCompositeOperation(v) {
    this.blend = v;
    this.r.setBlendMode(v === 'lighter' ? 'additive' : 'normal');
  }

  save() {
    this.stack.push([this.fillStyle, this.strokeStyle, this.globalAlpha, this.lineWidth, this.blend]);
    this.r.save();
  }

  restore() {
    this.r.restore();
    const blend = this.blend;
    [this.fillStyle, this.strokeStyle, this.globalAlpha, this.lineWidth, this.blend] = this.stack.pop();
    if (blend !== this.blend) {
      this.globalCompositeOperation = this.blend;
    }
  }

  translate(x, y) {
    this.r.translate(x, y);
  }

  rotate(a) {
    this.r.rotate(a);
  }

  scale(x, y) {
    this.r.scale(x, y);
  }

  /** Pinta un trozo de imagen teñido de un color. Todo lo que se dibuja acaba aquí. */
  quad(img, sx, sy, sw, sh, dx, dy, dw, dh, color) {
    if (img.dirty) {
      img.dirty = false;
      img.target.invalidate(this.r);
    }
    this.r.setGlobalAlpha(color.alpha * this.globalAlpha);
    this.r.setTint(color.tint, 1);
    this.r.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
  }

  /** Rectángulo liso del color dado. */
  rect(x, y, w, h, css) {
    if (w <= 0 || h <= 0 || this.globalAlpha <= 0) {
      return;
    }
    const color = colorOf(css);
    if (this.slow) {
      this.r.setColor(color.tint);
      this.r.setGlobalAlpha(color.alpha * this.globalAlpha);
      this.r.fillRect(x, y, w, h);
      return;
    }
    this.quad(pages[0] || newPage(), 2, 2, 2, 2, x, y, w, h, color);
  }

  fillRect(x, y, w, h) {
    this.rect(x, y, w, h, this.fillStyle);
  }

  /** Igual que en canvas, con 3, 5 o 9 argumentos. */
  drawImage(img, a, b, c, d, e, f, g, h) {
    if (e !== undefined) {
      this.image(img, a, b, c, d, e, f, g, h, WHITE);
    } else {
      this.image(img, 0, 0, img.width, img.height, a, b, c ?? img.width, d ?? img.height, WHITE);
    }
  }

  /** Dibuja una imagen blanca teñida de un color (letras de la fuente). */
  stamp(img, x, y, w, h, css) {
    const color = colorOf(css);
    if (this.slow) {
      img = inked(img, color);
    }
    this.image(
      img,
      0,
      0,
      img.width,
      img.height,
      x,
      y,
      w,
      h,
      this.slow ? { ...WHITE, alpha: color.alpha } : color,
    );
  }

  image(img, sx, sy, sw, sh, dx, dy, dw, dh, color) {
    if (this.globalAlpha <= 0 || dw <= 0 || dh <= 0) {
      return;
    }
    if (img.target) {
      this.quad(img, sx, sy, sw, sh, dx, dy, dw, dh, color);
      return;
    }
    const s = reserve(img);
    this.quad(s.page, s.x + sx, s.y + sy, sw, sh, dx, dy, dw, dh, color);
  }

  beginPath() {
    this.path = [];
  }

  moveTo(x, y) {
    this.path.push([x, y]);
  }

  lineTo(x, y) {
    if (!this.path.length) {
      this.path.push([]);
    }
    this.path.at(-1).push(x, y);
  }

  /** Arco como serie de segmentos cortos. */
  arc(x, y, r, a0, a1) {
    const n = Math.max(8, Math.min(160, Math.ceil((r * Math.abs(a1 - a0)) / 3)));
    for (let i = 0; i <= n; i++) {
      const a = a0 + ((a1 - a0) * i) / n;
      this.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    }
  }

  /** Traza el camino: cada segmento es un rectángulo girado. */
  stroke() {
    const lw = this.lineWidth;
    for (const p of this.path) {
      for (let i = 0; i + 3 < p.length; i += 2) {
        const dx = p[i + 2] - p[i];
        const dy = p[i + 3] - p[i + 1];
        this.r.save();
        this.r.translate(p[i], p[i + 1]);
        this.r.rotate(Math.atan2(dy, dx));
        this.rect(0, -lw / 2, Math.hypot(dx, dy), lw, this.strokeStyle);
        this.r.restore();
      }
    }
  }

  /** Rellena el camino por filas de un píxel, lo que además respeta el aspecto pixelado. */
  fill() {
    for (const p of this.path) {
      let y0 = Infinity;
      let y1 = -Infinity;
      for (let i = 1; i < p.length; i += 2) {
        y0 = Math.min(y0, p[i]);
        y1 = Math.max(y1, p[i]);
      }
      for (let y = Math.round(y0); y < Math.round(y1); y++) {
        const cuts = [];
        const m = y + 0.5;
        for (let i = 0; i < p.length; i += 2) {
          const j = (i + 2) % p.length;
          const ya = p[i + 1];
          const yb = p[j + 1];
          if (ya <= m !== yb <= m) {
            cuts.push(p[i] + ((m - ya) / (yb - ya)) * (p[j] - p[i]));
          }
        }
        cuts.sort((a, b) => a - b);
        for (let k = 0; k + 1 < cuts.length; k += 2) {
          const x = Math.round(cuts[k]);
          this.rect(x, y, Math.round(cuts[k + 1]) - x, 1, this.fillStyle);
        }
      }
    }
  }
}

/** El lápiz con el que dibuja todo el juego. */
export const ctx = new Pen();
