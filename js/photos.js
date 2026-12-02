// Фотографии в галактике: крошечные превью, при приближении подгружается чёткая версия
import * as THREE from 'three';
import { GALAXY, armAngle } from './galaxy.js';
import { rng, framePhoto, smooth } from './util.js';

const THUMB = 96;      // сторона превью в галактике (специально маленькая)
const HI = 640;        // чёткая версия при приближении
const HI_NEAR = 9;     // ближе этого расстояния — грузим чёткую
const HI_FAR = 16;     // дальше — отпускаем, чтобы беречь память
const HI_MAX = 28;
const BASE = 0.72;     // размер карточки в мире

export function createPhotos({ parent, items }) {
  const r = rng(2024);
  const group = new THREE.Group();
  parent.add(group);
  const n = items.length;
  const sprites = items.map((it, i) => {
    const t = n > 1 ? i / (n - 1) : 0.5;
    // хронология: первые фото у ядра, свежие ближе к краю
    const rad = 5 + t * (GALAXY.radius - 9) + (r() - 0.5) * 3;
    const a = armAngle(i % GALAXY.arms, rad) + (r() - 0.5) * 0.45;
    const mat = new THREE.SpriteMaterial({ transparent: true, alphaTest: 0.35, toneMapped: false, color: 0xeeeeee });
    const s = new THREE.Sprite(mat);
    s.position.set(Math.cos(a) * rad, (r() - 0.5) * 1.8, Math.sin(a) * rad);
    s.visible = false;
    s.userData = { i, base: BASE * (0.85 + r() * 0.3), aspect: it.aspect || 1, boost: 1, hover: 0, d: 999, hi: null, thumb: null, loading: false };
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
        s.material.map = tex;
        s.material.needsUpdate = true;
        s.visible = true;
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
      if (u.d > HI_FAR) return;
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

  function update(dt, camera) {
    group.updateMatrixWorld();
    const cam = camera.position;
    for (const s of sprites) {
      const u = s.userData;
      wp.copy(s.position).applyMatrix4(group.matrixWorld);
      u.d = wp.distanceTo(cam);
      // чем ближе — тем крупнее карточка
      const boostTarget = 1 + 1.1 * smooth(14, 2.2, u.d);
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
      if (u.hi && u.d > HI_FAR) {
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

  function worldPos(i) { return sprites[i].getWorldPosition(new THREE.Vector3()); }

  return { update, pick, hover, screenRect, worldPos, sprites };
}
