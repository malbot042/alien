/*
 * XENO MARINE — shooter retro con vista cenital, niveles infinitos
 * =================================================================
 *
 * Este archivo arranca melonJS, que se ocupa de la ventana, el renderer (WebGL o Canvas), el
 * bucle, la entrada, los efectos de pantalla y el contexto de audio. Las reglas del juego están en los
 * demás módulos:
 *
 *   lapiz, vista, pantalla, manchas      dibujo sobre melonJS, zoom y capas, filtro CRT, suelo manchado
 *   relieve, sprites, fuente, tiles      gráficos, creados por código al cargar
 *   ambientes, clima, luces              los seis escenarios
 *   audio, canciones                     efectos y música sintetizados
 *   estado, guardado, iniciales          estado global, partida guardada y récords
 *   mundo, mapa, minimapa, objetivos     colisiones, generación del mapa y misiones
 *   enemigos, jefes, rutas, combate      alienígenas, su camino hacia el jugador y el daño
 *   jugador, armas, apuntado             el marine
 *   proyectiles, efectos, objetos        balas, partículas y lo que se recoge
 *   habilidades, tienda                  mejoras entre sectores
 *   sector, bucle                        lógica de cada fotograma
 *   escena, marcador, menus              dibujo
 *   entrada                              teclado, ratón y táctil
 *
 * Cada fotograma: GameStage.update() -> update(dt), y después melonJS dibuja las tres capas: escena,
 * marcador y menú.
 *
 * Estados (G.state):
 *   title -> play <-> pause
 *   play  -> trans -> perk -> shop -> play      al completar un sector
 *   play  -> initials -> dead                   al morir (initials solo si entra en la tabla)
 *
 * Nombres cortos que se repiten:
 *   G  estado global      P   jugador             world  mapa actual
 *   T  tipos de casilla   TS  tamaño de casilla   TH     ambiente actual
 *   DF dificultad actual  W,H tamaño de la vista  ctx    lápiz con el que se dibuja
 *   pcx, pcy  centro del jugador                  tx, ty  coordenadas en casillas
 *   ox, oy    origen      dt  segundos del paso   R       generador de azar con semilla
 *
 * Unidades: píxeles, segundos y radianes (0 = derecha, positivo = hacia abajo).
 */
import { Application, Container, Renderable, Stage, state, timer, video } from 'melonjs';
import { update } from './bucle.js';
import { clearPressed, startInput, TOUCH } from './entrada.js';
import { G } from './estado.js';
import { drawSceneHUD, drawHUD } from './marcador.js';
import { drawWorld } from './escena.js';
import { loadHi, loadRun } from './guardado.js';
import { drawPerk } from './habilidades.js';
import { drawInitials } from './iniciales.js';
import { ctx } from './lapiz.js';
import { drawDead, drawPause, drawRotate, drawTitle, drawTitleBG, drawTransText } from './menus.js';
import { addScreenEffects } from './pantalla.js';
import { exposeTestHook } from './pruebas.js';
import { warmPoses } from './sprites.js';
import { drawShop } from './tienda.js';
import { checkView, H, HUD_L, layer, MENU_L, PH, PW, resize, W, applyView } from './vista.js';

/** Capa de dibujo del tamaño del canvas: prepara el lápiz y llama a `paint`. */
class Layer extends Renderable {
  constructor(paint) {
    super(0, 0, PW, PH);
    this.anchorPoint.set(0, 0);
    this.floating = true;
    this.alwaysUpdate = true;
    this.paint = paint;
  }

  update() {
    return true;
  }

  draw(renderer) {
    ctx.begin(renderer);
    this.paint();
    ctx.end();
  }
}

/** Con el móvil en vertical solo se pide girarlo. */
const mustRotate = () => TOUCH && innerHeight > innerWidth * 1.05;

/** La partida vista desde arriba, o el fondo del título, ampliada a píxeles gordos. */
function paintScene() {
  ctx.save();
  ctx.scale(PW / W, PH / H);
  if (G.state === 'title') {
    drawTitleBG();
  } else {
    drawWorld();
    drawSceneHUD();
  }
  ctx.restore();
}

/** Vida, munición, minimapa y avisos. */
function paintHUD() {
  if (G.state !== 'title' && !mustRotate()) {
    layer(HUD_L, G.state === 'trans' ? drawTransText : drawHUD);
  }
}

const MENUS = {
  title: drawTitle,
  perk: drawPerk,
  shop: drawShop,
  initials: drawInitials,
  pause: drawPause,
  dead: drawDead,
};

/** El menú del estado actual, si tiene. */
function paintMenu() {
  const menu = mustRotate() ? drawRotate : MENUS[G.state];
  if (menu) {
    layer(MENU_L, menu);
  }
}

/** La única pantalla de melonJS: dentro, G.state decide qué se actualiza y qué se dibuja. */
class GameStage extends Stage {
  onResetEvent(app) {
    this.app = app;
    // La escena va en su propio contenedor para que su efecto no toque el marcador ni los menús.
    this.scene = new Container(0, 0, PW, PH);
    this.scene.floating = true;
    this.scene.addChild(new Layer(paintScene), 0);
    app.world.addChild(this.scene, 0);
    app.world.addChild(new Layer(paintHUD), 1);
    app.world.addChild(new Layer(paintMenu), 2);
    this.syncEffects = addScreenEffects(app, this.scene);
    this.fit();
  }

  /** Pone el canvas y las capas al tamaño actual de la vista. */
  fit() {
    const { renderer, world, canvas } = this.app;
    if (canvas.width !== PW || canvas.height !== PH) {
      renderer.resize(PW, PH);
      this.app.viewport.resize(PW, PH);
      for (const c of [this.scene, ...this.scene.getChildren(), ...world.getChildren()]) {
        c.resize(PW, PH);
      }
    }
    const dpr = window.devicePixelRatio || 1;
    canvas.style.setProperty('--w', PW / dpr + 'px');
    canvas.style.setProperty('--h', PH / dpr + 'px');
  }

  /** Un fotograma: limita el paso a 33 ms y aplica la cámara lenta (G.slow). */
  update(ms) {
    let dt = Math.min(0.033, ms / 1000);
    if (G.slow > 0) {
      G.slow -= dt;
      dt *= 0.35;
    }
    update(dt);
    if (G.state !== 'play') {
      warmPoses(6);
    }
    checkView();
    clearPressed();
    this.fit();
    this.syncEffects();
    return true;
  }
}

/** Crea la aplicación de melonJS con WebGL o, si el equipo no puede, con Canvas (sin filtro CRT). */
async function createApp() {
  const options = {
    parent: 'screen',
    scale: 1,
    antiAlias: false,
    physic: 'none',
    backgroundColor: '#000000',
    consoleHeader: false,
  };
  try {
    const app = new Application(PW, PH, { ...options, renderer: video.WEBGL });
    await app.init();
    return app;
  } catch (e) {
    document.getElementById('screen').replaceChildren();
    const app = new Application(PW, PH, { ...options, renderer: video.CANVAS });
    await app.init();
    return app;
  }
}

/** Arranca el motor y entra en el juego. */
async function start() {
  resize();
  const app = await createApp();
  // Un paso por fotograma con su duración real, y pausa propia del juego al perder el foco.
  timer.interpolation = true;
  app.pauseOnBlur = false;
  app.resumeOnFocus = false;
  startInput(app);
  addEventListener('resize', applyView);
  loadHi();
  loadRun();
  exposeTestHook(app);
  state.set(state.PLAY, new GameStage());
  state.change(state.PLAY, true);
}

start();
