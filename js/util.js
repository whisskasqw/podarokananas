import * as THREE from 'three';

export const isMobile =
  matchMedia('(pointer: coarse)').matches || Math.min(innerWidth, innerHeight) < 620;

// Детерминированный генератор случайных чисел (одинаковая галактика при каждом открытии)
export function rng(seed = 1) {
  let s = Math.floor(seed) % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

// Хэш пароля: в коде хранится не сама дата, а её отпечаток
export function cyrb53(str, seed = 0) {
  let h1 = 0xdeadbeef ^ seed, h2 = 0x41c6ce57 ^ seed;
  for (let i = 0, ch; i < str.length; i++) {
    ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507);
  h1 ^= Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507);
  h2 ^= Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16);
}
export const hashCode = (code) => cyrb53('podarok:' + code);

// Классическая формула сердца, нормирована примерно в [-1, 1]
export function heartXY(t) {
  const s = Math.sin(t);
  const x = (16 * s * s * s) / 17;
  const y = (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t) + 2.6) / 17;
  return [x, y];
}

export function heartShape(size = 1, steps = 120) {
  const shape = new THREE.Shape();
  for (let i = 0; i <= steps; i++) {
    const [x, y] = heartXY((i / steps) * Math.PI * 2);
    if (i === 0) shape.moveTo(x * size, y * size);
    else shape.lineTo(x * size, y * size);
  }
  return shape;
}

export function glowTexture(stops = [[0, 'rgba(255,255,255,1)'], [0.25, 'rgba(255,200,225,.55)'], [1, 'rgba(255,120,170,0)']], size = 128) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  stops.forEach(([o, col]) => grd.addColorStop(o, col));
  g.fillStyle = grd;
  g.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function fontsReady() {
  if (!document.fonts) return Promise.resolve();
  const wait = Promise.all([
    document.fonts.load('600 64px "Cormorant Garamond"'),
    document.fonts.load('italic 600 64px "Cormorant Garamond"'),
    document.fonts.load('600 40px "Caveat"'),
    document.fonts.load('500 16px "Manrope"'),
    document.fonts.load('400 46px "Great Vibes"', 'Люблю'),
    document.fonts.load('400 46px "Marck Script"', 'Люблю'),
  ]).catch(() => {});
  return Promise.race([wait, new Promise((r) => setTimeout(r, 2500))]);
}

export function loadImage(url) {
  return new Promise((res, rej) => {
    const im = new Image();
    im.decoding = 'async';
    im.onload = () => res(im);
    im.onerror = rej;
    im.src = url;
  });
}

// Рамка-полароид вокруг фотографии, чтобы фото в космосе выглядели как карточки
export function framePhoto(src, maxSide) {
  const iw = src.naturalWidth || src.width, ih = src.naturalHeight || src.height;
  const aspect = iw / ih;
  const w = aspect >= 1 ? maxSide : Math.round(maxSide * aspect);
  const h = aspect >= 1 ? Math.round(maxSide / aspect) : maxSide;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  const b = Math.max(2, Math.round(maxSide * 0.045));
  const r = Math.max(2, Math.round(maxSide * 0.05));
  roundRect(g, 0, 0, w, h, r);
  g.fillStyle = '#fff6f8';
  g.fill();
  g.save();
  roundRect(g, b, b, w - 2 * b, h - 2 * b, Math.max(1, r - b / 2));
  g.clip();
  g.drawImage(src, b, b, w - 2 * b, h - 2 * b);
  g.restore();
  return c;
}

export function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

export const clamp01 = (v) => Math.max(0, Math.min(1, v));
export const smooth = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const easeOut = (t) => 1 - Math.pow(1 - t, 3);
export const span = (t, a, b) => clamp01((t - a) / (b - a));

const MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
export function formatDate(iso) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}
export function plural(n, one, few, many) {
  const a = n % 10, b = n % 100;
  if (a === 1 && b !== 11) return one;
  if (a >= 2 && a <= 4 && (b < 12 || b > 14)) return few;
  return many;
}
// "02122024" -> Date
export function codeToISO(code) {
  return `${code.slice(4, 8)}-${code.slice(2, 4)}-${code.slice(0, 2)}`;
}
export function daysSince(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  const start = Date.UTC(y, m - 1, d);
  const now = new Date();
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((today - start) / 86400000);
}
