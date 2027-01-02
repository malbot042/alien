/*
 * VISTA — tamaño de la escena, zoom, capas de interfaz e intensidad del filtro CRT.
 *
 * La escena mide W x H píxeles de juego y se amplía SC veces hasta llenar el canvas (PW x PH píxeles
 * reales). El marcador y los menús tienen su propia escala, que no depende del zoom.
 */
import { mouse } from './entrada.js';
import { G, P, world } from './estado.js';
import { ctx } from './lapiz.js';
import { clamp } from './util.js';

// Niveles de zoom: [ancho mínimo visible, alto mínimo visible, nombre].
export const ZOOMS = [
  [384, 216, 'CERCA'],
  [480, 270, 'NORMAL'],
  [576, 324, 'LEJOS'],
  [672, 378, 'MUY LEJOS'],
];

/** Lee un entero guardado en el navegador; si falta o se sale de [0, max], devuelve `def`. */
function stored(key, max, def) {
  try {
    const v = parseInt(localStorage.getItem(key));
    return v >= 0 && v <= max ? v : def;
  } catch (e) {
    return def;
  }
}
export let ZI = stored('xenomarine_zoom', ZOOMS.length - 1, 2);
export let W = ZOOMS[ZI][0];
export let H = ZOOMS[ZI][1];
export const TS = 16;
export let PW = 1;
export let PH = 1;
export let SC = 1;
// Tamaño de la escena aunque W y H apunten en ese momento a una capa de interfaz.
let sceneW = W;
let sceneH = H;

/** Nivel de zoom en uso: en el título siempre el más cercano, porque el zoom solo afecta a la partida. */
const viewLevel = () => (G.state === 'title' ? 0 : ZI);
let curLevel = -1;
const ASP_MIN = 0.75;
const ASP_MAX = 2.4; // fuera de estas proporciones se dejan bandas negras

/**
 * Ajusta la escena a la ventana. La vista toma su proporción: el zoom fija el mínimo visible y el lado
 * que sobra enseña más mapa.
 */
export function resize() {
  const dpr = window.devicePixelRatio || 1;
  const iw = Math.max(1, innerWidth);
  const ih = Math.max(1, innerHeight);
  const asp = clamp(iw / ih, ASP_MIN, ASP_MAX);
  curLevel = viewLevel();
  const [bw, bh] = ZOOMS[curLevel];
  W = sceneW = Math.max(bw, 2 * Math.round((bh * asp) / 2));
  H = sceneH = Math.max(bh, 2 * Math.round(bw / asp / 2));
  PW = Math.max(1, Math.round(Math.min(iw, ih * asp) * dpr));
  PH = Math.max(1, Math.round(Math.min(ih, iw / asp) * dpr));
  SC = PH / H;
}

/** Aplica el tamaño de ventana y el zoom actuales sin que el puntero se mueva de sitio. */
export function applyView() {
  const ow = W;
  const oh = H;
  resize();
  mouse.x *= W / ow;
  mouse.y *= H / oh;
}

/** Vuelve a ajustar la vista si el zoom que toca ya no es el que se está usando. */
export function checkView() {
  if (viewLevel() !== curLevel) {
    applyView();
  }
}

/** Cambia el nivel de zoom (da la vuelta al pasarse), lo recuerda y avisa en pantalla. */
function setZoom(i) {
  ZI = (i + ZOOMS.length) % ZOOMS.length;
  try {
    localStorage.setItem('xenomarine_zoom', ZI);
  } catch (e) {}
  applyView();
  if (P && world && G.state !== 'title') {
    G.msg = 'VISTA';
    G.sub = ZOOMS[ZI][2];
    G.sub2 = '';
    G.msgT = 1.2;
  }
}
let zoomDir = -1;

/** Acerca un nivel; al llegar al tope cambia de sentido y aleja. */
export function zoomStep() {
  if (ZI + zoomDir < 0 || ZI + zoomDir >= ZOOMS.length) {
    zoomDir = -zoomDir;
  }
  setZoom(ZI + zoomDir);
}

/** Factor de zoom (1 o más) para alargar luces y distancias cuando se ve más mapa. */
export const zf = () => Math.max(1, (W / 384) * 0.9);

// Capas de interfaz. minW: ancho mínimo que debe caber, en píxeles de interfaz.
export const HUD_L = { minW: 384 };
export const MENU_L = { minW: 270 };
let curL = null;

/**
 * Dibuja una capa de interfaz. Mientras se ejecuta `fn`, W y H son los de la capa y no los de la escena.
 * @param L Capa: HUD_L (marcador) o MENU_L (menús, centrados y de 384x216).
 * @param fn Función que dibuja.
 */
export function layer(L, fn) {
  const k = Math.min(PW / L.minW, PH / 216);
  const whole = Math.floor(k);
  // Con escala entera las letras quedan perfectas; si se perdería mucho tamaño, se usa la exacta.
  const s = whole / k >= 0.85 ? whole : k;
  L.vw = PW / s;
  L.vh = PH / s;
  const menu = L === MENU_L;
  L.ox = menu ? Math.floor((L.vw - 384) / 2) : 0;
  L.oy = menu ? Math.floor((L.vh - 216) / 2) : 0;
  W = menu ? 384 : Math.floor(L.vw);
  H = menu ? 216 : Math.floor(L.vh);
  curL = L;
  ctx.save();
  ctx.scale(s, s);
  ctx.translate(L.ox, L.oy);
  try {
    fn();
  } finally {
    ctx.restore();
    W = sceneW;
    H = sceneH;
    curL = null;
  }
}

/** Rellena toda la capa actual con el color activo (fondo de los menús). */
export function fullRect() {
  ctx.fillRect(-curL.ox - 1, -curL.oy - 1, curL.vw + 2, curL.vh + 2);
}

/** X del ratón en coordenadas de menú. */
export const vmx = () => (mouse.x / sceneW) * MENU_L.vw - MENU_L.ox;

/** Y del ratón en coordenadas de menú. */
export const vmy = () => (mouse.y / sceneH) * MENU_L.vh - MENU_L.oy;

// Intensidad del filtro CRT: 0 (sin filtro) a 5 (completo).
export let CRT = stored('xenomarine_crt', 5, 5);

/** Cambia la intensidad del filtro CRT (0 a 5, cíclico) y la recuerda. */
export function setCRT(v) {
  CRT = (v + 6) % 6;
  try {
    localStorage.setItem('xenomarine_crt', CRT);
  } catch (e) {}
  if (G.state === 'play') {
    G.msg = 'CRT ' + CRT;
    G.sub = CRT ? '' : 'SIN FILTRO';
    G.sub2 = '';
    G.msgT = 1.2;
  }
}
