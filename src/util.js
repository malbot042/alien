/** Crea un canvas fuera de pantalla. Se guarda en memoria normal: se lee y se copia más que se muestra. */
export const mk = (w, h) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  c.getContext('2d', { willReadFrequently: true });
  return c;
};

/** Limita `v` al intervalo [a, b]. */
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/** Número decimal al azar en [a, b). */
export const rand = (a, b) => a + Math.random() * (b - a);

/** Entero al azar entre a y b, ambos incluidos. */
export const rint = (a, b) => Math.floor(rand(a, b + 1));

/** Elemento al azar de una lista. */
export const pick = (a) => a[(Math.random() * a.length) | 0];

/**
 * Generador pseudoaleatorio con semilla (mulberry32): la misma semilla da siempre la misma secuencia.
 * Con él se crean los mapas y las casillas.
 * @param a Semilla entera.
 * @returns Función que devuelve un decimal en [0, 1).
 */
export function mulberry(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Valor fijo en [0, 1) para cada casilla, para variar el dibujo sin guardar nada. */
export function hash(x, y) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
