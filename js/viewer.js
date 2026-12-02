// Просмотр фото: карточка-полароид вылетает из галактики, подпись проявляется, вокруг взлетают сердечки
import { formatDate } from './util.js';

const EASE = 'cubic-bezier(.2,.85,.2,1)';
const HEART_SVG = '<svg viewBox="0 0 32 29"><path d="M16 29 2.7 15.4A8.4 8.4 0 0 1 16 4.6a8.4 8.4 0 0 1 13.3 10.8Z"/></svg>';

export function createViewer({ items, getRect, onOpen, onClose }) {
  const root = document.getElementById('viewer');
  const backdrop = root.querySelector('.v-backdrop');
  const card = root.querySelector('.v-card');
  const frame = root.querySelector('.v-frame');
  const img = root.querySelector('.v-img');
  const date = root.querySelector('.v-date');
  const cap = root.querySelector('.v-cap');
  const count = root.querySelector('.v-count');
  const caption = root.querySelector('.v-caption');
  let idx = -1, busy = false;

  function layout(aspect) {
    const maxW = Math.min(innerWidth - 40, 760);
    const maxH = innerHeight - (innerWidth < 600 ? 230 : 250);
    let w = maxW, h = w / aspect;
    if (h > maxH) { h = maxH; w = h * aspect; }
    frame.style.width = `${Math.round(w)}px`;
    frame.style.height = `${Math.round(h)}px`;
  }

  function fill(i) {
    const it = items[i];
    layout(it.aspect || 1);
    img.classList.add('soft');
    const pre = it.previewURL || (it.thumbSrc && it.thumbSrc.toDataURL ? it.thumbSrc.toDataURL() : '');
    if (pre) img.src = pre;
    date.textContent = formatDate(it.date);
    cap.textContent = it.caption || '';
    cap.hidden = !it.caption;
    count.textContent = `${i + 1} из ${items.length}`;
    it.full().then((url) => {
      if (idx !== i) return;
      const im = new Image();
      im.onload = () => { if (idx === i) { img.src = url; img.classList.remove('soft'); } };
      im.src = url;
    });
  }

  function fromTransform(i) {
    const r = getRect(i);
    const f = frame.getBoundingClientRect(), c = card.getBoundingClientRect();
    if (!r.onScreen || r.w < 1) return { t: 'translate(0, 40px) scale(.6)', o: 0 };
    const s = r.w / f.width;
    // смещаем так, чтобы фото внутри карточки совпало с точкой в галактике
    const fx = f.left + f.width / 2, fy = f.top + f.height / 2;
    const cx = c.left + c.width / 2, cy = c.top + c.height / 2;
    const dx = r.x - (cx + (fx - cx) * s), dy = r.y - (cy + (fy - cy) * s);
    return { t: `translate(${dx}px, ${dy}px) scale(${s}) rotate(-8deg)`, o: 0.3 };
  }

  function open(i) {
    if (busy || idx >= 0) return;
    busy = true;
    idx = i;
    root.hidden = false;
    fill(i);
    onOpen?.(i);
    const from = fromTransform(i);
    backdrop.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 600, easing: 'ease-out', fill: 'both' });
    card.animate([
      { transform: from.t, opacity: from.o },
      { transform: 'translate(0,-6px) scale(1.02) rotate(1.2deg)', opacity: 1, offset: 0.72 },
      { transform: 'none', opacity: 1 },
    ], { duration: 950, easing: EASE, fill: 'both' }).finished.then(() => { busy = false; });
    caption.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }],
      { duration: 700, delay: 650, easing: EASE, fill: 'both' });
    setTimeout(burst, 520);
  }

  function close() {
    if (busy || idx < 0) return;
    busy = true;
    const i = idx;
    const to = fromTransform(i);
    backdrop.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 550, easing: 'ease-in', fill: 'both' });
    card.animate([{ transform: 'none', opacity: 1 }, { transform: to.t, opacity: 0 }],
      { duration: 650, easing: 'cubic-bezier(.5,0,.75,0)', fill: 'both' }).finished.then(() => {
      root.hidden = true;
      idx = -1;
      busy = false;
      onClose?.(i);
    });
  }

  function go(dir) {
    if (busy || idx < 0) return;
    const ni = (idx + dir + items.length) % items.length;
    busy = true;
    card.animate([{ transform: 'none', opacity: 1 }, { transform: `translateX(${-dir * 60}px) rotate(${-dir * 3}deg)`, opacity: 0 }],
      { duration: 220, easing: 'ease-in', fill: 'both' }).finished.then(() => {
      idx = ni;
      fill(ni);
      onOpen?.(ni);
      card.animate([{ transform: `translateX(${dir * 60}px) rotate(${dir * 3}deg)`, opacity: 0 }, { transform: 'none', opacity: 1 }],
        { duration: 380, easing: EASE, fill: 'both' }).finished.then(() => { busy = false; });
    });
  }

  function burst() {
    const f = frame.getBoundingClientRect();
    for (let k = 0; k < 16; k++) {
      const h = document.createElement('span');
      h.className = 'v-heart';
      h.innerHTML = HEART_SVG;
      const side = Math.random();
      const x = f.left + f.width * (side < 0.5 ? Math.random() * 0.2 : 0.8 + Math.random() * 0.2);
      const y = f.top + f.height * (0.3 + Math.random() * 0.7);
      const size = 12 + Math.random() * 18;
      h.style.cssText = `left:${x}px;top:${y}px;width:${size}px;height:${size}px`;
      root.appendChild(h);
      const dx = (side < 0.5 ? -1 : 1) * (30 + Math.random() * 90), dy = -(120 + Math.random() * 220);
      h.animate([
        { transform: 'translate(-50%,-50%) scale(.2)', opacity: 0 },
        { transform: `translate(calc(-50% + ${dx * 0.3}px), calc(-50% + ${dy * 0.3}px)) scale(1)`, opacity: 1, offset: 0.25 },
        { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(.8) rotate(${dx / 4}deg)`, opacity: 0 },
      ], { duration: 1600 + Math.random() * 900, easing: 'cubic-bezier(.2,.7,.3,1)' }).finished.then(() => h.remove());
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
