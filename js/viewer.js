// Просмотр фото: карточка бесшовно вырастает из своей точки в галактике и так же возвращается на место.
// Анимация считается покадрово: при закрытии карточка «догоняет» фото, даже если галактика провернулась.
import { formatDate } from './util.js';

const HEART_SVG = '<svg viewBox="0 0 32 29"><path d="M16 29 2.7 15.4A8.4 8.4 0 0 1 16 4.6a8.4 8.4 0 0 1 13.3 10.8Z"/></svg>';
const easeOut = (t) => 1 - Math.pow(1 - t, 4);            // быстрый старт, мягкая посадка
const easeInOut = (t) => (t < 0.5 ? 8 * t ** 4 : 1 - Math.pow(-2 * t + 2, 4) / 2);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const SLOW = /slowmo/.test(location.search) ? 14 : 1;
const OPEN_MS = reduced ? 1 : 520 * SLOW, CLOSE_MS = reduced ? 1 : 460 * SLOW;
const BORDER = 0.045, RADIUS = 0.05;                       // как у рамки-полароида на спрайте (framePhoto)

export function createViewer({ items, getRect, onOpen, onClose, setHidden }) {
  const root = document.getElementById('viewer');
  const backdrop = root.querySelector('.v-backdrop');
  const card = root.querySelector('.v-card');
  const frame = root.querySelector('.v-frame');
  const img = root.querySelector('.v-img');
  const full = root.querySelector('.v-full');
  const date = root.querySelector('.v-date');
  const cap = root.querySelector('.v-cap');
  const caption = root.querySelector('.v-caption');
  const buttons = [...root.querySelectorAll('.round')];
  let idx = -1, busy = false, raf = 0;

  function layout(aspect) {
    const maxW = Math.min(innerWidth - 40, 760);
    const maxH = innerHeight - (innerWidth < 600 ? 230 : 250);
    let w = maxW, h = w / aspect;
    if (h > maxH) { h = maxH; w = h * aspect; }
    frame.style.width = `${Math.round(w)}px`;
    frame.style.height = `${Math.round(h)}px`;
  }

  // Сразу показываем ту же картинку, что уже видна в галактике (чёткую, если она подгружена), без «мыла»
  function previewOf(it) {
    if (it.previewHi) return { url: it.previewHi, soft: false };
    const src = it.hiSrc;
    if (src) {
      it.previewHi = src.toDataURL ? src.toDataURL('image/jpeg', 0.9) : src.src;
      return { url: it.previewHi, soft: false };
    }
    if (it.previewURL) return { url: it.previewURL, soft: true };
    if (it.thumbSrc?.toDataURL) return { url: it.thumbSrc.toDataURL(), soft: true };
    return { url: '', soft: true };
  }

  function fill(i) {
    const it = items[i];
    layout(it.aspect || 1);
    const pre = previewOf(it);
    img.src = pre.url;
    img.classList.toggle('soft', pre.soft);
    full.classList.remove('on');
    full.removeAttribute('src');
    date.textContent = formatDate(it.date);
    cap.textContent = it.caption || '';
    cap.hidden = !it.caption;
    it.full().then((url) => {
      if (idx !== i) return;
      const im = new Image();
      im.onload = () => { if (idx === i) { full.src = url; full.classList.add('on'); } };
      im.src = url;
    });
  }

  // Геометрия: где фото сейчас в галактике и как карточку туда «сложить»
  function geometry(i) {
    const r = getRect(i);
    const c = { w: card.offsetWidth, h: card.offsetHeight, left: card.offsetLeft, top: card.offsetTop };
    const f = { x: frame.offsetLeft, y: frame.offsetTop, w: frame.offsetWidth, h: frame.offsetHeight };
    if (!r.onScreen || r.w < 2) {
      return { tx: 0, ty: innerHeight * 0.08, s: 0.55, clip: [0, 0, 0, 0], rad: 6, alpha: 0, f, c };
    }
    const b = BORDER * Math.max(r.w, r.h);                     // ширина рамки спрайта на экране
    const innerW = r.w - 2 * b;
    const s = innerW / f.w;
    const tx = r.x - c.left - (f.x + f.w / 2) * s;
    const ty = r.y - c.top - (f.y + f.h / 2) * s;
    const bl = b / s;
    const clip = [f.y - bl, c.w - (f.x + f.w) - bl, c.h - (f.y + f.h) - bl, f.x - bl];
    return { tx, ty, s, clip, rad: (RADIUS * Math.max(r.w, r.h)) / s, alpha: 1, f, c };
  }

  // p = 0 — карточка лежит в галактике, p = 1 — открыта
  function paint(g, p) {
    const q = 1 - p;
    const s = g.s + (1 - g.s) * p;
    card.style.transform = `translate(${g.tx * q}px, ${g.ty * q}px) scale(${s})`;
    const [t, rr, b, l] = g.clip.map((v) => Math.max(0, v * q));
    const rad = g.rad * q + 6 * p;
    card.style.clipPath = `inset(${t}px ${rr}px ${b}px ${l}px round ${rad}px)`;
    card.style.opacity = String(g.alpha + (1 - g.alpha) * Math.min(1, p * 3));
    card.style.boxShadow = `0 ${30 * p}px ${80 * p}px rgba(0,0,0,${0.55 * p}), 0 0 ${60 * p}px rgba(255,110,170,${0.18 * p})`;
    backdrop.style.opacity = String(p);
    buttons.forEach((el) => { el.style.opacity = String(Math.max(0, p * 2 - 1)); });
  }

  function run(dur, ease, from, to, geom, done) {
    cancelAnimationFrame(raf);
    const t0 = performance.now();
    const step = (now) => {
      const k = Math.min(1, (now - t0) / dur);
      const p = from + (to - from) * ease(k);
      paint(geom(), p);
      caption.style.opacity = String(to > from ? Math.max(0, (p - 0.55) / 0.45) : Math.max(0, 1 - (1 - p) / 0.3));
      if (k < 1) raf = requestAnimationFrame(step);
      else done?.();
    };
    raf = requestAnimationFrame(step);
  }

  function open(i) {
    if (busy || idx >= 0) return;
    busy = true;
    idx = i;
    root.hidden = false;
    fill(i);
    const g = geometry(i);
    paint(g, 0);
    caption.style.opacity = '0';
    setHidden?.(i, true);
    onOpen?.(i);
    run(OPEN_MS, easeOut, 0, 1, () => g, () => {
      busy = false;
      card.style.clipPath = 'none';
      setTimeout(burst, 60);
    });
  }

  function close() {
    if (busy || idx < 0) return;
    busy = true;
    const i = idx;
    // каждый кадр пересчитываем точку посадки — фото в галактике продолжает плыть
    run(CLOSE_MS, easeInOut, 1, 0, () => geometry(i), () => {
      setHidden?.(i, false);
      root.hidden = true;
      card.style.cssText = '';
      idx = -1;
      busy = false;
      onClose?.(i);
    });
  }

  function go(dir) {
    if (busy || idx < 0) return;
    const ni = (idx + dir + items.length) % items.length;
    busy = true;
    const out = card.animate([{ transform: 'none', opacity: 1 }, { transform: `translateX(${-dir * 40}px)`, opacity: 0 }],
      { duration: 160, easing: 'cubic-bezier(.4,0,1,1)' });
    out.finished.then(() => {
      setHidden?.(idx, false);
      idx = ni;
      setHidden?.(ni, true);
      fill(ni);
      onOpen?.(ni);
      card.animate([{ transform: `translateX(${dir * 40}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }],
        { duration: 260, easing: 'cubic-bezier(.22,1,.36,1)' }).finished.then(() => { busy = false; });
    });
  }

  function burst() {
    if (reduced) return;
    const f = frame.getBoundingClientRect();
    for (let k = 0; k < 10; k++) {
      const h = document.createElement('span');
      h.className = 'v-heart';
      h.innerHTML = HEART_SVG;
      const side = Math.random() < 0.5;
      const x = f.left + f.width * (side ? Math.random() * 0.15 : 0.85 + Math.random() * 0.15);
      const y = f.top + f.height * (0.35 + Math.random() * 0.6);
      const size = 10 + Math.random() * 14;
      h.style.cssText = `left:${x}px;top:${y}px;width:${size}px;height:${size}px`;
      root.appendChild(h);
      const dx = (side ? -1 : 1) * (20 + Math.random() * 70), dy = -(90 + Math.random() * 160);
      h.animate([
        { transform: 'translate(-50%,-50%) scale(.3)', opacity: 0 },
        { transform: `translate(calc(-50% + ${dx * 0.3}px), calc(-50% + ${dy * 0.3}px)) scale(1)`, opacity: 0.9, offset: 0.25 },
        { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(.8)`, opacity: 0 },
      ], { duration: 1400 + Math.random() * 700, easing: 'cubic-bezier(.2,.7,.3,1)' }).finished.then(() => h.remove());
    }
  }

  root.querySelector('.v-close').addEventListener('click', close);
  backdrop.addEventListener('click', close);
  root.querySelector('.v-prev').addEventListener('click', () => go(-1));
  root.querySelector('.v-next').addEventListener('click', () => go(1));
  addEventListener('keydown', (e) => {
    if (idx < 0) return;
    if (e.key === 'Escape') close();
    if (e.key === 'ArrowLeft') go(-1);
    if (e.key === 'ArrowRight') go(1);
  });
  let sx = null;
  card.addEventListener('pointerdown', (e) => { sx = e.clientX; });
  card.addEventListener('pointerup', (e) => {
    if (sx === null) return;
    const dx = e.clientX - sx;
    sx = null;
    if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
  });
  addEventListener('resize', () => { if (idx >= 0) layout(items[idx].aspect || 1); });

  return { open, close, isOpen: () => idx >= 0 };
}
