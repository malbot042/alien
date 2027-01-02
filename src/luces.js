import { mk } from './util.js';

/**
 * Crea un degradado circular de 64x64, usado para luces y quemaduras.
 * @param col Color 'r,g,b'.
 * @param inner Posición (0 a 1) del tono intermedio.
 */
function radial(col, inner) {
  const c = mk(64, 64);
  const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, `rgba(${col},1)`);
  g.addColorStop(inner, `rgba(${col},.55)`);
  g.addColorStop(1, `rgba(${col},0)`);
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  return c;
}

export const LS = radial('255,255,255', 0.45);

export const GL = {
  b: radial('90,220,255', 0.3),
  o: radial('255,140,40', 0.3),
  g: radial('110,255,60', 0.3),
  p: radial('180,80,255', 0.3),
  y: radial('255,230,140', 0.3),
  r: radial('255,60,40', 0.3),
};

export const SCORCH = radial('0,0,0', 0.4);

export const LIT = [];
