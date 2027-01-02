/*
 * MANCHAS — lo que queda pintado en el suelo durante todo el sector: sangre, quemaduras y adornos.
 *
 * El mapa entero sería una textura enorme que habría que volver a subir a la GPU con cada gota. Por eso
 * se divide en trozos de 256x256: se crean al usarse y solo se sube el que cambia.
 */
import { ctx, liveCanvas, touch } from './lapiz.js';

const SIZE = 256;
const spare = []; // trozos de sectores anteriores, para reutilizarlos

export class Stains {
  /** @param w,h Tamaño del mapa en píxeles. */
  constructor(w, h) {
    this.width = w;
    this.height = h;
    this.cols = Math.ceil(w / SIZE);
    this.rows = Math.ceil(h / SIZE);
    this.chunks = [];
    this.fillStyle = '#000';
    this.globalAlpha = 1;
  }

  /** Ejecuta `fn(contexto, x, y)` en cada trozo que toca el rectángulo, con su posición relativa al trozo. */
  each(x, y, w, h, fn) {
    const c1 = Math.min(this.cols - 1, Math.floor((x + w - 1) / SIZE));
    const r1 = Math.min(this.rows - 1, Math.floor((y + h - 1) / SIZE));
    for (let r = Math.max(0, Math.floor(y / SIZE)); r <= r1; r++) {
      for (let c = Math.max(0, Math.floor(x / SIZE)); c <= c1; c++) {
        const i = r * this.cols + c;
        const chunk = (this.chunks[i] ||= spare.pop() || liveCanvas(SIZE, SIZE));
        const g = chunk.getContext('2d');
        g.fillStyle = this.fillStyle;
        g.globalAlpha = this.globalAlpha;
        fn(g, x - c * SIZE, y - r * SIZE);
        touch(chunk);
      }
    }
  }

  fillRect(x, y, w, h) {
    this.each(x, y, w, h, (g, px, py) => g.fillRect(px, py, w, h));
  }

  drawImage(img, x, y, w, h) {
    this.each(x, y, w, h, (g, px, py) => g.drawImage(img, px, py, w, h));
  }

  /** Dibuja los trozos que se ven en la vista (x, y, w, h). */
  render(x, y, w, h) {
    const c1 = Math.min(this.cols - 1, Math.floor((x + w) / SIZE));
    const r1 = Math.min(this.rows - 1, Math.floor((y + h) / SIZE));
    for (let r = Math.max(0, Math.floor(y / SIZE)); r <= r1; r++) {
      for (let c = Math.max(0, Math.floor(x / SIZE)); c <= c1; c++) {
        const chunk = this.chunks[r * this.cols + c];
        if (chunk) {
          ctx.drawImage(chunk, c * SIZE, r * SIZE);
        }
      }
    }
  }

  /** Limpia los trozos y los deja listos para el mapa siguiente. */
  release() {
    for (const chunk of this.chunks) {
      if (chunk) {
        const g = chunk.getContext('2d');
        g.globalAlpha = 1;
        g.clearRect(0, 0, SIZE, SIZE);
        touch(chunk);
        spare.push(chunk);
      }
    }
    this.chunks = [];
  }
}
