/*
 * ENTRADA — teclado, ratón y pantalla táctil, a partir de los eventos de melonJS.
 *
 *   keys     teclas que están pulsadas ahora
 *   pressed  lo que se ha pulsado en este fotograma; también 'lmb' y 'rmb' (ratón) y 'pada', 'padl'… (mando)
 *   mouse    puntero, en píxeles de la escena
 *   TCH      dedos y joysticks táctiles
 */
import { event, input } from 'melonjs';
import { setAimMode } from './apuntado.js';
import { cycleWeapon } from './armas.js';
import { auInit, setFlame } from './audio.js';
import { G, P } from './estado.js';
import { text } from './fuente.js';
import { ctx } from './lapiz.js';
import { clamp } from './util.js';
import { H, HUD_L, W, zoomStep } from './vista.js';

export const keys = {};
export const pressed = {};
export const mouse = { x: W / 2, y: H / 2, down: false };

/** Olvida lo pulsado; se llama al acabar cada fotograma. */
export function clearPressed() {
  for (const k in pressed) {
    delete pressed[k];
  }
}

let screen = null;

/** Posición de un puntero en píxeles de la escena. */
function scenePos(e) {
  const r = screen.getBoundingClientRect();
  return [
    clamp(((e.clientX - r.left) / r.width) * W, 0, W - 1),
    clamp(((e.clientY - r.top) / r.height) * H, 0, H - 1),
  ];
}

/** Registra las teclas del juego: letras, números y las especiales. */
function bindKeys() {
  const K = input.KEY;
  const names = {
    ENTER: 'enter',
    ESC: 'escape',
    SPACE: ' ',
    SHIFT: 'shift',
    BACKSPACE: 'backspace',
    LEFT: 'arrowleft',
    RIGHT: 'arrowright',
    UP: 'arrowup',
    DOWN: 'arrowdown',
  };
  for (const k in names) {
    input.bindKey(K[k], names[k]);
  }
  // El último argumento deja pasar los atajos del navegador, como Ctrl+R.
  for (const c of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789') {
    input.bindKey(c.charCodeAt(0), c.toLowerCase(), false, false);
  }
  input.bindKey(189, '-', false, false);
  input.bindKey(192, 'ñ', false, false);
}

/** Botones del ratón. Se miran en cada evento porque el navegador no avisa aparte del segundo botón. */
function mouseButtons(e) {
  const left = !!(e.buttons & 1);
  const right = !!(e.buttons & 2);
  if (left && !mouse.down) {
    pressed.lmb = true;
  }
  if (right && !mouse.right) {
    pressed.rmb = true;
  }
  mouse.down = left;
  mouse.right = right;
}

/** Empieza a escuchar al jugador. */
export function startInput(app) {
  screen = app.canvas;
  bindKeys();
  event.on(event.KEYDOWN, (k) => {
    if (k) {
      if (!keys[k]) {
        pressed[k] = true;
      }
      keys[k] = true;
    }
    auInit();
  });
  event.on(event.KEYUP, (k) => {
    keys[k] = false;
  });
  input.registerPointerEvent('pointerdown', app.viewport, (p) => {
    const e = p.event;
    auInit();
    if (e.pointerType === 'touch') {
      touchStart(e);
      return;
    }
    setAimMode('mouse');
    [mouse.x, mouse.y] = scenePos(e);
    mouseButtons(e);
  });
  event.on(event.POINTERMOVE, ({ event: e }) => {
    if (e.pointerType === 'touch') {
      touchMove(e);
      return;
    }
    if (Math.abs(e.movementX || 0) + Math.abs(e.movementY || 0) > 0) {
      setAimMode('mouse');
      G.mouseMoved = true;
    }
    [mouse.x, mouse.y] = scenePos(e);
    mouseButtons(e);
  });
  const up = ({ event: e }) => {
    if (e.pointerType === 'touch') {
      touchEnd(e);
    } else {
      mouseButtons(e);
    }
  };
  event.on(event.POINTERUP, up);
  event.on(event.POINTERCANCEL, up);
  input.registerPointerEvent('wheel', app.viewport, (p) => {
    if (G.state === 'play' && P) {
      cycleWeapon(p.deltaY > 0 ? 1 : -1);
    }
  });
  screen.addEventListener('contextmenu', (e) => e.preventDefault());
  event.on(event.BLUR, () => {
    mouse.down = false;
    for (const k in keys) {
      keys[k] = false;
    }
    if (G.state === 'play') {
      G.state = 'pause';
      setFlame(false);
    }
  });
}

// ---------- táctil ----------
export let TOUCH = false;
export const TCH = { mx: 0, my: 0, fire: false, aim: 0, ids: {} };
const TBTN = [
  { id: 'dash', dx: 24, dy: 26, r: 13, l: 'ESQ', c: '#7fe6ff' },
  { id: 'nade', dx: 54, dy: 48, r: 11, l: 'GRN', c: '#7dff3a' },
  { id: 'wpn', dx: 24, dy: 62, r: 11, l: 'ARM', c: '#ffd23a' },
  { id: 'pause', dx: -1, dy: 9, r: 8, l: 'II', c: '#c8d0c0' },
  { id: 'zoom', dx: -2, dy: 9, r: 8, l: 'Z', c: '#7fe6ff' },
];

/**
 * Los controles tactiles usan la escala del marcador, no la del zoom
 * Coloca los botones táctiles.
 */
function placeBtns() {
  const w = Math.floor(HUD_L.vw);
  const h = Math.floor(HUD_L.vh);
  for (const b of TBTN) {
    b.x = b.dx === -1 ? w / 2 - 12 : b.dx === -2 ? w / 2 + 12 : w - b.dx;
    b.y = h - b.dy;
  }
}

/** Pasa de coordenadas de la escena a las del marcador. */
const toHud = (x, y) => [(x / W) * HUD_L.vw, (y / H) * HUD_L.vh];
/** Calcula movimiento y disparo a partir de los dedos apoyados. */
function recomputeTouch() {
  TCH.mx = TCH.my = 0;
  TCH.fire = false;
  for (const id in TCH.ids) {
    const o = TCH.ids[id];
    if (o.k === 'move' || o.k === 'aim') {
      let dx = o.x - o.ox;
      let dy = o.y - o.oy;
      let d = Math.hypot(dx, dy);
      if (d > 28) {
        o.ox = o.x - (dx / d) * 28;
        o.oy = o.y - (dy / d) * 28;
        dx = o.x - o.ox;
        dy = o.y - o.oy;
        d = 28;
      }
      if (o.k === 'move' && d > 3) {
        const m = Math.min(1, d / 20);
        TCH.mx = (dx / d) * m;
        TCH.my = (dy / d) * m;
      }
      if (o.k === 'aim' && d > 5) {
        TCH.aim = Math.atan2(dy, dx);
        TCH.fire = true;
      }
    }
  }
}

/** Un dedo toca la pantalla: pulsa un botón, o es un joystick según la mitad que toque. */
function touchStart(e) {
  if (!TOUCH) {
    TOUCH = true;
    try {
      const de = document.documentElement;
      (de.requestFullscreen || de.webkitRequestFullscreen || (() => {})).call(de)?.catch(() => {});
    } catch (err) {}
  }
  const [x, y] = scenePos(e);
  const id = e.pointerId;
  if (G.state !== 'play') {
    mouse.x = x;
    mouse.y = y;
    G.mouseMoved = true;
    setAimMode('mouse');
    pressed.lmb = true;
    TCH.ids[id] = { k: 'ui' };
    return;
  }
  const [hx, hy] = toHud(x, y);
  placeBtns();
  const b = TBTN.find((b) => Math.hypot(hx - b.x, hy - b.y) < b.r + 5);
  if (!b) {
    TCH.ids[id] = { k: x < W * 0.45 ? 'move' : 'aim', ox: hx, oy: hy, x: hx, y: hy };
    recomputeTouch();
    return;
  }
  TCH.ids[id] = { k: 'btn' };
  b.on = 0.15;
  if (b.id === 'dash') {
    pressed.pada = true;
  } else if (b.id === 'nade') {
    pressed.g = true;
  } else if (b.id === 'wpn') {
    cycleWeapon(1);
  } else if (b.id === 'zoom') {
    zoomStep();
  } else {
    pressed.p = true;
  }
}

/** Un dedo se mueve. */
function touchMove(e) {
  const o = TCH.ids[e.pointerId];
  if (!o) {
    return;
  }
  const [x, y] = scenePos(e);
  [o.x, o.y] = toHud(x, y);
  if (o.k === 'ui') {
    mouse.x = x;
    mouse.y = y;
  }
  recomputeTouch();
}

/** Un dedo se levanta. */
function touchEnd(e) {
  delete TCH.ids[e.pointerId];
  recomputeTouch();
}

/** Dibuja los joysticks y botones táctiles. */
export function drawTouch() {
  for (const id in TCH.ids) {
    const o = TCH.ids[id];
    if (o.k !== 'move' && o.k !== 'aim') {
      continue;
    }
    const c = o.k === 'move' ? 'rgba(127,230,255,' : 'rgba(255,120,80,';
    ctx.strokeStyle = c + '0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(Math.round(o.ox), Math.round(o.oy), 28, 0, 6.283);
    ctx.stroke();
    ctx.fillStyle = c + '0.45)';
    ctx.beginPath();
    ctx.arc(Math.round(o.x), Math.round(o.y), 9, 0, 6.283);
    ctx.fill();
  }
  if (!Object.values(TCH.ids).some((o) => o.k === 'move')) {
    ctx.strokeStyle = 'rgba(127,230,255,0.18)';
    ctx.beginPath();
    ctx.arc(46, H - 60, 24, 0, 6.283);
    ctx.stroke();
    text('MOVER', 46, H - 63, 'rgba(127,230,255,0.35)', 1, 'center', null);
  }
  if (!Object.values(TCH.ids).some((o) => o.k === 'aim')) {
    ctx.strokeStyle = 'rgba(255,120,80,0.18)';
    ctx.beginPath();
    ctx.arc(W - 100, H - 70, 24, 0, 6.283);
    ctx.stroke();
    text('DISPARAR', W - 100, H - 73, 'rgba(255,120,80,0.35)', 1, 'center', null);
  }
  placeBtns();
  for (const b of TBTN) {
    b.on = (b.on || 0) - 1 / 60;
    const act = b.on > 0;
    ctx.fillStyle = act ? b.c : 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, 6.283);
    ctx.fill();
    ctx.strokeStyle = b.c;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, 6.283);
    ctx.stroke();
    if (b.id === 'dash' && P.dashCd > 0) {
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.beginPath();
      ctx.moveTo(b.x, b.y);
      ctx.arc(b.x, b.y, b.r, -1.57, -1.57 + 6.283 * clamp(P.dashCd / 0.85, 0, 1));
      ctx.fill();
    }
    text(b.id === 'nade' ? 'G' + P.nades : b.l, b.x, b.y - 2, act ? '#000' : b.c, 1, 'center', null);
  }
}
