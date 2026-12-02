// Фотографии в галактике: крошечные превью, при приближении подгружается чёткая версия
import * as THREE from 'three';
import { GALAXY, armAngle, omega } from './galaxy.js';
import { rng, framePhoto } from './util.js';

const THUMB = 96;      // сторона превью в галактике (специально маленькая)
const HI = 640;        // чёткая версия при приближении
const HI_NEAR = 13;    // ближе этого расстояния — грузим чёткую
const HI_FAR = 22;     // дальше — отпускаем, чтобы беречь память
const HI_MAX = 28;
const BASE = 1.15;     // размер карточки в мире

export function createPhotos({ scene, items }) {
  const r = rng(2024);
  const group = new THREE.Group();
  scene.add(group);
  const n = items.length;
  const sprites = items.map((it, i) => {
    const t = n > 1 ? i / (n - 1) : 0.5;
    // хронология: первые фото у ядра, свежие ближе к краю
    const rad = 10 + t * (GALAXY.radius - 14) + (r() - 0.5) * 5;
    const a = armAngle(i % GALAXY.arms, rad) + (r() - 0.5) * 0.18;
    const mat = new THREE.SpriteMaterial({ transparent: true, alphaTest: 0.35, toneMapped: false, color: 0xe4e4e4 }); // чуть ниже порога свечения — фото остаются чёткими
    const s = new THREE.Sprite(mat);
    const y = (r() - 0.5) * 2.4;
    s.position.set(Math.cos(a) * rad, y, Math.sin(a) * rad);
    s.visible = false;
    s.userData = { i, rad, a0: a, y, ph: r() * 6, base: BASE * (0.85 + r() * 0.3), aspect: it.aspect || 1, boost: 1, hover: 0, d: 999, hi: null, thumb: null, loading: false, pin: false };
    setScale(s);
    group.add(s);
    return s;
  });

  function setScale(s) {
    const u = s.userData, k = u.base * u.boost * (1 + u.hover * 0.25);
    if (u.aspect >= 1) s.scale.set(k, k / u.aspect, 1);
    else s.scale.set(k * u.aspect, k, 1);
  }

  // Превью грузятся очередью, по несколько штук за раз
  let next = 0;
  async function worker() {
    while (next < n) {
      const i = next++;
      try {
        const src = await items[i].thumb();
        items[i].thumbSrc = src;
        const c = framePhoto(src, THUMB);
        const tex = new THREE.CanvasTexture(c);
        tex.colorSpace = THREE.SRGBColorSpace;
        const s = sprites[i];
        s.userData.thumb = tex;
        s.userData.aspect = items[i].aspect = c.width / c.height;
        if (!s.userData.hi) { s.material.map = tex; s.material.needsUpdate = true; }
        s.visible = !s.userData.hidden;
        setScale(s);
      } catch (e) { console.warn('Не загрузилось превью', i, e); }
      if (i % 12 === 0) await new Promise((res) => setTimeout(res, 0));
    }
  }
  for (let k = 0; k < 6; k++) worker();

  async function loadHi(s) {
    const u = s.userData;
    u.loading = true;
    try {
      const src = await items[u.i].hi();
      items[u.i].hiSrc = src;
      if (u.d > HI_FAR && !u.pin) return;
      const tex = new THREE.CanvasTexture(framePhoto(src, HI));
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      u.hi = tex;
      s.material.map = tex;
      s.material.needsUpdate = true;
    } catch (e) { console.warn('Не загрузилось фото', u.i, e); }
    finally { u.loading = false; }
  }

  const wp = new THREE.Vector3();
  let frame = 0, hovered = -1;

  function update(dt, t, camera) {
    group.updateMatrixWorld();
    const cam = camera.position;
    for (const s of sprites) {
      const u = s.userData;
      // фото плывут вместе с рукавами и чуть покачиваются
      // пока фото открыто, оно ждёт на своём месте, чтобы карточка вернулась точно туда же
      if (u.hidden) u.frozenT ??= t;
      else if (u.frozenT != null) { u.pause = (u.pause || 0) + (t - u.frozenT); u.frozenT = null; }
      const lt = (u.hidden ? u.frozenT : t) - (u.pause || 0);
      const a = u.a0 + lt * omega(u.rad);
      s.position.set(Math.cos(a) * u.rad, u.y + Math.sin(lt * 0.5 + u.ph) * 0.25, Math.sin(a) * u.rad);
      // открытое фото стоит ровно, после закрытия покачивание плавно возвращается
      u.wob = u.hidden ? 0 : Math.min(1, (u.wob ?? 1) + dt * 0.8);
      s.material.rotation = Math.sin(lt * 0.3 + u.ph) * 0.06 * u.wob;
      wp.copy(s.position).applyMatrix4(group.matrixWorld);
      u.d = wp.distanceTo(cam);
      const boostTarget = 1; // фото не раздуваются при приближении — растут только от того, что камера ближе
      const hoverTarget = u.i === hovered ? 1 : 0;
      if (Math.abs(boostTarget - u.boost) > 0.001 || Math.abs(hoverTarget - u.hover) > 0.001) {
        u.boost += (boostTarget - u.boost) * Math.min(1, dt * 6);
        u.hover += (hoverTarget - u.hover) * Math.min(1, dt * 10);
        setScale(s);
      }
    }
    if (++frame % 12) return;
    let hiCount = 0;
    for (const s of sprites) {
      const u = s.userData;
      if (u.hi && u.d > HI_FAR && !u.pin) {
        u.hi.dispose();
        u.hi = null;
        s.material.map = u.thumb;
        s.material.needsUpdate = true;
      }
      if (u.hi) hiCount++;
    }
    const near = sprites.filter((s) => s.visible && s.userData.d < HI_NEAR && !s.userData.hi && !s.userData.loading)
      .sort((a, b) => a.userData.d - b.userData.d);
    const busy = sprites.filter((s) => s.userData.loading).length;
    near.slice(0, Math.min(3 - busy, HI_MAX - hiCount)).forEach(loadHi);
  }

  const ray = new THREE.Raycaster();
  const v2 = new THREE.Vector2();
  function pick(x, y, camera) {
    v2.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
    ray.setFromCamera(v2, camera);
    const hit = ray.intersectObjects(sprites, false).find((h) => h.object.visible);
    return hit ? hit.object.userData.i : -1;
  }
  function hover(i) { hovered = i; }

  // Положение и размер карточки на экране — для анимации открытия/закрытия
  function screenRect(i, camera) {
    const s = sprites[i];
    s.getWorldPosition(wp);
    const dist = wp.distanceTo(camera.position);
    const p = wp.clone().project(camera);
    const pxPerUnit = innerHeight / (2 * dist * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    return {
      x: (p.x * 0.5 + 0.5) * innerWidth,
      y: (-p.y * 0.5 + 0.5) * innerHeight,
      w: s.scale.x * pxPerUnit,
      h: s.scale.y * pxPerUnit,
      onScreen: p.z < 1 && Math.abs(p.x) < 1.1 && Math.abs(p.y) < 1.1,
    };
  }

  // Закреплённое фото держит чёткую версию, даже пока камера далеко (для пролёта)
  function pin(i, on) {
    const s = sprites[i], u = s.userData;
    u.pin = on;
    if (on && !u.hi && !u.loading) loadHi(s);
  }

  function worldPos(i) { return sprites[i].getWorldPosition(new THREE.Vector3()); }

  // прячем фото в галактике, пока его копия открыта на экране
  function setHidden(i, v) {
    const sp = sprites[i];
    sp.userData.hidden = v;
    sp.visible = !v && !!sp.userData.thumb;
  }

  function nearest() {
    let m = Infinity;
    for (const s of sprites) if (s.userData.d < m) m = s.userData.d;
    return m;
  }

  return { update, pick, hover, screenRect, worldPos, pin, sprites, nearest, setHidden };
}
