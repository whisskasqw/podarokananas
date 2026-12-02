// 3D-замок в форме сердца с кодовыми колёсиками ДД.ММ.ГГГГ
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { heartShape, hashCode, glowTexture, rng, easeInOut, easeOut, span } from './util.js';

const WHEELS = 8;
const STEP = (Math.PI * 2) / 10;

export function createLock({ renderer, canvas, hash, onChange, onWrong, onUnlockStart, onUnlock }) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#12071a');
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  const camera = new THREE.PerspectiveCamera(34, innerWidth / innerHeight, 0.1, 200);
  const key = new THREE.DirectionalLight('#fff3f0', 2.2);
  key.position.set(3, 5, 7);
  const rim = new THREE.DirectionalLight('#ff5d97', 4);
  rim.position.set(-6, 3, -5);
  const fill = new THREE.PointLight('#ff8fb8', 8, 0, 2);
  fill.position.set(0, -3, 5);
  scene.add(key, rim, fill);

  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture([[0, 'rgba(255,110,170,.55)'], [0.4, 'rgba(160,60,140,.22)'], [1, 'rgba(60,10,60,0)']]),
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  halo.scale.set(16, 16, 1);
  halo.position.z = -4;
  scene.add(halo);

  // Плавающие искры на фоне
  const sparkN = 320, r0 = rng(3);
  const sparkPos = new Float32Array(sparkN * 3), sparkVel = new Float32Array(sparkN);
  for (let i = 0; i < sparkN; i++) {
    sparkPos.set([(r0() - 0.5) * 30, (r0() - 0.5) * 20, -12 + r0() * 10], i * 3);
    sparkVel[i] = 0.15 + r0() * 0.5;
  }
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
  const sparks = new THREE.Points(sparkGeo, new THREE.PointsMaterial({
    size: 0.22, map: glowTexture(), color: '#ff9cc4', transparent: true, opacity: 0.8,
    depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  }));
  scene.add(sparks);

  // ── Корпус ──
  const root = new THREE.Group();
  scene.add(root);
  const bodyGeo = new THREE.ExtrudeGeometry(heartShape(2.3), {
    depth: 0.9, bevelEnabled: true, bevelThickness: 0.22, bevelSize: 0.2, bevelSegments: 10, curveSegments: 64,
  });
  bodyGeo.center();
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: '#e9a2a6', metalness: 1, roughness: 0.26, clearcoat: 0.6, clearcoatRoughness: 0.2,
    emissive: '#ff2f78', emissiveIntensity: 0,
  });
  const body = new THREE.Mesh(bodyGeo, bodyMat);
  root.add(body);
  const FRONT = 0.67;

  const WY = 0.3;
  const plate = new THREE.Mesh(
    new RoundedBoxGeometry(3.7, 1.12, 0.3, 4, 0.14),
    new THREE.MeshPhysicalMaterial({ color: '#2b0f22', metalness: 0.5, roughness: 0.35, clearcoat: 1 }),
  );
  plate.position.set(0, WY, FRONT);
  root.add(plate);

  // Замочная скважина в форме сердечка
  const hole = new THREE.Mesh(new THREE.ShapeGeometry(heartShape(0.3)), new THREE.MeshBasicMaterial({ color: '#4a1530' }));
  hole.position.set(0, -1.0, FRONT + 0.005);
  const slot = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 0.32), hole.material);
  slot.position.set(0, -1.33, FRONT + 0.005);
  root.add(hole, slot);

  // ── Колёсики ──
  const digitTex = makeDigitTexture();
  const capMat = new THREE.MeshPhysicalMaterial({ color: '#e9a2a6', metalness: 1, roughness: 0.3 });
  const wheelGeo = new THREE.CylinderGeometry(0.4, 0.4, 0.34, 64);
  wheelGeo.rotateZ(Math.PI / 2);
  const wheels = [];
  const xs = [];
  let x = -1.66;
  for (let i = 0; i < WHEELS; i++) {
    xs.push(x);
    x += 0.37 + (i === 1 || i === 3 ? 0.17 : 0);
  }
  const shift = -(xs[0] + xs[WHEELS - 1]) / 2;
  for (let i = 0; i < WHEELS; i++) {
    const mat = new THREE.MeshPhysicalMaterial({
      map: digitTex, metalness: 0.15, roughness: 0.45, clearcoat: 0.8, emissive: '#ff4d8d', emissiveIntensity: 0,
    });
    const m = new THREE.Mesh(wheelGeo, [mat, capMat, capMat]);
    m.position.set(xs[i] + shift, WY, FRONT);
    root.add(m);
    wheels.push({ mesh: m, mat, pos: 0, angle: STEP * 0.5 });
  }
  [1, 3].forEach((i) => {
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.045, 16, 12), capMat);
    dot.position.set((xs[i] + xs[i + 1]) / 2 + shift, WY - 0.28, FRONT + 0.16);
    root.add(dot);
  });

  // ── Дужка ──
  const shMat = new THREE.MeshPhysicalMaterial({ color: '#f6d9d4', metalness: 1, roughness: 0.16, clearcoat: 0.7 });
  const R = 1.22, tube = 0.17, legLen = 1.35, baseY = 1.3;
  const pivot = new THREE.Group();
  pivot.position.x = R;
  const shackle = new THREE.Group();
  shackle.position.x = -R;
  const arc = new THREE.Mesh(new THREE.TorusGeometry(R, tube, 24, 72, Math.PI), shMat);
  arc.position.y = baseY + legLen;
  const legGeo = new THREE.CylinderGeometry(tube, tube, legLen, 24);
  const legL = new THREE.Mesh(legGeo, shMat), legR = new THREE.Mesh(legGeo, shMat);
  legL.position.set(-R, baseY + legLen / 2, 0);
  legR.position.set(R, baseY + legLen / 2, 0);
  shackle.add(arc, legL, legR);
  pivot.add(shackle);
  root.add(pivot);

  // ── Вспышка частиц при открытии ──
  const burstN = 900, rb = rng(11);
  const bPos = new Float32Array(burstN * 3), bVel = new Float32Array(burstN * 3);
  for (let i = 0; i < burstN; i++) {
    const v = new THREE.Vector3(rb() - 0.5, rb() - 0.5, rb() - 0.5).normalize().multiplyScalar(2 + rb() * 9);
    bVel.set([v.x, v.y, v.z], i * 3);
  }
  const bGeo = new THREE.BufferGeometry();
  bGeo.setAttribute('position', new THREE.BufferAttribute(bPos, 3));
  const burst = new THREE.Points(bGeo, new THREE.PointsMaterial({
    size: 0.3, map: glowTexture(), color: '#ff8fbd', transparent: true, opacity: 0,
    depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  }));
  scene.add(burst);

  // ── Состояние и ввод ──
  let enabled = true, active = 0, drag = null, opening = -1, shake = 0, done = false;
  const pointer = new THREE.Vector2(), tilt = new THREE.Vector2();
  const ray = new THREE.Raycaster();
  const meshes = wheels.map((w) => w.mesh);

  const code = () => wheels.map((w) => ((w.pos % 10) + 10) % 10).join('');
  const isRight = () => hashCode(code()) === hash;

  function setPos(i, p) {
    if (wheels[i].pos === p) return;
    wheels[i].pos = p;
    tick();
    onChange?.(code());
    if (isRight()) unlock();
  }

  function fit() {
    camera.aspect = innerWidth / innerHeight;
    const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const needH = 6.4 / 2 / 0.6 / t;
    const needW = 4.8 / 2 / 0.86 / (t * camera.aspect);
    camera.position.set(0, 0, Math.max(needH, needW));
    camera.updateProjectionMatrix();
  }
  fit();

  function wheelAt(e) {
    pointer.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    ray.setFromCamera(pointer, camera);
    const hit = ray.intersectObjects(meshes, false)[0];
    return hit ? meshes.indexOf(hit.object) : -1;
  }
  function wheelScreenY(i) {
    const v = wheels[i].mesh.getWorldPosition(new THREE.Vector3()).project(camera);
    return (-v.y * 0.5 + 0.5) * innerHeight;
  }

  const onDown = (e) => {
    if (!enabled) return;
    ensureAudio();
    const i = wheelAt(e);
    if (i < 0) return;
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
      if (drag.moved) setPos(drag.i, drag.pos0 + Math.round(-dy / 24));
    } else if (e.pointerType === 'mouse') {
      canvas.style.cursor = wheelAt(e) >= 0 ? 'ns-resize' : '';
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
    setPos(i, wheels[i].pos + (e.deltaY < 0 ? 1 : -1));
  };
  const onKey = (e) => {
    if (!enabled) return;
    if (/^[0-9]$/.test(e.key)) {
      ensureAudio();
      const w = wheels[active], cur = ((w.pos % 10) + 10) % 10;
      const d = Number(e.key);
      let delta = d - cur;
      if (delta > 5) delta -= 10;
      if (delta < -5) delta += 10;
      const i = active;
      active = Math.min(WHEELS - 1, active + 1);
      setPos(i, w.pos + delta);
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
    else { shake = 1; buzz(); onWrong?.(); }
  }

  function unlock() {
    if (!enabled) return;
    enabled = false;
    opening = 0;
    canvas.style.cursor = '';
    chime();
    onUnlockStart?.(code());
  }

  // ── Звуки (короткие щелчки, без файлов) ──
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
  const tick = () => blip(1800, 0.03, 0.05, 'square');
  const buzz = () => { blip(180, 0.18, 0.08, 'sawtooth'); blip(140, 0.2, 0.06, 'sawtooth', 0.12); };
  const chime = () => [880, 1108, 1318, 1760].forEach((f, i) => blip(f, 1.2, 0.07, 'sine', i * 0.12));

  function update(dt, t) {
    // колёсики докручиваются плавно
    wheels.forEach((w, i) => {
      const target = (w.pos + 0.5) * STEP;
      w.angle += (target - w.angle) * Math.min(1, dt * 14);
      w.mesh.rotation.x = w.angle;
      const glowTarget = opening >= 0 ? 0.6 : i === active && enabled ? 0.22 + Math.sin(t * 4) * 0.08 : 0;
      w.mat.emissiveIntensity += (glowTarget - w.mat.emissiveIntensity) * Math.min(1, dt * 8);
    });

    root.rotation.y += (tilt.x * 0.28 - root.rotation.y) * Math.min(1, dt * 3);
    root.rotation.x += (-tilt.y * 0.16 - root.rotation.x) * Math.min(1, dt * 3);
    root.position.y = -1.15 + Math.sin(t * 1.3) * 0.07;
    if (shake > 0) {
      shake = Math.max(0, shake - dt * 1.6);
      root.position.x = Math.sin(t * 60) * 0.18 * shake;
      root.rotation.z = Math.sin(t * 45) * 0.05 * shake;
    } else { root.position.x = 0; root.rotation.z = 0; }

    for (let i = 0; i < sparkN; i++) {
      sparkPos[i * 3 + 1] += sparkVel[i] * dt;
      if (sparkPos[i * 3 + 1] > 10) sparkPos[i * 3 + 1] = -10;
    }
    sparkGeo.attributes.position.needsUpdate = true;

    if (opening >= 0) {
      opening += dt;
      const u = opening;
      pivot.children[0].position.y = easeOut(span(u, 0.35, 0.9)) * 1.05;
      pivot.rotation.y = -easeInOut(span(u, 0.9, 1.6)) * 2.4;
      bodyMat.emissiveIntensity = span(u, 0.2, 1.8) * 0.9;
      const grow = easeInOut(span(u, 1.7, 2.6));
      root.scale.setScalar(1 + grow * 0.35);
      halo.material.opacity = 1 + grow * 2;
      if (u > 1.7) {
        const k = u - 1.7;
        burst.material.opacity = Math.max(0, 1 - k / 1.4);
        for (let i = 0; i < burstN * 3; i++) bPos[i] = bVel[i] * easeOut(Math.min(1, k / 1.4)) * 1.4;
        bGeo.attributes.position.needsUpdate = true;
      }
      if (u > 2.4 && !done) { done = true; onUnlock?.(code()); }
    }
  }

  function dispose() {
    canvas.removeEventListener('pointerdown', onDown);
    removeEventListener('pointermove', onMove);
    removeEventListener('pointerup', onUp);
    canvas.removeEventListener('wheel', onWheel);
    removeEventListener('keydown', onKey);
  }

  return { scene, camera, update, resize: fit, tryOpen, dispose, code };
}

// Полоса из 10 цифр, оборачивается вокруг колёсика
function makeDigitTexture() {
  const cw = 128, ch = 200;
  const c = document.createElement('canvas');
  c.width = cw * 10; c.height = ch;
  const g = c.getContext('2d');
  const bg = g.createLinearGradient(0, 0, 0, ch);
  bg.addColorStop(0, '#e9d6d3');
  bg.addColorStop(0.5, '#fff4f1');
  bg.addColorStop(1, '#e9d6d3');
  g.fillStyle = bg;
  g.fillRect(0, 0, c.width, ch);
  g.fillStyle = '#3a1229';
  g.font = '700 124px "Cormorant Garamond", Georgia, serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (let d = 0; d < 10; d++) {
    g.save();
    g.translate(d * cw + cw / 2, ch / 2);
    g.rotate(Math.PI / 2);
    g.fillText(String(d), 0, 6);
    g.restore();
    g.fillStyle = 'rgba(58,18,41,.18)';
    g.fillRect(d * cw, 0, 2, ch);
    g.fillStyle = '#3a1229';
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
