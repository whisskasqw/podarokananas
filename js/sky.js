// Тёмное небо: мерцающие маленькие звёзды и пролетающие кометы
import * as THREE from 'three';
import { rng } from './util.js';

export function createSky(scene, { radius = 1800, stars = 7000, comets = 5, cometSize = 1, cometSpeed = 1, cometBright = 1, gap = [1.5, 6.5], drift = 0 } = {}) {
  const r = rng(77);
  const px = Math.min(devicePixelRatio, 2);

  // ── Звёзды ──
  const pos = new Float32Array(stars * 3), col = new Float32Array(stars * 3);
  const size = new Float32Array(stars), seed = new Float32Array(stars);
  const tints = [[1, 1, 1], [0.8, 0.86, 1], [1, 0.9, 0.78], [1, 0.82, 0.92], [0.88, 0.82, 1]];
  for (let i = 0; i < stars; i++) {
    const v = new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize().multiplyScalar(radius * (0.85 + r() * 0.3));
    pos.set([v.x, v.y, v.z], i * 3);
    const t = tints[Math.floor(r() * tints.length)], k = 0.45 + Math.pow(r(), 3) * 0.9;
    col.set([t[0] * k, t[1] * k, t[2] * k], i * 3);
    size[i] = (1.1 + Math.pow(r(), 5) * 3) * px;
    seed[i] = r();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
  g.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  const starMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      attribute vec3 aColor; attribute float aSize; attribute float aSeed;
      uniform float uTime; varying vec3 vColor;
      void main() {
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        float sp = 0.6 + aSeed * 2.6;
        float tw = 0.45 + 0.55 * pow(0.5 + 0.5 * sin(uTime * sp + aSeed * 90.0), 3.0);
        gl_PointSize = aSize * (0.75 + tw * 0.5) + 1.0;
        float breath = 0.85 + 0.15 * sin(uTime * 0.45 + position.x * 0.003 + position.y * 0.002); // фон медленно «дышит»
        vColor = aColor * (0.35 + tw) * breath;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      void main() {
        vec2 uv = gl_PointCoord - 0.5;
        float d = length(uv) * 2.0;
        if (d > 1.0) discard;
        vec2 q = abs(uv) * 2.0;
        float a = exp(-d * d * 10.0) + (exp(-q.x * 22.0) * (1.0 - q.y) + exp(-q.y * 22.0) * (1.0 - q.x)) * 0.35;
        gl_FragColor = vec4(vColor * a, 1.0);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  });
  const starPts = new THREE.Points(g, starMat);
  starPts.frustumCulled = false;
  scene.add(starPts);

  // ── Кометы: яркая голова + тающий хвост ──
  const TRAIL = 150;
  const cn = comets * TRAIL;
  const cPos = new Float32Array(cn * 3), cA = new Float32Array(cn), cS = new Float32Array(cn);
  const cg = new THREE.BufferGeometry();
  cg.setAttribute('position', new THREE.BufferAttribute(cPos, 3));
  cg.setAttribute('aAlpha', new THREE.BufferAttribute(cA, 1));
  cg.setAttribute('aSize', new THREE.BufferAttribute(cS, 1));
  const cMat = new THREE.ShaderMaterial({
    vertexShader: /* glsl */ `
      attribute float aAlpha; attribute float aSize; varying float vA;
      void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_PointSize = aSize; vA = aAlpha; }`,
    fragmentShader: /* glsl */ `
      varying float vA;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        if (d > 1.0) discard;
        vec3 c = mix(vec3(1.0, 0.55, 0.8), vec3(1.0, 0.97, 1.0), vA);
        gl_FragColor = vec4(c * (exp(-d * d * 7.0) + exp(-d * 2.5) * 0.35) * vA * ${(1.4 * cometBright).toFixed(3)}, 1.0);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  });
  const cometPts = new THREE.Points(cg, cMat);
  cometPts.frustumCulled = false;
  scene.add(cometPts);

  const list = Array.from({ length: comets }, (_, i) => ({ life: -1 - i * 1.7 - r() * 2, dur: 1, p: new THREE.Vector3(), v: new THREE.Vector3(), len: 1 }));
  const tmp = new THREE.Vector3();
  function spawn(c, camera) {
    // запускаем в координатах экрана: комета всегда пролетает по видимому небу, в верхней части
    const D = radius * 0.6, tf = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const sx = -0.85 + r() * 1.7, sy = 0.2 + r() * 0.7;
    c.p.set(sx * D * tf * camera.aspect, sy * D * tf, -D);
    const dirX = (sx > 0 ? -1 : 1) * (0.55 + r() * 0.45);
    c.v.set(dirX, -(0.15 + r() * 0.45), (r() - 0.5) * 0.3).normalize().multiplyScalar(D * tf * (0.45 + r() * 0.35) * cometSpeed);
    c.p.applyQuaternion(camera.quaternion).add(camera.position);
    c.v.applyQuaternion(camera.quaternion);
    c.dur = (2.2 + r() * 1.8) / Math.sqrt(cometSpeed);
    c.len = 0.35 + r() * 0.3;
    c.life = 0;
  }

  function update(dt, t, camera) {
    starMat.uniforms.uTime.value = t;
    starPts.position.copy(camera.position);
    starPts.rotation.y = t * drift;
    starPts.rotation.x = t * drift * 0.35;
    list.forEach((c, ci) => {
      const before = c.life;
      c.life += dt;
      if (before < 0 && c.life >= 0) spawn(c, camera);
      else if (c.life >= c.dur) c.life = -(gap[0] + r() * (gap[1] - gap[0]));
      const alive = c.life >= 0;
      const k = alive ? c.life / c.dur : 0;
      const fade = alive ? Math.min(1, k * 6) * Math.min(1, (1 - k) * 4) : 0;
      if (alive) c.p.addScaledVector(c.v, dt);
      for (let j = 0; j < TRAIL; j++) {
        const i = ci * TRAIL + j, f = j / (TRAIL - 1);
        tmp.copy(c.p).addScaledVector(c.v, -f * c.len * 2.2);
        cPos[i * 3] = tmp.x; cPos[i * 3 + 1] = tmp.y; cPos[i * 3 + 2] = tmp.z;
        cA[i] = fade * Math.pow(1 - f, 1.8);
        cS[i] = (j === 0 ? 9 : 5.5 * Math.pow(1 - f, 0.8) + 1.2) * px * cometSize;
      }
    });
    cg.attributes.position.needsUpdate = true;
    cg.attributes.aAlpha.needsUpdate = true;
    cg.attributes.aSize.needsUpdate = true;
  }
  return { update };
}
