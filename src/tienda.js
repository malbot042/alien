import { aimMode } from './apuntado.js';
import { SFX } from './audio.js';
import { TOUCH, pressed } from './entrada.js';
import { G, P } from './estado.js';
import { text } from './fuente.js';
import { saveRun } from './guardado.js';
import { ctx } from './lapiz.js';
import { WPN } from './sprites.js';
import { H, W, fullRect, vmx, vmy } from './vista.js';

// Armería. 'base' es el precio del primer nivel, 'max' el nivel máximo y 'cons' marca consumibles.
export const SHOP = [
  { id: 'hp', n: 'BLINDAJE CORPORAL', d: '+25 DE VIDA MAXIMA', base: 60, max: 4 },
  { id: 'arm', n: 'PLACAS CERAMICAS', d: '-10% DE DAÑO RECIBIDO', base: 80, max: 3 },
  { id: 'mag', n: 'CARGADOR AMPLIADO', d: '+10 BALAS POR CARGADOR', base: 50, max: 3 },
  { id: 'spd', n: 'SERVOMOTORES', d: '+8% DE VELOCIDAD', base: 70, max: 3 },
  { id: 'rof', n: 'MEJORA DE AMETRALLADORA', d: 'MAS DISPAROS Y CADENCIA', base: 90, max: 2 },
  { id: 'nade', n: '2 GRANADAS', d: 'CONSUMIBLE (MAX 9)', base: 30, cons: true },
  { id: 'med', n: 'BOTIQUIN', d: 'RESTAURA TODA LA VIDA', base: 40, cons: true },
  { id: 'ammo', n: 'CARTUCHOS', d: '+14 CARTUCHOS DE ESCOPETA', base: 45, cons: true },
  { id: 'go', n: '>> CONTINUAR AL SECTOR', d: '', base: 0 },
];

/** Nivel comprado de un artículo de la armería. */
const shopLvl = (it) => (it.id === 'rof' ? P.lvl - 1 : P.up[it.id] || 0);

/** Precio actual: fijo en los consumibles; en las mejoras, el precio base por el nivel que se compra. */
const shopCost = (it) => (it.cons ? it.base : it.base * (shopLvl(it) + 1));

/** Compra el artículo `i` de SHOP, o sale de la armería si es la última fila. */
export function shopBuy(i) {
  const it = SHOP[i];
  if (it.id === 'go') {
    saveRun('play');
    G.state = 'play';
    G.msgT = 3.2;
    SFX.sw();
    return;
  }
  if (!it.cons && shopLvl(it) >= it.max) {
    G.shopMsg = 'NIVEL MAXIMO';
    SFX.deny();
    return;
  }
  if (
    (it.id === 'nade' && P.nades >= 9) ||
    (it.id === 'med' && P.hp >= P.max) ||
    (it.id === 'ammo' && (!P.has[2] || P.ammo[2] >= WPN[2].max))
  ) {
    G.shopMsg = 'NO LO NECESITAS';
    SFX.deny();
    return;
  }
  const c = shopCost(it);
  if (G.cred < c) {
    G.shopMsg = 'CREDITOS INSUFICIENTES';
    SFX.deny();
    return;
  }
  G.cred -= c;
  SFX.buy();
  G.shopMsg = 'COMPRADO: ' + it.n;
  if (!it.cons && it.id !== 'rof') {
    P.up[it.id] = (P.up[it.id] || 0) + 1;
  }
  switch (it.id) {
    case 'hp':
      P.max += 25;
      P.hp += 25;
      break;
    case 'arm':
      P.armor += 0.1;
      break;
    case 'mag':
      P.magMax += 10;
      P.mag = P.magMax;
      break;
    case 'spd':
      P.spdMul += 0.08;
      break;
    case 'rof':
      P.lvl++;
      break;
    case 'nade':
      P.nades = Math.min(9, P.nades + 2);
      break;
    case 'med':
      P.hp = P.max;
      break;
    case 'ammo':
      P.ammo[2] = Math.min(WPN[2].max, P.ammo[2] + WPN[2].pick);
      break;
  }
  saveRun('shop');
}

/** Entrada de la armería. */
export function updateShop() {
  const mouse = { x: vmx(), y: vmy() };
  const W = 384;
  if (pressed['w'] || pressed['arrowup'] || pressed['padu']) {
    G.shopSel = (G.shopSel + SHOP.length - 1) % SHOP.length;
  }
  if (pressed['s'] || pressed['arrowdown'] || pressed['padd']) {
    G.shopSel = (G.shopSel + 1) % SHOP.length;
  }
  const y0 = 44;
  const hov = Math.floor((mouse.y - y0 + 2) / 13);
  const inRow = mouse.x > 60 && mouse.x < W - 60 && hov >= 0 && hov < SHOP.length;
  if (TOUCH) {
    if (pressed['lmb'] && inRow) {
      if (hov === G.shopSel) {
        shopBuy(hov);
      } else {
        G.shopSel = hov;
        SFX.sw();
      }
    }
  } else {
    if (inRow && aimMode === 'mouse' && G.mouseMoved) {
      G.shopSel = hov;
    }
    if (pressed['lmb'] && inRow) {
      shopBuy(G.shopSel);
    }
  }
  if (pressed['enter'] || pressed[' '] || pressed['pada']) {
    shopBuy(G.shopSel);
  }
  if (pressed['escape']) {
    shopBuy(SHOP.length - 1);
  }
}

/** Dibuja la armería. */
export function drawShop() {
  ctx.fillStyle = 'rgba(0,6,2,0.88)';
  fullRect();
  text('ARMERIA DE CAMPAÑA', W / 2, 12, '#7dff3a', 2, 'center');
  text('CREDITOS: ' + G.cred, W / 2, 30, '#5aa0ff', 1, 'center');
  const y0 = 44;
  SHOP.forEach((it, i) => {
    const y = y0 + i * 13;
    const sel = i === G.shopSel;
    const lv = it.cons || it.id === 'go' ? -1 : shopLvl(it);
    const mx = lv >= 0 && lv >= it.max;
    const c = shopCost(it);
    ctx.fillStyle = sel ? '#1d3a1d' : 'rgba(20,30,20,0.6)';
    ctx.fillRect(62, y - 2, W - 124, 11);
    if (sel) {
      ctx.fillStyle = '#7dff3a';
      ctx.fillRect(62, y - 2, 2, 11);
    }
    text(it.n, 68, y, it.id === 'go' ? '#7fe6ff' : sel ? '#fff' : '#a8c0a8');
    if (lv >= 0) {
      for (let k = 0; k < it.max; k++) {
        ctx.fillStyle = k < lv ? '#7dff3a' : '#2a3a2a';
        ctx.fillRect(218 + k * 6, y, 4, 5);
      }
    }
    if (it.id !== 'go') {
      text(mx ? 'MAX' : c + ' CR', W - 68, y, mx ? '#777' : G.cred >= c ? '#ffd23a' : '#7a4a3a', 1, 'right');
    }
  });
  if (TOUCH) {
    text('TOCA UNA FILA PARA SELECCIONAR Y OTRA VEZ PARA COMPRAR', W / 2, 36, '#7a8a7a', 1, 'center');
  }
  const it = SHOP[G.shopSel || 0];
  text(it.d, W / 2, y0 + SHOP.length * 13 + 4, '#c8d0c0', 1, 'center');
  if (G.shopMsg) {
    text(G.shopMsg, W / 2, y0 + SHOP.length * 13 + 14, '#ffd23a', 1, 'center');
  }
  text(
    'VIDA ' +
      Math.ceil(P.hp) +
      '/' +
      P.max +
      '  GRANADAS ' +
      P.nades +
      '  ARMADURA ' +
      Math.round(P.armor * 100) +
      '%',
    W / 2,
    H - 10,
    '#7a8a7a',
    1,
    'center',
  );
}
