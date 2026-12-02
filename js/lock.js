// 3D-замок-сердце: потёртый розовый металл, рамка с окошками, кодовые колёсики ДД.ММ.ГГГГ
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createSky } from './sky.js';
import { heartShape, heartXY, hashCode, glowTexture, rng, easeInOut, easeOut, span } from './util.js';

const WHEELS = 8;
const STEP = (Math.PI * 2) / 10;
const easeBack = (t) => { const c = 1.9; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };

export function createLock({ renderer, canvas, hash, onUnlockStart, onUnlock, onDash, arrive: arriveOnStart = false }) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#030106');
  const sky = createSky(scene, { radius: 900, stars: 3500, comets: 6, cometSize: 0.35, cometSpeed: 0.3, gap: [0.4, 3.5], drift: 0.006 });
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;

  const camera = new THREE.PerspectiveCamera(32, innerWidth / innerHeight, 0.1, 4000);
  const key = new THREE.DirectionalLight('#fff0e8', 2.6);
  key.position.set(4, 6, 7);
  const rim = new THREE.DirectionalLight('#ff4f8f', 5);
  rim.position.set(-6, 3, -6);
  const cool = new THREE.DirectionalLight('#b9a6ff', 1.2);
  cool.position.set(-7, -2, 3);
  scene.add(key, rim, cool);

  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture([[0, 'rgba(255,90,160,.32)'], [0.45, 'rgba(140,40,120,.12)'], [1, 'rgba(40,5,40,0)']]),
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  halo.scale.set(18, 18, 1);
  halo.position.set(0, 0.4, -5);
  scene.add(halo);

  // Пылинки на фоне
  const sparkN = 260, r0 = rng(3);
  const sparkPos = new Float32Array(sparkN * 3), sparkVel = new Float32Array(sparkN);
  for (let i = 0; i < sparkN; i++) {
    sparkPos.set([(r0() - 0.5) * 34, (r0() - 0.5) * 22, -14 + r0() * 10], i * 3);
    sparkVel[i] = 0.1 + r0() * 0.35;
  }
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
  scene.add(new THREE.Points(sparkGeo, new THREE.PointsMaterial({
    size: 0.12, map: glowTexture(), color: '#ff9cc4', transparent: true, opacity: 0.7,
    depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  })));

  // ── Материалы: потёртый металл ──
  const pinkTex = wornTextures('#c9849b', 1);
  const bronzeTex = wornTextures('#c9a08f', 2);
  const metal = (t, extra = {}) => new THREE.MeshStandardMaterial({
    map: t.map, roughnessMap: t.rough, bumpMap: t.rough, bumpScale: 0.6,
    color: '#ffffff', metalness: 0.82, roughness: 1, ...extra,
  });
  const bodyMat = metal(pinkTex, { emissive: '#ff2f78', emissiveIntensity: 0 });
  const rimMat = metal(bronzeTex);
  const shMat = metal(pinkTex);
  const darkMat = new THREE.MeshStandardMaterial({ color: '#1e0814', metalness: 0.4, roughness: 0.7 });

  const root = new THREE.Group();
  // отдельная группа для красивого прилёта замка из глубины
  const flyIn = new THREE.Group();
  scene.add(flyIn);
  flyIn.add(root);
  let arrive = arriveOnStart ? 0 : -1;
  if (arriveOnStart) flyIn.position.z = -120;

  // Корпус
  const bodyGeo = new THREE.ExtrudeGeometry(heartShape(2.3), {
    depth: 1.0, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.1, bevelSegments: 8, curveSegments: 72,
  });
  bodyGeo.center();
  root.add(new THREE.Mesh(bodyGeo, bodyMat));
  const FRONT = 0.62;

  // Выпуклый ободок-сердце на лицевой стороне
  const rimShape = heartShape(2.36);
  const hole = new THREE.Path();
  for (let i = 0; i <= 120; i++) {
    const [x, y] = heartXY((i / 120) * Math.PI * 2);
    if (i === 0) hole.moveTo(x * 2.17, y * 2.17 + 0.02); else hole.lineTo(x * 2.17, y * 2.17 + 0.02);
  }
  rimShape.holes.push(hole);
  const rimGeo = new THREE.ExtrudeGeometry(rimShape, { depth: 0.08, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.04, bevelSegments: 4, curveSegments: 72 });
  const bb = new THREE.Box3().setFromBufferAttribute(new THREE.ExtrudeGeometry(heartShape(2.3), { depth: 0.1, bevelEnabled: false }).attributes.position);
  rimGeo.translate(0, -(bb.max.y + bb.min.y) / 2, 0);
  const rimMesh = new THREE.Mesh(rimGeo, rimMat);
  rimMesh.position.z = FRONT - 0.02;
  root.add(rimMesh);

  // ── Рамка с окошками и колёсики ──
  const WY = 0.25, FW = 3.75, FH = 1.32;
  const xs = [];
  let x = 0;
  for (let i = 0; i < WHEELS; i++) { xs.push(x); x += 0.4 + (i === 1 || i === 3 ? 0.14 : 0); }
  const shift = -(xs[0] + xs[WHEELS - 1]) / 2;
  for (let i = 0; i < WHEELS; i++) xs[i] += shift;

  const frameShape = roundedRect(-FW / 2, -FH / 2, FW, FH, 0.16);
  xs.forEach((wx) => frameShape.holes.push(roundedRect(wx - 0.165, -0.49, 0.33, 0.98, 0.04)));
  const frame = new THREE.Mesh(
    new THREE.ExtrudeGeometry(frameShape, { depth: 0.09, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.035, bevelSegments: 3 }),
    rimMat,
  );
  frame.position.set(0, WY, FRONT + 0.1);
  root.add(frame);
  const recess = new THREE.Mesh(new THREE.BoxGeometry(FW - 0.12, FH - 0.12, 0.04), darkMat);
  recess.position.set(0, WY, FRONT + 0.06);
  root.add(recess);
  [1, 3].forEach((i) => {
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.045, 16, 12), rimMat);
    dot.position.set((xs[i] + xs[i + 1]) / 2, WY - 0.38, FRONT + 0.24);
    root.add(dot);
  });

  const digits = makeDigitTextures();
  const wheelGeo = makeWheelGeometry();
  const wheels = xs.map((wx) => {
    const mat = new THREE.MeshStandardMaterial({
      map: digits.map, bumpMap: digits.bump, bumpScale: 3, metalness: 0.75, roughness: 0.42,
      emissive: '#ff4d8d', emissiveIntensity: 0,
    });
    const m = new THREE.Mesh(wheelGeo, mat);
    m.position.set(wx, WY, FRONT + 0.08);
    root.add(m);
    return { mesh: m, mat, pos: 0, angle: STEP * 0.5, vel: 0 };
  });
  // ось с ручками по бокам
  const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, FW + 0.25, 16), rimMat);
  axle.rotation.z = Math.PI / 2;
  axle.position.set(0, WY, FRONT + 0.08);
  root.add(axle);
  [-1, 1].forEach((sgn) => {
    const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.16, 28), rimMat);
    knob.rotation.z = Math.PI / 2;
    knob.position.set(sgn * (FW / 2 + 0.16), WY, FRONT + 0.08);
    root.add(knob);
  });

  // Скважина
  const keyhole = new THREE.Mesh(new THREE.ShapeGeometry(heartShape(0.22)), darkMat);
  keyhole.position.set(0, -1.05, FRONT + 0.005);
  root.add(keyhole);
  // невидимые зоны нажатия: крупнее самих деталей, чтобы попадать пальцем
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  const keyholeHit = new THREE.Mesh(new THREE.CircleGeometry(0.55, 24), hitMat);
  keyholeHit.position.set(0, -1.05, FRONT + 0.05);
  root.add(keyholeHit);

  // ── Дужка и втулка ──
  const R = 1.12, tube = 0.2, legLen = 1.55, baseY = 1.2;
  const pivot = new THREE.Group();
  pivot.position.x = R;
  const shackle = new THREE.Group();
  shackle.position.x = -R;
  const arc = new THREE.Mesh(new THREE.TorusGeometry(R, tube, 32, 80, Math.PI), shMat);
  arc.position.y = baseY + legLen;
  // правая ножка длиннее: при подъёме она остаётся во втулке и служит осью поворота
  const longLen = legLen + 0.75;
  const legL = new THREE.Mesh(new THREE.CylinderGeometry(tube, tube, legLen, 32), shMat);
  const legR = new THREE.Mesh(new THREE.CylinderGeometry(tube, tube, longLen, 32), shMat);
  legL.position.set(-R, baseY + legLen / 2, 0);
  legR.position.set(R, baseY + legLen - longLen / 2, 0);
  shackle.add(arc, legL, legR);
  pivot.add(shackle);
  root.add(pivot);
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.31, 0.34, 40), rimMat);
  collar.position.set(R, 2.02, 0);
  root.add(collar);

  // ── Светящийся контур сердца: расходится от замка, камера пролетает сквозь него ──
  const ringMat = (op) => new THREE.MeshBasicMaterial({ color: '#ff9ab8', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide, userData: { op } });
  const band = (outer, inner) => { const sh = heartShape(outer); const hole = new THREE.Path(heartShape(inner).getPoints(120)); sh.holes.push(hole); const g = new THREE.ShapeGeometry(sh, 64); g.center(); return g; };
  const trail = new THREE.Group();
  trail.add(new THREE.Mesh(band(2.62, 2.5), ringMat(1)), new THREE.Mesh(band(2.85, 2.3), ringMat(0.28)));
  trail.visible = false;
  scene.add(trail);

  // ── Ввод ──
  let enabled = true, active = 0, drag = null, opening = -1, shake = 0, done = false, typed = 0, dashed = false;
  const pointer = new THREE.Vector2(), tilt = new THREE.Vector2();
  const ray = new THREE.Raycaster();
  const meshes = wheels.map((w) => {
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.39, 1.25, 1.1), hitMat);
    box.position.copy(w.mesh.position);
    root.add(box);
    return box;
  });

  const code = () => wheels.map((w) => ((w.pos % 10) + 10) % 10).join('');
  const isRight = () => hashCode(code()) === hash;

  function setPos(i, p) {
    if (wheels[i].pos === p) return;
    const dir = Math.sign(p - wheels[i].pos);
    wheels[i].pos = p;
    wheels[i].vel += dir * 3;
    tick();
    if (isRight()) unlock();
  }

  let baseZ = 20;
  function fit() {
    camera.aspect = innerWidth / innerHeight;
    const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const needH = 6.3 / 2 / 0.74 / t;
    const needW = 5.0 / 2 / 0.92 / (t * camera.aspect);
    baseZ = Math.max(needH, needW);
    camera.position.set(0, 0, baseZ);
    camera.updateProjectionMatrix();
  }
  fit();

  function hitAt(e, list) {
    pointer.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    ray.setFromCamera(pointer, camera);
    return ray.intersectObjects(list, true)[0];
  }
  const wheelAt = (e) => { const h = hitAt(e, meshes); return h ? meshes.indexOf(h.object) : -1; };
  function wheelScreenY(i) {
    const v = wheels[i].mesh.getWorldPosition(new THREE.Vector3()).project(camera);
    return (-v.y * 0.5 + 0.5) * innerHeight;
  }

  const onDown = (e) => {
    if (!enabled) return;
    ensureAudio();
    const i = wheelAt(e);
    if (i < 0) { if (hitAt(e, [keyholeHit])) tryOpen(); return; }
    active = i;
    drag = { i, y0: e.clientY, pos0: wheels[i].pos, moved: false };
    canvas.setPointerCapture?.(e.pointerId);
  };
  const onMove = (e) => {
    tilt.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    if (!enabled) return;
    if (drag) {
      const dy = e.clientY - drag.y0;
      if (Math.abs(dy) > 8) drag.moved = true;
      // колесо идёт за пальцем: тянешь вниз — сверху приходит следующая цифра
      if (drag.moved) setPos(drag.i, drag.pos0 + Math.round(dy / 22));
    } else if (e.pointerType === 'mouse') {
      canvas.style.cursor = wheelAt(e) >= 0 ? 'ns-resize' : hitAt(e, [keyholeHit]) ? 'pointer' : '';
    }
  };
  const onUp = (e) => {
    if (!drag) return;
    const d = drag;
    drag = null;
    if (!d.moved) setPos(d.i, wheels[d.i].pos + (e.clientY < wheelScreenY(d.i) ? 1 : -1));
  };
  const onWheel = (e) => {
    if (!enabled) return;
    const i = wheelAt(e);
    if (i < 0) return;
    e.preventDefault();
    active = i;
    setPos(i, wheels[i].pos + (e.deltaY > 0 ? 1 : -1));
  };
  const onKey = (e) => {
    if (!enabled) return;
    if (/^[0-9]$/.test(e.key)) {
      ensureAudio();
      const w = wheels[active], cur = ((w.pos % 10) + 10) % 10;
      let delta = Number(e.key) - cur;
      if (delta > 5) delta -= 10;
      if (delta < -5) delta += 10;
      const i = active;
      active = Math.min(WHEELS - 1, active + 1);
      typed++;
      setPos(i, w.pos + delta);
      if (i === WHEELS - 1 && enabled) setTimeout(tryOpen, 350);
    } else if (e.key === 'ArrowLeft' || e.key === 'Backspace') active = Math.max(0, active - 1);
    else if (e.key === 'ArrowRight') active = Math.min(WHEELS - 1, active + 1);
    else if (e.key === 'ArrowUp') setPos(active, wheels[active].pos + 1);
    else if (e.key === 'ArrowDown') setPos(active, wheels[active].pos - 1);
    else if (e.key === 'Enter') tryOpen();
  };
  canvas.addEventListener('pointerdown', onDown);
  addEventListener('pointermove', onMove);
  addEventListener('pointerup', onUp);
  canvas.addEventListener('wheel', onWheel, { passive: false });
  addEventListener('keydown', onKey);

  function tryOpen() {
    if (!enabled) return;
    if (isRight()) unlock();
    else { shake = 1; buzz(); }
  }
  function unlock() {
    if (!enabled) return;
    enabled = false;
    opening = 0;
    canvas.style.cursor = '';
    clack();
    setTimeout(chime, 450);
    onUnlockStart?.(code());
  }

  // ── Звуки без файлов ──
  let ac = null;
  function ensureAudio() {
    if (ac) return;
    try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { ac = null; }
  }
  function blip(freq, dur, vol, type = 'triangle', when = 0) {
    if (!ac) return;
    const t0 = ac.currentTime + when, o = ac.createOscillator(), g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(ac.destination);
    o.start(t0);
    o.stop(t0 + dur + 0.02);
  }
  const tick = () => { blip(2400, 0.02, 0.04, 'square'); blip(900, 0.03, 0.03, 'triangle'); };
  const buzz = () => { blip(160, 0.16, 0.07, 'sawtooth'); blip(120, 0.2, 0.05, 'sawtooth', 0.12); };
  const clack = () => { blip(420, 0.06, 0.12, 'square'); blip(220, 0.12, 0.1, 'triangle', 0.03); };
  const chime = () => [880, 1108, 1318, 1760].forEach((f, i) => blip(f, 1.4, 0.06, 'sine', i * 0.11));

  function update(dt, t) {
    sky.update(dt, t, camera);
    if (arrive >= 0) {
      // замок прилетает из глубины по плавной спирали, делает оборот и мягко встаёт на место
      arrive += dt;
      const k = span(arrive, 0, 3.2), e = 1 - Math.pow(1 - k, 4);
      flyIn.position.set(Math.sin(k * Math.PI) * 2.2 * (1 - k), -Math.sin(k * Math.PI) * 1.2 * (1 - k), -120 * (1 - e));
      flyIn.rotation.set(0, (1 - e) * Math.PI * 2.5, (1 - e) * 0.5);
      flyIn.scale.setScalar(0.6 + 0.4 * e + Math.sin(span(arrive, 2.4, 3.4) * Math.PI) * 0.03);
      halo.material.opacity = e;
      if (arrive > 3.4) { arrive = -1; flyIn.position.set(0, 0, 0); flyIn.rotation.set(0, 0, 0); flyIn.scale.setScalar(1); }
    }
    // колёсики: пружина с лёгким «дотягиванием»
    wheels.forEach((w, i) => {
      const target = (w.pos + 0.5) * STEP;
      w.vel += ((target - w.angle) * 190 - w.vel * 19) * dt;
      w.angle += w.vel * dt;
      w.mesh.rotation.x = w.angle;
      const glow = opening >= 0 ? 0.55 * (1 - span(opening, 0.4, 1.4)) : i === active && enabled ? 0.12 + Math.sin(t * 3) * 0.05 : 0;
      w.mat.emissiveIntensity += (glow - w.mat.emissiveIntensity) * Math.min(1, dt * 8);
    });

    const face = opening >= 0 ? easeInOut(span(opening, 1.0, 2.2)) : 0;
    const idleY = -0.3 + Math.sin(t * 0.45) * 0.13 + tilt.x * 0.22;
    const idleX = 0.05 + Math.sin(t * 0.6) * 0.03 - tilt.y * 0.12;
    root.rotation.y += (idleY * (1 - face) - root.rotation.y) * Math.min(1, dt * 2.5);
    root.rotation.x += (idleX * (1 - face) - root.rotation.x) * Math.min(1, dt * 2.5);
    root.position.y = -1.0 + Math.sin(t * 1.1) * 0.06 + face * 0.35;
    if (shake > 0) {
      shake = Math.max(0, shake - dt * 1.8);
      root.position.x = Math.sin(t * 55) * 0.16 * shake;
      root.rotation.z = Math.sin(t * 42) * 0.05 * shake;
    } else { root.position.x = 0; root.rotation.z = 0; }

    for (let i = 0; i < sparkN; i++) {
      sparkPos[i * 3 + 1] += sparkVel[i] * dt;
      if (sparkPos[i * 3 + 1] > 11) sparkPos[i * 3 + 1] = -11;
    }
    sparkGeo.attributes.position.needsUpdate = true;

    if (opening >= 0) {
      opening += dt;
      const u = opening;
      // отъезд, пока замок открывается, затем быстрый рывок вперёд — сквозь сердце
      const dash = Math.pow(span(u, 1.95, 2.75), 2.2);
      camera.position.z = baseZ * (1 + 0.28 * easeInOut(span(u, 0.2, 1.4))) * (1 - 0.92 * dash);
      // замок разгорается сердцем и улетает в точку
      const away = Math.pow(span(u, 2.15, 2.7), 1.6);
      root.scale.setScalar((1 + Math.sin(span(u, 0, 0.35) * Math.PI) * 0.035) * (1 - away));
      // контур сердца расходится от замка навстречу камере
      const rk = span(u, 1.8, 2.75);
      trail.visible = rk > 0 && rk < 1;
      trail.position.set(0, root.position.y + 0.15, 0.7);
      trail.scale.setScalar(1 + Math.pow(rk, 1.8) * 5);
      trail.children.forEach((m) => { m.material.opacity = m.material.userData.op * Math.sin(Math.min(1, rk * 1.4) * Math.PI * 0.5) * (1 - Math.pow(rk, 3)); });
      shackle.position.y = easeBack(span(u, 0.35, 0.9)) * 1.25;
      pivot.rotation.y = -easeInOut(span(u, 0.9, 1.8)) * Math.PI * 0.92;
      bodyMat.emissiveIntensity = easeInOut(span(u, 1.2, 2.2)) * 0.9;
      halo.material.opacity = (1 + easeInOut(span(u, 1.2, 2.2)) * 1.6) * (1 - away);
      if (u > 1.95 && !dashed) { dashed = true; onDash?.(); }
      if (u > 2.75 && !done) { done = true; onUnlock?.(code()); }
    }
  }

  function dispose() {
    canvas.removeEventListener('pointerdown', onDown);
    removeEventListener('pointermove', onMove);
    removeEventListener('pointerup', onUp);
    canvas.removeEventListener('wheel', onWheel);
    removeEventListener('keydown', onKey);
  }

  // «Пропустить»: сразу запускаем анимацию открытия
  function skip() { if (enabled) unlock(); }

  // бесшовный переход: фон и звёзды замка прячутся, остаются только замок и контур сердца —
  // их рисуем поверх уже несущихся звёзд галактики
  function overlay() {
    scene.background = null;
    scene.children.forEach((c) => { if (c !== flyIn && c !== trail && !c.isLight) c.visible = false; });
  }

  return { scene, camera, update, resize: fit, tryOpen, dispose, code, skip, overlay, get opening() { return opening; } };
}

function roundedRect(x, y, w, h, r) {
  const s = new THREE.Shape();
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

// Колёсико-бочонок с выпуклыми бортиками
function makeWheelGeometry() {
  const h = 0.165, pts = [];
  const prof = [[0.0, -h], [0.3, -h], [0.385, -h + 0.004], [0.408, -h + 0.022], [0.41, -h + 0.045], [0.392, -h + 0.06]];
  prof.forEach(([r, y]) => pts.push(new THREE.Vector2(r, y)));
  for (let i = 0; i <= 12; i++) pts.push(new THREE.Vector2(0.385 + Math.sin((i / 12) * Math.PI) * 0.008, -h + 0.07 + (i / 12) * (2 * h - 0.14)));
  prof.slice().reverse().forEach(([r, y]) => pts.push(new THREE.Vector2(r, -y)));
  const g = new THREE.LatheGeometry(pts, 72);
  const pos = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setY(i, (pos.getY(i) + h) / (2 * h));
  g.computeVertexNormals();
  g.rotateZ(Math.PI / 2);
  return g;
}

function makeDigitTextures() {
  const cw = 128, ch = 220, W = cw * 10;
  const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = ch; return c; };
  const c = mk(), b = mk();
  const g = c.getContext('2d'), gb = b.getContext('2d');
  const band = ch * 0.17;
  const r = rng(5);
  const grd = g.createLinearGradient(0, 0, 0, ch);
  grd.addColorStop(0, '#b38e80'); grd.addColorStop(0.17, '#d9b0a4');
  grd.addColorStop(0.18, '#b86d89'); grd.addColorStop(0.5, '#d595ab'); grd.addColorStop(0.82, '#b86d89');
  grd.addColorStop(0.83, '#d9b0a4'); grd.addColorStop(1, '#b38e80');
  g.fillStyle = grd; g.fillRect(0, 0, W, ch);
  for (let i = 0; i < 260; i++) {
    g.fillStyle = `rgba(70,35,40,${0.04 + r() * 0.1})`;
    g.beginPath(); g.arc(r() * W, r() * ch, 2 + r() * 10, 0, Math.PI * 2); g.fill();
  }
  gb.fillStyle = '#bbb'; gb.fillRect(0, 0, W, ch);
  gb.fillStyle = '#fff'; gb.fillRect(0, 0, W, band); gb.fillRect(0, ch - band, W, band);
  const font = '700 104px "Manrope", "Arial", sans-serif';
  [g, gb].forEach((ctx, k) => {
    ctx.font = font; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (let d = 0; d < 10; d++) {
      ctx.save();
      ctx.translate(d * cw + cw / 2, ch / 2);
      ctx.rotate(Math.PI / 2);
      ctx.fillStyle = k ? '#000' : '#3a0f22';
      ctx.fillText(String(d), 0, 4);
      ctx.restore();
      ctx.fillStyle = k ? '#888' : 'rgba(60,15,35,.35)';
      ctx.fillRect(d * cw, band, 3, ch - 2 * band);
    }
  });
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const bump = new THREE.CanvasTexture(b);
  return { map, bump };
}

// Потёртый металл: пятна, царапины, неравномерный блеск
function wornTextures(base, seed) {
  const S = 1024, r = rng(seed * 101);
  const c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d');
  const rc = document.createElement('canvas'); rc.width = rc.height = S;
  const rg = rc.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, S, S);
  rg.fillStyle = '#5a5a5a'; rg.fillRect(0, 0, S, S);
  const blot = (ctx, x, y, rad, col) => {
    const gr = ctx.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, rad, 0, Math.PI * 2); ctx.fill();
  };
  // пятна потёртости: скопления мелких крапинок
  for (let i = 0; i < 130; i++) {
    const cx = r() * S, cy = r() * S, spread = 20 + r() * 110, dark = r() < 0.75;
    const n = 120 + r() * 380;
    for (let k = 0; k < n; k++) {
      const a = r() * Math.PI * 2, d = Math.pow(r(), 1.7) * spread;
      const x = cx + Math.cos(a) * d * (0.6 + r() * 0.8), y = cy + Math.sin(a) * d, s = 0.6 + r() * 2.6;
      const al = (0.05 + r() * 0.22) * (1 - d / spread);
      g.fillStyle = dark ? `rgba(${70 + r() * 40},${45 + r() * 25},${35 + r() * 20},${al})` : `rgba(240,${200 + r() * 30},${190 + r() * 30},${al})`;
      g.fillRect(x, y, s, s);
      rg.fillStyle = dark ? `rgba(230,230,230,${al * 1.5})` : `rgba(10,10,10,${al})`;
      rg.fillRect(x, y, s, s);
    }
  }
  for (let i = 0; i < 9000; i++) {
    const v = r();
    g.fillStyle = v < 0.5 ? `rgba(60,30,30,${r() * 0.12})` : `rgba(255,235,240,${r() * 0.1})`;
    g.fillRect(r() * S, r() * S, 1 + r() * 2, 1 + r() * 2);
  }
  g.lineCap = 'round';
  for (let i = 0; i < 70; i++) {
    const x = r() * S, y = r() * S, a = r() * Math.PI, l = 15 + r() * 70;
    g.strokeStyle = `rgba(255,230,235,${0.08 + r() * 0.15})`;
    g.lineWidth = 0.6 + r();
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
    rg.strokeStyle = 'rgba(30,30,30,.5)'; rg.lineWidth = 1;
    rg.beginPath(); rg.moveTo(x, y); rg.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); rg.stroke();
  }
  const map = new THREE.CanvasTexture(c), rough = new THREE.CanvasTexture(rc);
  map.colorSpace = THREE.SRGBColorSpace;
  [map, rough].forEach((t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(0.3, 0.3); t.anisotropy = 8; });
  return { map, rough };
}
