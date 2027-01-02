import { audio } from 'melonjs';
import { TH, THEMES } from './ambientes.js';
import { BOSS_SONG, SONGS } from './canciones.js';
import { G, world } from './estado.js';
import { rand } from './util.js';

export const AU = { ctx: null, on: true, flameG: null, hitT: 0 };

/**
 * Arranca el audio. El navegador solo lo permite tras un gesto del usuario, por eso se llama en cada
 * pulsación; si ya existe, solo lo reanuda.
 */
export function auInit() {
  if (AU.ctx) {
    if (AU.ctx.state === 'suspended') {
      AU.ctx.resume();
    }
    return;
  }
  const a = audio.getAudioContext();
  const out = audio.getMasterGain();
  if (!a || !out) {
    return;
  }
  AU.ctx = a;
  AU.master = a.createGain();
  AU.master.gain.value = AU.on ? 0.55 : 0;
  AU.master.connect(out);
  const comp = a.createDynamicsCompressor();
  comp.connect(AU.master);
  AU.sfx = a.createGain();
  AU.sfx.gain.value = 0.9;
  AU.sfx.connect(comp);
  AU.mus = a.createGain();
  AU.mus.gain.value = 0.2;
  AU.mus.connect(comp);
  const len = a.sampleRate;
  AU.nb = a.createBuffer(1, len, a.sampleRate);
  const d = AU.nb.getChannelData(0);
  for (let i = 0; i < len; i++) {
    d[i] = Math.random() * 2 - 1;
  }
  const s = a.createBufferSource();
  s.buffer = AU.nb;
  s.loop = true;
  const f = a.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = 420;
  f.Q.value = 0.6;
  const g = a.createGain();
  g.gain.value = 0;
  s.connect(f);
  f.connect(g);
  g.connect(AU.sfx);
  s.start();
  AU.flameG = g;
  startMusic();
}

/**
 * Sonido de ruido filtrado (disparos, explosiones).
 * @param dur Duración en segundos.
 * @param f0 Frecuencia inicial del filtro.
 * @param f1 Frecuencia final.
 * @param type Tipo de filtro.
 * @param vol Volumen.
 * @param q Resonancia.
 * @param delay Espera antes de sonar.
 */
export function nz(dur, f0, f1, type, vol, q = 1, delay = 0) {
  const a = AU.ctx;
  if (!a) {
    return;
  }
  const t = a.currentTime + delay;
  const s = a.createBufferSource();
  s.buffer = AU.nb;
  const f = a.createBiquadFilter();
  f.type = type;
  f.Q.value = q;
  f.frequency.setValueAtTime(f0, t);
  f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  const g = a.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  s.connect(f);
  f.connect(g);
  g.connect(AU.sfx);
  s.start(t, Math.random() * 0.5);
  s.stop(t + dur + 0.05);
}

/**
 * Tono que va de una frecuencia a otra.
 * @param type Forma de onda.
 * @param f0 Frecuencia inicial.
 * @param f1 Frecuencia final.
 * @param dur Duración en segundos.
 * @param vol Volumen.
 * @param delay Espera antes de sonar.
 */
export function tn(type, f0, f1, dur, vol, delay = 0) {
  const a = AU.ctx;
  if (!a) {
    return;
  }
  const t = a.currentTime + delay;
  const o = a.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  const g = a.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g);
  g.connect(AU.sfx);
  o.start(t);
  o.stop(t + dur + 0.05);
}

/** Canción que toca ahora: la del jefe si está vivo, la del ambiente o la del título. */
export function curSong() {
  if (G.state === 'title' || G.state === 'dead' || !world) {
    return SONGS[0];
  }
  if (G.boss && !G.boss.dead && (G.state === 'play' || G.state === 'pause')) {
    return BOSS_SONG;
  }
  return SONGS[THEMES.indexOf(TH)] || SONGS[0];
}

/**
 * Secuenciador de música: cada 50 ms programa por adelantado los próximos pasos. G.inten (enemigos
 * cerca) añade capas de melodía y percusión.
 */
function startMusic() {
  const a = AU.ctx;
  const mf = (m) => 440 * Math.pow(2, (m - 69) / 12);
  let step = 0;
  let next = a.currentTime + 0.2;
  const note = (type, f, t, dur, vol, lp) => {
    const o = a.createOscillator();
    o.type = type;
    o.frequency.value = f;
    const fl = a.createBiquadFilter();
    fl.type = 'lowpass';
    fl.frequency.value = lp;
    const g = a.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(fl);
    fl.connect(g);
    g.connect(AU.mus);
    o.start(t);
    o.stop(t + dur + 0.02);
  };
  const noise = (t, dur, vol, hp, bp) => {
    const s = a.createBufferSource();
    s.buffer = AU.nb;
    const f = a.createBiquadFilter();
    f.type = bp ? 'bandpass' : 'highpass';
    f.frequency.value = hp;
    const g = a.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f);
    f.connect(g);
    g.connect(AU.mus);
    s.start(t, Math.random() * 0.5);
    s.stop(t + dur + 0.02);
  };
  const drop = (t, f0, f1, dur, vol, type = 'sine') => {
    const o = a.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = a.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur + 0.03);
    o.connect(g);
    g.connect(AU.mus);
    o.start(t);
    o.stop(t + dur + 0.05);
  };
  const kick = (t) => drop(t, 130, 40, 0.15, 0.7);
  const tom = (t, f) => drop(t, f, f * 0.55, 0.22, 0.45);
  const metal = (t) => {
    drop(t, 820, 760, 0.08, 0.12, 'square');
    noise(t, 0.1, 0.25, 3200, 1);
  };
  const drums = (st, s, t, I) => {
    const hat = (v) => noise(t, 0.03, v, 7000);
    const h2 = s % 2 === 0 || I > 0.25;
    switch (st) {
      case 'rock':
        if (s % 8 === 0) {
          kick(t);
        }
        if (s % 8 === 4) {
          noise(t, 0.12, 0.25, 1500);
        }
        if (h2) {
          hat(0.07);
        }
        break;
      case 'tribal':
        if ([0, 3, 6, 10, 12].includes(s)) {
          tom(t, s % 6 === 0 ? 150 : 105);
        }
        if (s === 8) {
          kick(t);
        }
        if (s % 2 === 1 || I > 0.25) {
          noise(t, 0.05, 0.07, 5000);
        }
        break;
      case 'industrial':
        if (s % 4 === 0) {
          kick(t);
        }
        if (s % 8 === 4) {
          metal(t);
        }
        if (h2) {
          hat(0.06);
        }
        break;
      case 'heavy':
        if (s === 0 || s === 10) {
          kick(t);
        }
        if (s === 8) {
          noise(t, 0.22, 0.3, 900);
        }
        if (s % 4 === 0 || I > 0.25) {
          hat(0.05);
        }
        break;
      case 'synth':
        if (s % 8 === 0) {
          kick(t);
        }
        if (s % 8 === 4) {
          noise(t, 0.08, 0.2, 2500, 1);
        }
        if (h2) {
          hat(0.05);
        }
        break;
      case 'pulse':
        if (s % 8 === 0 || s % 8 === 2) {
          kick(t);
        }
        if (s === 12) {
          noise(t, 0.1, 0.15, 1200);
        }
        if (I > 0.25 && s % 2 === 0) {
          hat(0.05);
        }
        break;
      case 'boss':
        if (s % 2 === 0) {
          kick(t);
        }
        if (s % 8 === 4) {
          noise(t, 0.12, 0.3, 1500);
        }
        hat(0.07);
        if (s === 14 || s === 15) {
          noise(t, 0.06, 0.2, 1800);
        }
        break;
    }
  };
  setInterval(() => {
    if (a.state !== 'running') {
      return;
    }
    if (next < a.currentTime) {
      next = a.currentTime + 0.05;
    }
    while (next < a.currentTime + 0.25) {
      const S = curSong();
      const spb = 60 / S.bpm / 2;
      const t = next;
      const s = step % 16;
      const bar = (step >> 4) % 4;
      const I = G.state === 'play' ? G.inten || 0 : 0;
      const root = S.root + S.prog[bar];
      const bn = S.bass[s];
      if (bn >= 0) {
        note(S.wave, mf(root + bn), t, spb * 0.9, 0.15, S.wave === 'sawtooth' ? 520 : 650);
      }
      drums(S.drum, s, t, I);
      if ((step % 64 >= 32 || I > 0.5 || S === BOSS_SONG) && step % 2 === 0) {
        const ch = S.chord[bar];
        note(S.lead, mf(root + 24 + ch[(step >> 1) % 3]), t, spb * 1.8, 0.055 + I * 0.03, 3000);
      }
      if ((I > 0.75 || S === BOSS_SONG) && step % 4 === 2) {
        note('square', mf(root + 36 + S.chord[bar][2]), t, spb * 0.5, 0.035, 4000);
      }
      step++;
      next += spb;
    }
  }, 50);
}

export const SFX = {
  shot() {
    nz(0.08, 2600, 500, 'bandpass', 0.32, 0.8);
    tn('square', 190, 55, 0.07, 0.07);
  },
  boom() {
    nz(0.9, 1400, 50, 'lowpass', 1.0, 0.7);
    tn('sine', 110, 28, 0.6, 0.6);
  },
  screech() {
    tn('sawtooth', rand(800, 1200), rand(180, 300), 0.28, 0.05);
    tn('square', rand(500, 700), rand(120, 200), 0.22, 0.03, 0.02);
  },
  hit() {
    const n = performance.now();
    if (n - AU.hitT < 45) {
      return;
    }
    AU.hitT = n;
    nz(0.05, 4000, 1500, 'highpass', 0.12, 1);
  },
  die() {
    nz(0.3, 1800, 150, 'bandpass', 0.35, 2);
    tn('sawtooth', 500, 50, 0.3, 0.06);
  },
  hurt() {
    tn('square', 240, 60, 0.22, 0.16);
    nz(0.1, 900, 300, 'lowpass', 0.2);
  },
  pick() {
    tn('square', 660, 660, 0.06, 0.08);
    tn('square', 990, 990, 0.06, 0.08, 0.06);
    tn('square', 1320, 1320, 0.1, 0.08, 0.12);
  },
  reload() {
    tn('square', 1500, 1400, 0.02, 0.07);
    tn('square', 700, 650, 0.04, 0.08, 0.3);
    tn('square', 1800, 1700, 0.03, 0.09, 0.95);
  },
  nade() {
    tn('triangle', 600, 250, 0.12, 0.1);
  },
  bounce() {
    tn('square', 900, 700, 0.02, 0.04);
  },
  crate() {
    nz(0.18, 900, 250, 'bandpass', 0.35, 1.5);
  },
  sw() {
    tn('square', 400, 600, 0.05, 0.06);
  },
  empty() {
    tn('square', 200, 190, 0.04, 0.06);
  },
  trans() {
    tn('sawtooth', 60, 900, 0.9, 0.08);
    nz(1.3, 5000, 400, 'bandpass', 0.25, 0.4);
  },
  spit() {
    nz(0.15, 1200, 400, 'bandpass', 0.2, 3);
  },
  roar() {
    tn('sawtooth', 90, 40, 0.8, 0.12);
    tn('sawtooth', 140, 60, 0.7, 0.08, 0.05);
    nz(0.8, 700, 120, 'bandpass', 0.3, 1.5);
  },
  tshot() {
    tn('square', 900, 300, 0.06, 0.05);
    nz(0.05, 3000, 1000, 'bandpass', 0.12, 1);
  },
  shotgun() {
    nz(0.22, 1800, 200, 'lowpass', 0.7, 0.7);
    tn('square', 140, 40, 0.15, 0.12);
  },
  buy() {
    tn('square', 523, 523, 0.06, 0.08);
    tn('square', 784, 784, 0.1, 0.08, 0.07);
  },
  deny() {
    tn('square', 160, 120, 0.15, 0.08);
  },
  dash() {
    nz(0.16, 3200, 500, 'bandpass', 0.28, 1.2);
    tn('sine', 300, 700, 0.1, 0.05);
  },
};

/** Enciende o apaga el sonido continuo del lanzallamas. */
export function setFlame(on) {
  if (AU.flameG) {
    AU.flameG.gain.setTargetAtTime(on ? 0.4 : 0, AU.ctx.currentTime, 0.03);
  }
}

/** Activa o silencia todo el sonido. */
export function toggleMute() {
  AU.on = !AU.on;
  if (AU.master) {
    AU.master.gain.value = AU.on ? 0.55 : 0;
  }
}
