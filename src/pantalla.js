/*
 * PANTALLA — el aspecto de televisor CRT, con dos efectos de melonJS:
 *
 *   SceneEffect   solo sobre la escena: la deja en píxeles gordos, separa los colores y añade el brillo
 *                 difuso. También hace las interferencias del paso entre sectores.
 *   ScreenEffect  sobre todo, incluidos marcador y menús: líneas de barrido, rejilla RGB, bordes
 *                 oscuros, grano, banda que sube y parpadeo.
 *
 * Están escritos en GLSL, el lenguaje de WebGL. Con el renderer Canvas no hacen nada y el juego se ve sin
 * filtro.
 */
import { ShaderEffect } from 'melonjs';
import { G } from './estado.js';
import { CRT, H, PH, PW, SC, W } from './vista.js';

const SCENE_GLSL = `
uniform vec2 uGrid;
uniform float uSplit;
uniform float uQ;
uniform float uGlitch;
uniform float uSeed;
float rnd(vec2 p) {
  return fract(sin(dot(p, vec2(12.9898, 78.233)) + uSeed * 37.719) * 43758.5453);
}
// Color del píxel de juego que hay en uv, con las tiras desplazadas de la interferencia.
vec3 cell(vec2 uv) {
  vec2 c = floor(uv * uGrid);
  if (uGlitch > 0.0) {
    for (int i = 0; i < 8; i++) {
      float k = float(i);
      float y = floor(rnd(vec2(k, 1.0)) * uGrid.y);
      float h = 2.0 + floor(rnd(vec2(k, 2.0)) * 11.0);
      float o = floor((rnd(vec2(k, 3.0)) * 60.0 - 30.0) * uGlitch + 0.5);
      if (c.y >= y && c.y < y + h && c.x - o >= 0.0 && c.x - o < uGrid.x) {
        c.x -= o;
        break;
      }
    }
  }
  vec3 s = texture2D(uSampler, (c + 0.5) / uGrid).rgb;
  if (uGlitch > 0.0) {
    s = mix(s, vec3(rnd(floor(c * 0.5) + 9.0)), uGlitch * 0.85) * (1.0 - uGlitch * 0.5);
  }
  return s;
}
vec4 apply(vec4 color, vec2 uv) {
  vec3 s = cell(uv);
  if (uSplit > 0.0) {
    s.r = uv.x - uSplit < 0.0 ? 0.0 : cell(uv - vec2(uSplit, 0.0)).r;
    s.b = uv.x + uSplit > 1.0 ? 0.0 : cell(uv + vec2(uSplit, 0.0)).b;
  }
  if (uQ > 0.0) {
    vec3 b = vec3(0.0);
    float w = 0.0;
    for (int j = -2; j <= 2; j++) {
      for (int i = -2; i <= 2; i++) {
        vec2 d = vec2(float(i), float(j)) * 3.0;
        float g = exp(-dot(d, d) / 32.0);
        vec3 t = texture2D(uSampler, clamp(uv + d / uGrid, 0.0, 1.0)).rgb;
        b += clamp((t * 0.75 - 0.5) * 2.2 + 0.5, 0.0, 1.0) * g;
        w += g;
      }
    }
    s += b / w * 0.55 * uQ;
  }
  return vec4(min(s, vec3(1.0)), 1.0);
}
`;

const SCREEN_GLSL = `
uniform vec2 uSize;
uniform float uScale;
uniform float uQ;
uniform float uBand;
uniform float uFlash;
uniform float uSeed;
vec4 apply(vec4 color, vec2 uv) {
  vec3 s = color.rgb;
  // píxel real, contado desde arriba a la izquierda
  vec2 p = floor(vec2(uv.x, 1.0 - uv.y) * uSize);
  if (uScale >= 2.0) {
    float row = floor((p.y + 0.5) / uScale);
    float top = floor(row * uScale + 0.5);
    float end = floor((row + 1.0) * uScale + 0.5);
    if (p.y == end - 1.0) {
      s *= 1.0 - 0.42 * uQ;
    } else if (uScale >= 4.0 && (p.y == end - 2.0 || p.y == top)) {
      s *= 1.0 - 0.16 * uQ;
    }
  }
  if (uScale >= 3.0) {
    float m = mod(p.x, 3.0);
    vec3 ink = vec3(40.0 / 255.0);
    if (m < 1.0) { ink.r = 1.0; } else if (m < 2.0) { ink.g = 1.0; } else { ink.b = 1.0; }
    s = mix(s, ink, 0.05 * uQ);
  }
  float r0 = uSize.y * 0.4;
  float d = (length(p - uSize * 0.5) - r0) / (length(uSize) * 0.5 - r0);
  s *= 1.0 - 0.5 * clamp(d, 0.0, 1.0) * uQ;
  vec2 n = mod(p, 128.0);
  s = mix(s, vec3(fract(sin(dot(n, vec2(12.9898, 78.233)) + uSeed * 91.7) * 43758.5453)), 0.045 * uQ);
  float band = (p.y / uSize.y - uBand) / 0.18;
  s = mix(s, vec3(1.0), max(0.0, 0.5 - abs(band - 0.5)) * 0.05 * uQ);
  s = mix(s, vec3(1.0), uFlash * uQ);
  return vec4(s, color.a);
}
`;

class SceneEffect extends ShaderEffect {
  constructor(renderer) {
    super(renderer, { glsl: SCENE_GLSL }, 'highp');
  }

  /** Prepara el fotograma. */
  sync() {
    const q = CRT / 5;
    const t = G.transT;
    this.setUniform('uGrid', new Float32Array([W, H]));
    this.setUniform('uQ', q);
    this.setUniform('uSplit', q ? Math.round(Math.max(1, SC * 0.35) * q) / PW : 0);
    // La interferencia sube hasta el cambio de sector (0,75 s) y luego se va.
    const glitch = t < 0.75 ? t / 0.75 : Math.max(0, 1 - (t - 0.75) / 0.95);
    this.setUniform('uGlitch', G.state === 'trans' ? glitch : 0);
    this.setUniform('uSeed', Math.random());
  }
}

class ScreenEffect extends ShaderEffect {
  constructor(renderer) {
    super(renderer, { glsl: SCREEN_GLSL }, 'highp');
    this.grain = 0;
  }

  /** Prepara el fotograma. El grano cambia uno de cada dos. */
  sync() {
    if ((G.frame & 1) === 0) {
      this.grain = Math.random();
    }
    this.setUniform('uSize', new Float32Array([PW, PH]));
    this.setUniform('uScale', SC);
    this.setUniform('uQ', CRT / 5);
    this.setUniform('uBand', ((G.t * 0.18) % 1.4) - 0.2);
    this.setUniform('uFlash', Math.random() * 0.025);
    this.setUniform('uSeed', this.grain);
  }
}

/** Pone los dos efectos y devuelve la función que los actualiza en cada fotograma. */
export function addScreenEffects(app, scene) {
  const a = new SceneEffect(app.renderer);
  const b = new ScreenEffect(app.renderer);
  const gpu = a.enabled && b.enabled;
  // Con un único efecto melonJS no captura el contenedor si no se le pide, y el efecto no haría nada.
  scene.postEffectNeedsCapture = true;
  scene.addPostEffect(a);
  app.viewport.addPostEffect(b);
  return () => {
    if (gpu) {
      a.sync();
      b.sync();
    }
  };
}
