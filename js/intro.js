// Пролёт после открытия замка: камера несётся сквозь космос (звёзды тянутся полосами),
// тормозит у галактики, ныряет в диск, пролетает сквозь несколько фото и выходит на общий план.
import * as THREE from 'three';
import { omega } from './galaxy.js';
import { rng, smooth } from './util.js';

// ── Полосы звёзд «на скорости света», рисуются в координатах камеры ──
function createWarp(scene, count) {
  const r = rng(404);
  const L = 1600, NEAR = 3;
  const pos = new Float32Array(count * 4 * 3), corner = new Float32Array(count * 4 * 2), tint = new Float32Array(count * 4);
  const idx = [];
  for (let i = 0; i < count; i++) {
    const rad = 14 + Math.pow(r(), 0.6) * 300, a = r() * Math.PI * 2, ph = r(), tn = r();
    for (let k = 0; k < 4; k++) {
      pos.set([Math.cos(a) * rad, Math.sin(a) * rad, ph], (i * 4 + k) * 3);
      corner.set([k >> 1, (k & 1) * 2 - 1], (i * 4 + k) * 2);
      tint[i * 4 + k] = tn;
    }
    const b = i * 4;
    idx.push(b, b + 1, b + 2, b + 2, b + 1, b + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aCorner', new THREE.BufferAttribute(corner, 2));
  g.setAttribute('aTint', new THREE.BufferAttribute(tint, 1));
  g.setIndex(idx);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTravel: { value: 0 }, uLen: { value: 0 }, uAlpha: { value: 0 }, uPx: { value: 0.0016 } },
    vertexShader: /* glsl */ `
      attribute vec2 aCorner; attribute float aTint;
      uniform float uTravel, uLen, uPx;
      varying float vA; varying float vT; varying float vHead;
      void main() {
        float z = -${NEAR.toFixed(1)} - fract(position.z - uTravel) * ${L.toFixed(1)};
        float zz = z - aCorner.x * uLen;
        vec2 side = normalize(vec2(-position.y, position.x));
        vec3 p = vec3(position.xy + side * aCorner.y * (-zz) * uPx, zz);
        gl_Position = projectionMatrix * vec4(p, 1.0);
        // далёкие тают, ближние ярче
        vA = smoothstep(${L.toFixed(1)}, ${(L * 0.55).toFixed(1)}, -z);
        vT = aTint; vHead = aCorner.x;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uAlpha; varying float vA; varying float vT; varying float vHead;
      void main() {
        vec3 c = mix(vec3(1.0, 0.93, 0.96), vec3(1.0, 0.35, 0.42), smoothstep(0.55, 1.0, vT));
        float a = uAlpha * vA * (1.0 - vHead * 0.85);
        gl_FragColor = vec4(c * a, 1.0);
      }`,
    transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, toneMapped: false,
  });
  const mesh = new THREE.Mesh(g, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 10;
  scene.add(mesh);
  return {
    update(dt, speed, px) {
      // speed — скорость камеры в единицах сцены в секунду
      const k = smooth(60, 700, speed);
      mat.uniforms.uTravel.value += (speed * dt) / L;
      mat.uniforms.uLen.value = Math.min(260, speed * 0.09);
      mat.uniforms.uAlpha.value = k * 0.55;
      mat.uniforms.uPx.value = 0.0011 * px;
      mesh.visible = k > 0.001;
    },
    dispose() { scene.remove(mesh); g.dispose(); mat.dispose(); },
  };
}

// Монотонная кубическая интерполяция (Фриче–Карлсон): плавная скорость без «отката» назад
function monotone(xs, ys, slow = []) {
  const n = xs.length, d = [], m = new Array(n);
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
  m[0] = d[0] * 1.9; m[n - 1] = 0; // стартуем сразу на скорости, в конце мягко останавливаемся
  slow.forEach((i) => { m[i] *= 0.4; }); // у фото камера притормаживает, между ними — плавно разгоняется
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : 2 / (1 / d[i - 1] + 1 / d[i]);
  return (x) => {
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1];
    let i = 0;
    while (x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i], t = (x - xs[i]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1];
  };
}

export function createIntro({ scene, camera, photos, camEnd, target, mobile }) {
  const warp = createWarp(scene, mobile ? 1100 : 1800);
  const px = Math.min(devicePixelRatio, 2);
  const sprites = photos.sprites;
  const baseFov = camera.fov;

  // Ключевые точки: [время, позиция]. Фото-точки достраиваются в start(), когда известно время старта
  const K = 0.72; // темп всего пролёта: меньше — быстрее
  const START = new THREE.Vector3(-420, 700, 8200);
  // разгон → подлёт → широкий облёт над диском (видно, какая она огромная) → спуск в рукав
  const keys = [
    [0, START],
    [3.2 * K, new THREE.Vector3(-300, 560, 5600)],
    [7.6 * K, new THREE.Vector3(-90, 260, 1350)],
    [13.0 * K, new THREE.Vector3(-280, 150, 330)],
    [16.4 * K, new THREE.Vector3(-175, 30, 120)],
  ];
  // где хотим встретить фото: [время, радиус, азимут]
  const SPOTS = [[19.2 * K, 106, 2.45], [22.1 * K, 82, 1.95], [25.0 * K, 58, 1.4]];
  const TAIL = [[28.4 * K, new THREE.Vector3(55, 50, 125)], [32.7 * K, camEnd.clone()]];
  const END = TAIL[TAIL.length - 1][0];

  let curve = null, param = null, t0 = 0, time = -1, chosen = [], total = 1;
  const prev = new THREE.Vector3(), look = new THREE.Vector3(), ahead = new THREE.Vector3(), tmp = new THREE.Vector3();

  function predict(s, at) {
    const u = s.userData, a = u.a0 + at * omega(u.rad);
    return new THREE.Vector3(Math.cos(a) * u.rad, u.y, Math.sin(a) * u.rad);
  }

  function start(now) {
    t0 = now;
    time = 0;
    const pts = keys.map((k) => k[1].clone()), times = keys.map((k) => k[0]);
    const used = new Set();
    chosen = [];
    SPOTS.forEach(([tt, rad, az], si) => {
      const want = new THREE.Vector3(Math.cos(az) * rad, 0, Math.sin(az) * rad);
      let best = null, bd = Infinity;
      for (const s of sprites) {
        if (used.has(s)) continue;
        const d = predict(s, now + tt).distanceToSquared(want);
        if (d < bd) { bd = d; best = s; }
      }
      if (!best) return;
      used.add(best);
      chosen.push(best);
      photos.pin(best.userData.i, true);
      // пролетаем впритирку: чуть сбоку и чуть выше карточки
      const p = predict(best, now + tt);
      const side = si % 2 ? 1 : -1;
      tmp.set(-p.z, 0, p.x).normalize().multiplyScalar(1.05 * side);
      p.add(tmp).add(new THREE.Vector3(0, 0.45, 0));
      pts.push(p);
      times.push(tt);
    });
    TAIL.forEach(([tt, p]) => { pts.push(p.clone()); times.push(tt); });
    curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    const slow = times.map((_, i) => i).filter((i) => i >= keys.length && i < keys.length + chosen.length);
    // время → доля пройденного пути (по длине дуги), чтобы скорость менялась плавно, без рывков внутри участков
    const DIV = 6000; // путь длинный, а участки у фото короткие — нужна мелкая сетка
    curve.arcLengthDivisions = DIV;
    const L = curve.getLengths();
    total = L[DIV];
    const arc = times.map((_, i) => L[Math.round((i / (times.length - 1)) * DIV)] / total);
    param = monotone(times, arc, slow);
    camera.position.copy(START);
    prev.copy(START);
    look.set(0, 0, 0);
    camera.lookAt(look);
  }

  // Вернёт true, когда пролёт закончен
  // now — то же время, что и у галактики: фото встречаются ровно там, где были предсказаны
  function update(dt, now) {
    if (time < 0) return true;
    time = Math.min(END, now - t0);
    const u = param(time);
    curve.getPointAt(Math.min(1, u), camera.position);
    // смотрим на точку пути в 14 единицах впереди — направление не дёргается, даже когда камера притормаживает
    curve.getPointAt(Math.min(1, u + 14 / total), ahead);
    if (ahead.distanceToSquared(camera.position) < 1e-4) ahead.copy(target);
    // взгляд почти горизонтальный и чуть вниз — диск с фото всегда в кадре
    tmp.subVectors(ahead, camera.position);
    const hl = Math.hypot(tmp.x, tmp.z) || 1;
    tmp.y = THREE.MathUtils.clamp(tmp.y, -0.35 * hl, 0.05 * hl) - 0.08 * hl;
    ahead.copy(camera.position).add(tmp.setLength(30));
    // в начале и в конце смотрим на центр галактики, в середине — по ходу полёта
    const w = Math.max(1 - smooth(14.0 * K, 16.6 * K, time), smooth(25.4 * K, 27.8 * K, time));
    tmp.copy(ahead).lerp(target, w);
    look.lerp(tmp, Math.min(1, dt * 2));
    camera.lookAt(look);

    const speed = dt > 0 ? prev.distanceTo(camera.position) / dt : 0;
    prev.copy(camera.position);
    warp.update(dt, speed, px);
    const fov = baseFov + 22 * smooth(80, 900, speed);
    if (Math.abs(camera.fov - fov) > 0.01) { camera.fov += (fov - camera.fov) * Math.min(1, dt * 4); camera.updateProjectionMatrix(); }

    if (time >= END) {
      time = -1;
      camera.position.copy(camEnd);
      camera.lookAt(target);
      camera.fov = baseFov;
      camera.updateProjectionMatrix();
      chosen.forEach((s) => photos.pin(s.userData.i, false));
      warp.dispose();
      return true;
    }
    return false;
  }

  // Для отладки: перемотать пролёт
  function seek(t) { if (time >= 0) t0 += time - Math.max(0, Math.min(END - 0.001, t)); }

  return { start, update, seek, get active() { return time >= 0; }, get time() { return time; }, duration: END };
}
