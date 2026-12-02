// Единый формат фотографии для галактики и просмотрщика:
// { index, date, caption, aspect, thumb(), hi(), full() }
import { rng, loadImage } from './util.js';

export function makeRealItems(list) {
  return list.map((p, i) => ({
    index: i,
    date: p.date || '',
    caption: p.caption || '',
    aspect: p.w && p.h ? p.w / p.h : null,
    thumb: () => loadImage(p.thumb),
    hi: () => loadImage(p.medium || p.full),
    full: async () => p.full,
    previewURL: p.thumb,
  }));
}

const CAPTIONS = [
  'Наш первый день', 'Тот самый вечер', 'Смеялись до слёз', 'Самый вкусный кофе',
  'Ты в моей толстовке', 'Прогулка под дождём', 'Закат только для нас', 'Наше первое путешествие',
  'Ты спишь, а я смотрю', 'Танцы на кухне', 'Ветер, море и ты', 'Просто обычный счастливый день',
  'Нашли то самое место', 'Готовили вместе (почти успешно)', 'Ты улыбаешься, и всё хорошо',
  'Первый снег вдвоём', 'Сюрприз удался', 'Дорога домой', 'Твои глаза в этом свете',
  'Ночной город', 'Пикник в парке', 'Обещали вернуться сюда', '',
];

export function makeDemoItems(n, startISO) {
  const r = rng(99);
  const [y, m, d] = startISO.split('-').map(Number);
  const start = Date.UTC(y, m - 1, d);
  const days = Array.from({ length: n }, (_, i) => (i === 0 ? 0 : Math.floor(r() * 730))).sort((a, b) => a - b);
  return days.map((day, i) => {
    const seed = i + 1;
    const shape = r();
    const aspect = shape < 0.45 ? 3 / 4 : shape < 0.85 ? 4 / 3 : 1;
    const iso = new Date(start + day * 86400000).toISOString().slice(0, 10);
    let fullURL = null;
    return {
      index: i,
      date: iso,
      caption: i === 0 ? CAPTIONS[0] : CAPTIONS[1 + Math.floor(r() * (CAPTIONS.length - 1))],
      aspect,
      demo: true,
      thumb: async () => drawDemoPhoto(seed, aspect, 72),
      hi: async () => drawDemoPhoto(seed, aspect, 560),
      full: async () => (fullURL ||= drawDemoPhoto(seed, aspect, 1200).toDataURL('image/jpeg', 0.9)),
    };
  });
}

const THEMES = [
  ['#ffc59e', '#ff7096', '#5b1f4f'],
  ['#141a3f', '#45307a', '#0b0920'],
  ['#cfe6ff', '#ffc8dd', '#c0587e'],
  ['#a9def0', '#2f9cc0', '#073246'],
  ['#ffe7bd', '#f29e5c', '#6b3b26'],
  ['#ffd9e8', '#b48bd6', '#3c2257'],
];

// Нарисованная «фотография»: небо, солнце, холмы и иногда двое на холме
export function drawDemoPhoto(seed, aspect, maxSide) {
  const r = rng(seed * 7919 + 13);
  const w = aspect >= 1 ? maxSide : Math.round(maxSide * aspect);
  const h = aspect >= 1 ? Math.round(maxSide / aspect) : maxSide;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  const th = THEMES[Math.floor(r() * THEMES.length)];
  const night = th === THEMES[1];

  const sky = g.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, th[0]);
  sky.addColorStop(0.75, th[1]);
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);

  const sx = w * (0.2 + r() * 0.6), sy = h * (0.18 + r() * 0.3), sr = Math.min(w, h) * (0.08 + r() * 0.08);
  const glow = g.createRadialGradient(sx, sy, 0, sx, sy, sr * 4);
  glow.addColorStop(0, 'rgba(255,245,230,.75)');
  glow.addColorStop(1, 'rgba(255,245,230,0)');
  g.fillStyle = glow;
  g.fillRect(0, 0, w, h);
  g.fillStyle = night ? '#fff4e0' : 'rgba(255,248,235,.95)';
  g.beginPath(); g.arc(sx, sy, sr, 0, Math.PI * 2); g.fill();

  const dots = night ? 60 : 14;
  for (let i = 0; i < dots; i++) {
    g.fillStyle = `rgba(255,255,255,${night ? 0.5 + r() * 0.5 : 0.12 + r() * 0.12})`;
    const rr = night ? Math.max(0.6, maxSide * 0.002) : Math.min(w, h) * (0.02 + r() * 0.06);
    g.beginPath(); g.arc(r() * w, r() * h * (night ? 0.6 : 1), rr, 0, Math.PI * 2); g.fill();
  }

  let topY = h;
  for (let layer = 0; layer < 3; layer++) {
    const base = h * (0.58 + layer * 0.11), amp = h * (0.05 + r() * 0.05), f = 1 + r() * 2, ph = r() * 6;
    g.fillStyle = th[2];
    g.globalAlpha = 0.45 + layer * 0.27;
    g.beginPath(); g.moveTo(0, h);
    for (let x = 0; x <= w; x += Math.max(1, w / 60)) {
      const y = base + Math.sin((x / w) * Math.PI * f + ph) * amp;
      g.lineTo(x, y);
      if (layer === 2 && Math.abs(x - w * 0.5) < w / 60) topY = y;
    }
    g.lineTo(w, h); g.closePath(); g.fill();
  }
  g.globalAlpha = 1;

  if (r() < 0.6) {
    const s = Math.min(w, h) * 0.11, cx = w * 0.5, by = topY + s * 0.15;
    g.fillStyle = th[2];
    [-0.42, 0.42].forEach((o, i) => {
      const x = cx + o * s, hh = i ? 1.05 : 1.2;
      g.beginPath(); g.arc(x, by - s * hh * 1.15, s * 0.22, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.ellipse(x, by - s * hh * 0.5, s * 0.3, s * hh * 0.55, 0, 0, Math.PI * 2); g.fill();
    });
    g.fillStyle = '#ff5c8a';
    heartPath(g, cx, by - s * 2.1, s * 0.32); g.fill();
  }

  const v = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.75);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(20,0,20,.35)');
  g.fillStyle = v;
  g.fillRect(0, 0, w, h);
  return c;
}

function heartPath(g, x, y, s) {
  g.beginPath();
  g.moveTo(x, y + s * 0.35);
  g.bezierCurveTo(x - s * 1.1, y - s * 0.35, x - s * 0.45, y - s * 1.05, x, y - s * 0.45);
  g.bezierCurveTo(x + s * 0.45, y - s * 1.05, x + s * 1.1, y - s * 0.35, x, y + s * 0.35);
  g.closePath();
}
