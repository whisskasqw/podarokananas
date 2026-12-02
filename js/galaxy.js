// Галактика: спиральные рукава из частиц, слова, сердечки, сердце над ядром
import * as THREE from 'three';
import { rng, glowTexture, heartXY, heartShape } from './util.js';

export const GALAXY = { radius: 48, arms: 4, spin: 0.15 };
export const armAngle = (arm, r) => (arm * Math.PI * 2) / GALAXY.arms + r * GALAXY.spin;

const C = {
  core: new THREE.Color('#fff0e2'),
  inner: new THREE.Color('#ff8db3'),
  mid: new THREE.Color('#e0479a'),
  outer: new THREE.Color('#8b6dff'),
};

function pointsMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uSize: { value: 0.3 }, uScale: { value: innerHeight / 2 } },
    vertexShader: /* glsl */ `
      attribute float aScale; attribute float aSeed; attribute vec3 aColor;
      uniform float uTime, uSize, uScale;
      varying vec3 vColor; varying float vTw;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        float tw = 0.7 + 0.3 * sin(uTime * (1.0 + aSeed * 2.5) + aSeed * 50.0);
        gl_PointSize = min(uSize * aScale * uScale / -mv.z, 90.0);
        vColor = aColor; vTw = tw;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vColor; varying float vTw;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        float a = pow(1.0 - d * 2.0, 1.8);
        gl_FragColor = vec4(vColor * a * vTw, 1.0);
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
}

function makePoints(n, fill, mat) {
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), sc = new Float32Array(n), sd = new Float32Array(n);
  const p = new THREE.Vector3(), c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const s = fill(i, p, c);
    pos.set([p.x, p.y, p.z], i * 3);
    col.set([c.r, c.g, c.b], i * 3);
    sc[i] = s;
    sd[i] = Math.random();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
  g.setAttribute('aScale', new THREE.BufferAttribute(sc, 1));
  g.setAttribute('aSeed', new THREE.BufferAttribute(sd, 1));
  const pts = new THREE.Points(g, mat);
  pts.frustumCulled = false;
  return pts;
}

export function createGalaxy({ scene, mobile, words }) {
  const group = new THREE.Group();
  scene.add(group);
  const r = rng(7);
  const mat = pointsMaterial();
  const R = GALAXY.radius;

  // Рукава
  const N = mobile ? 45000 : 85000;
  group.add(makePoints(N, (i, p, c) => {
    const bulge = r() < 0.12;
    if (bulge) {
      const rr = Math.pow(r(), 2) * 7, th = r() * Math.PI * 2, ph = Math.acos(2 * r() - 1);
      p.set(rr * Math.sin(ph) * Math.cos(th), rr * Math.cos(ph) * 0.45, rr * Math.sin(ph) * Math.sin(th));
      c.copy(C.core).lerp(C.inner, rr / 7).multiplyScalar(0.55);
      return 0.8 + r() * 1.4;
    }
    const rad = 2 + Math.pow(r(), 1.35) * R;
    const a = armAngle(i % GALAXY.arms, rad);
    const spread = 0.4 + rad * 0.085;
    const jx = Math.pow(r(), 2.4) * (r() < 0.5 ? 1 : -1) * spread;
    const jz = Math.pow(r(), 2.4) * (r() < 0.5 ? 1 : -1) * spread;
    const jy = Math.pow(r(), 3) * (r() < 0.5 ? 1 : -1) * (1.6 - rad / R);
    p.set(Math.cos(a) * rad + jx, jy, Math.sin(a) * rad + jz);
    const t = rad / R;
    if (t < 0.35) c.copy(C.core).lerp(C.inner, t / 0.35);
    else if (t < 0.7) c.copy(C.inner).lerp(C.mid, (t - 0.35) / 0.35);
    else c.copy(C.mid).lerp(C.outer, (t - 0.7) / 0.3);
    if (r() < 0.05) { c.setRGB(1, 0.95, 0.97); return 1.8 + r() * 2; }
    c.multiplyScalar(0.5 + t * 0.4);
    return 0.6 + r() * 1.3;
  }, mat));

  // Розовая туманность: крупные, едва заметные пятна вдоль рукавов
  group.add(makePoints(mobile ? 700 : 1400, (i, p, c) => {
    const rad = 4 + r() * R;
    const a = armAngle(i % GALAXY.arms, rad) + (r() - 0.5) * 0.5;
    p.set(Math.cos(a) * rad, (r() - 0.5) * 1.5, Math.sin(a) * rad);
    c.copy(rad / R < 0.6 ? C.mid : C.outer).multiplyScalar(0.035 + r() * 0.03);
    return 14 + r() * 22;
  }, mat));

  // Кольцо света вокруг ядра
  const ring = makePoints(mobile ? 2500 : 5000, (i, p, c) => {
    const a = r() * Math.PI * 2, rad = 1.6 + Math.pow(r(), 2) * 2.4;
    p.set(Math.cos(a) * rad, (r() - 0.5) * 0.12, Math.sin(a) * rad);
    c.copy(C.core).lerp(C.inner, (rad - 1.6) / 2.4).multiplyScalar(0.8);
    return 0.7 + r() * 1.2;
  }, mat);
  group.add(ring);

  const coreGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture([[0, 'rgba(255,240,230,1)'], [0.18, 'rgba(255,150,195,.6)'], [0.5, 'rgba(220,60,150,.15)'], [1, 'rgba(120,30,120,0)']]),
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  }));
  coreGlow.scale.set(16, 16, 1);
  group.add(coreGlow);

  // Звёзды фона
  const starN = 3500, sp = new Float32Array(starN * 3), scol = new Float32Array(starN * 3);
  for (let i = 0; i < starN; i++) {
    const v = new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize().multiplyScalar(260 + r() * 300);
    sp.set([v.x, v.y, v.z], i * 3);
    const k = 0.5 + r() * 0.5;
    scol.set(r() < 0.3 ? [k, k * 0.8, k] : [k, k, k], i * 3);
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  sg.setAttribute('color', new THREE.BufferAttribute(scol, 3));
  scene.add(new THREE.Points(sg, new THREE.PointsMaterial({
    size: 2.2, sizeAttenuation: false, vertexColors: true, map: glowTexture(), transparent: true,
    depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  })));

  // Сердце из частиц над ядром
  const heart = new THREE.Group();
  heart.position.y = 10.5;
  scene.add(heart);
  const HS = 5.2;
  heart.add(makePoints(mobile ? 5000 : 9000, (i, p, c) => {
    const t = r() * Math.PI * 2;
    const [hx, hy] = heartXY(t);
    const edge = r() < 0.55;
    const s = edge ? 1 + (r() - 0.5) * 0.06 : Math.pow(r(), 0.6);
    p.set(hx * HS * s, (hy - 0.1) * HS * s, (r() - 0.5) * 1.4 * (1 - s * 0.7));
    c.set(edge ? '#ff7aa8' : '#d63384').multiplyScalar(edge ? 0.9 : 0.5);
    if (r() < 0.06) c.setRGB(1, 0.85, 0.92);
    return edge ? 1 + r() * 1.4 : 0.6 + r();
  }, mat));
  const heartGlow = new THREE.Sprite(coreGlow.material.clone());
  heartGlow.material.opacity = 0.35;
  heartGlow.scale.set(14, 14, 1);
  heart.add(heartGlow);

  // Струйка света от сердца к ядру
  const streamN = 700, stPos = new Float32Array(streamN * 3), stPh = new Float32Array(streamN);
  for (let i = 0; i < streamN; i++) stPh[i] = r();
  const stream = makePoints(streamN, (i, p, c) => {
    c.set('#ffb3cf').multiplyScalar(0.6);
    return 0.6 + r() * 0.9;
  }, mat);
  stream.geometry.setAttribute('position', new THREE.BufferAttribute(stPos, 3));
  scene.add(stream);

  // Слова, лежащие на диске вдоль рукавов
  const wordMeshes = [];
  const texCache = new Map();
  const wordCount = mobile ? 70 : 110;
  for (let i = 0; i < wordCount; i++) {
    const text = words[i % words.length];
    if (!texCache.has(text)) texCache.set(text, wordTexture(text));
    const { tex, aspect } = texCache.get(text);
    const rad = 7 + r() * (R - 9);
    const th = armAngle(i % GALAXY.arms, rad) + (r() - 0.5) * 0.4;
    const h = 0.75 + (rad / R) * 0.9;
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(h * aspect, h),
      new THREE.MeshBasicMaterial({
        map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending, toneMapped: false, opacity: 0.95,
      }),
    );
    m.position.set(Math.cos(th) * rad, 0.2 + r() * 0.5, Math.sin(th) * rad);
    m.rotation.set(-Math.PI / 2, Math.PI / 2 - th, 0, 'YXZ');
    group.add(m);
    wordMeshes.push(m);
  }

  // Летающие сердечки
  const heartsN = mobile ? 90 : 150;
  const hGeo = new THREE.ExtrudeGeometry(heartShape(0.42), {
    depth: 0.14, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 3, curveSegments: 20,
  });
  hGeo.center();
  const hMat = new THREE.MeshStandardMaterial({ color: '#ff6f9c', emissive: '#ff2f72', emissiveIntensity: 0.6, roughness: 0.35, metalness: 0.15 });
  const hearts = new THREE.InstancedMesh(hGeo, hMat, heartsN);
  const hData = [];
  const tints = ['#ff6f9c', '#ff3d7f', '#ffb3cc', '#c792ff', '#ffffff'].map((x) => new THREE.Color(x));
  for (let i = 0; i < heartsN; i++) {
    hData.push({
      rad: 4 + Math.pow(r(), 0.8) * (R - 6), a: r() * Math.PI * 2, y: (r() - 0.5) * 7,
      w: (0.02 + r() * 0.05) * (r() < 0.5 ? 1 : -1), spin: 0.3 + r() * 1.2, ph: r() * 6, s: 0.5 + r() * 0.8,
    });
    hearts.setColorAt(i, tints[Math.floor(r() * tints.length)]);
  }
  group.add(hearts);
  scene.add(new THREE.AmbientLight('#ffd6e5', 0.6));
  const centerLight = new THREE.PointLight('#ffb6d2', 900, 0, 2);
  centerLight.position.y = 4;
  scene.add(centerLight);

  const dummy = new THREE.Object3D();
  const camLocal = new THREE.Vector3();

  function update(dt, t, camera) {
    group.rotation.y += dt * 0.012;
    ring.rotation.y += dt * 0.25;
    mat.uniforms.uTime.value = t;

    // сердце бьётся и поворачивается к зрителю
    const beat = 1 + 0.05 * Math.pow(Math.max(0, Math.sin(t * 2.6)), 12) + 0.03 * Math.pow(Math.max(0, Math.sin(t * 2.6 - 0.5)), 12);
    heart.scale.setScalar(beat);
    heart.rotation.y = Math.atan2(camera.position.x, camera.position.z);

    for (let i = 0; i < streamN; i++) {
      const k = (stPh[i] + t * 0.12) % 1;
      const a = stPh[i] * 40 + t;
      const rr = 0.15 + (1 - k) * 0.25;
      stPos[i * 3] = Math.cos(a) * rr;
      stPos[i * 3 + 1] = 10.5 - 5.1 - k * 5;
      stPos[i * 3 + 2] = Math.sin(a) * rr;
    }
    stream.geometry.attributes.position.needsUpdate = true;

    camLocal.copy(camera.position);
    group.worldToLocal(camLocal);
    for (let i = 0; i < heartsN; i++) {
      const d = hData[i];
      d.a += d.w * dt;
      dummy.position.set(Math.cos(d.a) * d.rad, d.y + Math.sin(t * 0.8 + d.ph) * 0.5, Math.sin(d.a) * d.rad);
      dummy.rotation.set(0, t * d.spin + d.ph, Math.sin(t + d.ph) * 0.2);
      dummy.scale.setScalar(d.s);
      dummy.updateMatrix();
      hearts.setMatrixAt(i, dummy.matrix);
    }
    hearts.instanceMatrix.needsUpdate = true;
  }

  function resize(height) { mat.uniforms.uScale.value = height / 2; }

  return { group, update, resize };
}

function wordTexture(text) {
  const fs = 84;
  const c = document.createElement('canvas');
  const g = c.getContext('2d');
  const font = `italic 600 ${fs}px "Cormorant Garamond", Georgia, serif`;
  g.font = font;
  const w = Math.ceil(g.measureText(text).width + fs);
  const h = Math.ceil(fs * 1.6);
  c.width = w; c.height = h;
  g.font = font;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.shadowColor = 'rgba(255,90,150,.95)';
  g.shadowBlur = 22;
  g.fillStyle = '#ffd2e2';
  g.fillText(text, w / 2, h / 2);
  g.shadowBlur = 6;
  g.fillStyle = '#fff3f7';
  g.fillText(text, w / 2, h / 2);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return { tex, aspect: w / h };
}
