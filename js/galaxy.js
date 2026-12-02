// Галактика: живые спиральные рукава, которые медленно текут; слова, сердечки, большое сердце над ядром
import * as THREE from 'three';
import { rng, glowTexture } from './util.js';
import { createSky } from './sky.js';
import { createHeartField } from './hearts.js';

export const GALAXY = { radius: 120, arms: 4, spin: 0.055 };
// Как у Млечного Пути: перемычка в центре, от её концов — два больших рукава разной длины и закрутки,
// между ними — два слабых второстепенных
export const BAR = { angle: 0.6, half: 20 };
const ARMS = [
  { spin: 0.05, rmin: 18, rmax: 1.0, w: 1.0, b: 1.0 },
  { spin: 0.058, rmin: 18, rmax: 0.8, w: 0.85, b: 0.95 },
  { spin: 0.054, rmin: 34, rmax: 0.92, w: 0.26, b: 0.6 },
  { spin: 0.054, rmin: 34, rmax: 0.72, w: 0.2, b: 0.55 },
];
ARMS.forEach((A, i) => {
  // большие рукава начинаются ровно на концах перемычки
  A.off = i < 2 ? BAR.angle + i * Math.PI - A.rmin * A.spin : BAR.angle + Math.PI / 2 + (i - 2) * Math.PI + 0.35 - A.rmin * A.spin;
});
export const armAngle = (arm, r) => ARMS[arm % ARMS.length].off + r * ARMS[arm % ARMS.length].spin;
const ARM_W = ARMS.reduce((s, A) => s + A.w, 0);
function pickArm(r) { let x = r() * ARM_W; for (let i = 0; i < ARMS.length; i++) { x -= ARMS[i].w; if (x <= 0) return i; } return 0; }
// Угловая скорость: центр вращается чуть быстрее краёв — рукава медленно «текут»
export const omega = (r) => 0.008 + 0.12 / (r + 20);
const OMEGA_GLSL = 'float omega(float r){ return 0.008 + 0.12 / (r + 20.0); }';

const HEART_Y = 50;

// Чёткие звёзды: яркое ядро в один-два пикселя + тонкий ореол; у ярких — лучи
function starMaterial(orbit) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uPx: { value: 1.6 }, uBeat: { value: 1 }, uVis: { value: 1 }, uDim: { value: 1 } },
    vertexShader: /* glsl */ `
      ${OMEGA_GLSL}
      attribute float aScale; attribute float aSeed; attribute float aType; attribute vec3 aColor;
      uniform float uTime, uPx, uBeat, uVis, uDim;
      varying vec3 vColor; varying float vType;
      void main() {
        vec3 p = position;
        ${orbit ? `
        // position = (радиус, начальный угол, высота)
        float r = p.x + sin(uTime * 0.25 + aSeed * 31.0) * 0.12 * (1.0 + p.x * 0.01);
        float a = p.y + uTime * omega(p.x);
        p = vec3(cos(a) * r, p.z, sin(a) * r);` : `p *= uBeat;`}
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float near = clamp(pow(140.0 / -mv.z, 0.72), 0.45, 7.0);
        // мерцание: у звёздочек-искр сильнее, у пыли едва заметное
        float sp = 0.8 + aSeed * 2.2;
        float tw = aType > 0.5
          ? 0.45 + 0.75 * pow(0.5 + 0.5 * sin(uTime * sp + aSeed * 60.0), 2.0)
          : 0.8 + 0.2 * sin(uTime * sp + aSeed * 60.0);
        // «дыхание»: мягкая волна яркости медленно расходится от центра
        float breath = 0.9 + 0.1 * sin(uTime * 0.7 - length(p.xz) * 0.05);
        gl_PointSize = max(1.0, aScale * uPx * near * (aType > 0.5 ? 0.85 + tw * 0.3 : 1.0));
        // издалека тысячи точек сливаются в пятно — приглушаем далёкие, чтобы галактика не «пересвечивала»
        float far = mix(1.0, 0.28, smoothstep(400.0, 1600.0, -mv.z));
        vColor = aColor * tw * breath * far * uVis * uDim * clamp(near * 1.1, 0.55, 1.0);
        vType = aType;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vColor; varying float vType;
      void main() {
        vec2 uv = gl_PointCoord - 0.5;
        float d = length(uv) * 2.0;
        if (d > 1.0) discard;
        float a = exp(-d * d * 14.0) + exp(-d * 4.5) * 0.22;
        if (vType > 0.5) {
          // четыре луча
          vec2 q = abs(uv) * 2.0;
          a = exp(-d * d * 22.0) * 1.2 + exp(-d * 6.0) * 0.12;
          a += (exp(-q.x * 30.0) * pow(1.0 - q.y, 1.5) + exp(-q.y * 30.0) * pow(1.0 - q.x, 1.5)) * 0.9;
          if (vType > 1.5) {
            // ещё четыре тонких диагональных луча — восьмиконечная звёздочка
            vec2 w = abs(vec2(uv.x + uv.y, uv.x - uv.y)) * 1.414;
            a += (exp(-w.x * 40.0) * pow(max(0.0, 1.0 - w.y), 2.0) + exp(-w.y * 40.0) * pow(max(0.0, 1.0 - w.x), 2.0)) * 0.45;
          }
        }
        gl_FragColor = vec4(vColor * a, 1.0);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  });
}

// Мягкая туманность: плоские облака, всегда повёрнутые к камере. В отличие от точек у них нет
// предела размера, поэтому туман одинаково плотный и вблизи, и издалека.
function fogMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uVis: { value: 1 }, uDim: { value: 1 } },
    vertexShader: /* glsl */ `
      ${OMEGA_GLSL}
      attribute vec3 iPos; attribute float iScale; attribute vec3 iColor;
      uniform float uTime, uVis, uDim;
      varying vec3 vColor; varying vec2 vUv;
      void main() {
        float a = iPos.y + uTime * omega(iPos.x);
        vec4 mv = modelViewMatrix * vec4(cos(a) * iPos.x, iPos.z, sin(a) * iPos.x, 1.0);
        float size = iScale * 0.52;
        // облако, в которое влетаем, плавно тает, а не «выскакивает» из-за камеры
        float fade = smoothstep(size * 0.12, size * 0.6, -mv.z);
        mv.xy += position.xy * size;
        gl_Position = projectionMatrix * mv;
        vUv = position.xy * 2.0;
        vColor = iColor * uVis * uDim * fade;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vColor; varying vec2 vUv;
      void main() {
        float d = length(vUv);
        if (d > 1.0) discard;
        gl_FragColor = vec4(vColor * pow(1.0 - d, 2.2), 1.0);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  });
}
function buildFog(n, fill, mat) {
  const g = new THREE.InstancedBufferGeometry();
  const plane = new THREE.PlaneGeometry(1, 1);
  g.index = plane.index;
  g.setAttribute('position', plane.getAttribute('position'));
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), sc = new Float32Array(n);
  const o = { p: new THREE.Vector3(), c: new THREE.Color(), s: 1, t: 0 };
  for (let i = 0; i < n; i++) {
    fill(i, o);
    pos.set([o.p.x, o.p.y, o.p.z], i * 3);
    col.set([o.c.r, o.c.g, o.c.b], i * 3);
    sc[i] = o.s;
  }
  g.setAttribute('iPos', new THREE.InstancedBufferAttribute(pos, 3));
  g.setAttribute('iColor', new THREE.InstancedBufferAttribute(col, 3));
  g.setAttribute('iScale', new THREE.InstancedBufferAttribute(sc, 1));
  g.instanceCount = n;
  const m = new THREE.Mesh(g, mat);
  m.frustumCulled = false;
  return m;
}

function buildPoints(n, fill, mat) {
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
  const sc = new Float32Array(n), sd = new Float32Array(n), ty = new Float32Array(n);
  const o = { p: new THREE.Vector3(), c: new THREE.Color(), s: 1, t: 0 };
  for (let i = 0; i < n; i++) {
    o.t = 0;
    fill(i, o);
    pos.set([o.p.x, o.p.y, o.p.z], i * 3);
    col.set([o.c.r, o.c.g, o.c.b], i * 3);
    sc[i] = o.s; ty[i] = o.t; sd[i] = Math.random();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
  g.setAttribute('aScale', new THREE.BufferAttribute(sc, 1));
  g.setAttribute('aSeed', new THREE.BufferAttribute(sd, 1));
  g.setAttribute('aType', new THREE.BufferAttribute(ty, 1));
  const pts = new THREE.Points(g, mat);
  pts.frustumCulled = false;
  return pts;
}

const GRAD = [
  [0.0, '#fff0e4'], [0.08, '#ffd9c8'], [0.18, '#ffb3a0'], [0.3, '#ff8a7e'], [0.44, '#ff6168'],
  [0.58, '#f2445a'], [0.72, '#d8304e'], [0.86, '#b72046'], [1.0, '#8e1640'],
].map(([k, c]) => [k, new THREE.Color(c)]);
function gradAt(t, out) {
  for (let i = 1; i < GRAD.length; i++) {
    if (t <= GRAD[i][0]) return out.copy(GRAD[i - 1][1]).lerp(GRAD[i][1], (t - GRAD[i - 1][0]) / (GRAD[i][0] - GRAD[i - 1][0]));
  }
  return out.copy(GRAD[GRAD.length - 1][1]);
}
const WHITE = new THREE.Color(1, 1, 1);
const STAR_TINTS = ['#ffffff', '#fff3e6', '#ffe0c4', '#ffd0c8', '#ffc4cc', '#ffe8ec'].map((c) => new THREE.Color(c));

export function createGalaxy({ scene, renderer, mobile, words }) {
  const r = rng(7);
  const R = GALAXY.radius;
  const sky = createSky(scene, { radius: 2200, stars: mobile ? 7000 : 11000, comets: 4, cometSize: 0.38, cometSpeed: 0.35, gap: [2.5, 8] }); // кометы маленькие и далёкие
  const orbitMat = starMaterial(true);
  const heartMat = starMaterial(false);
  const dMat = fogMaterial();
  const px = Math.min(devicePixelRatio, 2);
  orbitMat.uniforms.uPx.value = heartMat.uniforms.uPx.value = 1.45 * px;

  const gauss = () => (r() + r() + r() + r() - 2) / 2;
  const toPolar = (o, x, y, z) => o.p.set(Math.hypot(x, z), Math.atan2(z, x), y);
  const k = mobile ? 0.5 : 1;
  const barXZ = (along, side) => [along * Math.cos(BAR.angle) - side * Math.sin(BAR.angle), along * Math.sin(BAR.angle) + side * Math.cos(BAR.angle)];

  // ── Диск, рукава и перемычка ──
  const N = mobile ? 160000 : 340000;
  scene.add(buildPoints(N, (i, o) => {
    const roll = r();
    let rad, a, y;
    if (roll < 0.07) { // вытянутый вдоль перемычки балдж
      const [x, z] = barXZ(gauss() * 24, gauss() * 6);
      rad = Math.hypot(x, z); a = Math.atan2(z, x);
      y = gauss() * (5 - Math.min(4, rad * 0.2));
      gradAt(rad / R * 0.4, o.c).multiplyScalar(0.4 + r() * 0.35);
      o.s = 0.6 + r() * 0.9;
    } else if (roll < 0.38) { // однородный светящийся диск между рукавами
      rad = Math.min(R * 1.15, -Math.log(1 - r() * 0.985) * R * 0.36) + 3;
      a = r() * Math.PI * 2;
      y = gauss() * (2.4 - rad / R);
      gradAt(Math.min(1, rad / R), o.c).multiplyScalar(0.26 + r() * 0.3);
      o.s = 0.55 + r() * 0.9;
    } else { // рукава
      const arm = pickArm(r), A = ARMS[arm];
      rad = A.rmin + Math.pow(r(), 1.05) * (A.rmax * R - A.rmin);
      const spread = 2.2 + rad * (arm < 2 ? 0.13 : 0.09);
      const off = gauss() * spread * 1.15; // пушистая полоса, плотнее к оси рукава
      a = armAngle(arm, rad) + off / Math.max(rad, 6);
      rad += gauss() * spread * 0.8;
      y = (r() - 0.5) * 2 * Math.pow(r(), 3) * (3.2 - rad / R * 1.8);
      gradAt(Math.min(1, rad / R), o.c).multiplyScalar((0.45 + r() * 0.45) * A.b);
      o.s = 0.55 + Math.pow(r(), 2) * 1.4;
    }
    const sp = r();
    if (sp < 0.03) { o.c.copy(STAR_TINTS[Math.floor(r() * STAR_TINTS.length)]).multiplyScalar(0.8 + r() * 0.4); o.s = 2.6 + r() * 3.4; o.t = r() < 0.3 ? 2 : 1; }
    else if (sp < 0.12) { o.c.lerp(STAR_TINTS[Math.floor(r() * STAR_TINTS.length)], 0.6); o.s *= 1.25; }
    o.p.set(rad, a, y);
  }, orbitMat));

  // Туманность
  scene.add(buildFog(mobile ? 1300 : 2600, (i, o) => {
    if (i % 2) { // мягкая однородная дымка по всему диску
      const rad = Math.min(R * 1.1, -Math.log(1 - r() * 0.98) * R * 0.4) + 4;
      o.p.set(rad, r() * Math.PI * 2, (r() - 0.5) * 3);
      gradAt(Math.min(1, rad / R + 0.05), o.c).multiplyScalar(0.02 + r() * 0.016);
      o.s = 24 + r() * 34;
      return;
    }
    const arm = pickArm(r), A = ARMS[arm];
    const rad = A.rmin + Math.pow(r(), 0.9) * (A.rmax * R - A.rmin);
    const a = armAngle(arm, rad) + (r() - 0.5) * 0.35;
    o.p.set(rad, a, (r() - 0.5) * 3);
    gradAt(Math.min(1, rad / R + 0.1), o.c).multiplyScalar(0.018 + r() * 0.014);
    o.s = 18 + r() * 30;
  }, dMat));

  // ── Разнообразие: узоры и объекты внутри и вокруг галактики ──
  // Яркая перемычка (бар), от концов которой выходят большие рукава
  scene.add(buildPoints(Math.floor(14000 * k), (i, o) => {
    const t = (r() * 2 - 1), along = t * BAR.half * (0.6 + 0.4 * r());
    const [x, z] = barXZ(along, gauss() * (4.2 - Math.abs(t) * 2.2));
    toPolar(o, x, gauss() * (1.6 - Math.abs(t) * 0.8), z);
    o.c.set(r() < 0.55 ? '#ffe6cf' : '#ffc8b0').multiplyScalar(0.6 + r() * 0.5);
    o.s = 0.6 + r() * 1.1;
  }, orbitMat));

  // Звёздные скопления — яркие узлы вдоль рукавов
  const KN = 46;
  const knots = Array.from({ length: KN }, (_, i) => {
    const arm = i % 2, rad = 20 + r() * (ARMS[arm].rmax * R - 22), a = armAngle(arm, rad) + gauss() * 0.06;
    return { x: Math.cos(a) * rad, z: Math.sin(a) * rad, size: 1.2 + r() * 2.6, hue: r(), rad };
  });
  scene.add(buildPoints(Math.floor(KN * 320 * k), (i, o) => {
    const kn = knots[i % KN], d = Math.pow(r(), 1.8) * kn.size * 1.8, a = r() * Math.PI * 2, b = Math.acos(2 * r() - 1);
    toPolar(o, kn.x + Math.sin(b) * Math.cos(a) * d, Math.cos(b) * d * 0.5, kn.z + Math.sin(b) * Math.sin(a) * d);
    gradAt(Math.max(0, kn.rad / R - 0.12), o.c).lerp(WHITE, 0.25 + kn.hue * 0.2).multiplyScalar(0.55 + r() * 0.5);
    o.s = 0.6 + r() * 1.2;
    if (r() < 0.03) { o.s = 2.5 + r() * 2.5; o.t = 1; o.c.setRGB(1, 1, 1); }
  }, orbitMat));

  // Шаровые скопления над и под диском
  const GL = 16;
  const globs = Array.from({ length: GL }, () => {
    const rad = 20 + r() * 110, a = r() * Math.PI * 2;
    return { x: Math.cos(a) * rad, y: (r() < 0.5 ? -1 : 1) * (12 + r() * 30), z: Math.sin(a) * rad, size: 1.5 + r() * 2 };
  });
  scene.add(buildPoints(Math.floor(GL * 450 * k), (i, o) => {
    const g = globs[i % GL], d = Math.pow(r(), 2.6) * g.size * 2.2, a = r() * Math.PI * 2, b = Math.acos(2 * r() - 1);
    toPolar(o, g.x + Math.sin(b) * Math.cos(a) * d, g.y + Math.cos(b) * d, g.z + Math.sin(b) * Math.sin(a) * d);
    o.c.set(r() < 0.7 ? '#ffe6b8' : '#ffffff').multiplyScalar(0.45 + r() * 0.45);
    o.s = 0.6 + r() * 1;
  }, orbitMat));

  // Далёкое эллиптическое скопление
  const sats = [];
  [
    { pos: [60, 120, -420], size: 18, arms: 0, tilt: [0.3, 0.2], cols: ['#fff2d4', '#ffd6a0', '#ff9f80'] },
  ].forEach((g) => {
    const cols = g.cols.map((c) => new THREE.Color(c));
    const pts = buildPoints(Math.floor(9000 * k), (i, o) => {
      if (g.arms === 0) { // эллиптическая
        const d = Math.pow(r(), 2) * g.size;
        o.p.set(gauss() * d, gauss() * d * 0.6, gauss() * d * 0.8);
      } else {
        const rad = Math.pow(r(), 1.2) * g.size, a = (i % g.arms) * Math.PI * 2 / g.arms + rad * 0.25 + gauss() * 0.3;
        o.p.set(Math.cos(a) * rad, gauss() * 0.6, Math.sin(a) * rad);
      }
      const t = Math.min(1, o.p.length() / g.size);
      o.c.copy(cols[0]).lerp(t < 0.5 ? cols[1] : cols[2], t < 0.5 ? t * 2 : (t - 0.5) * 2).multiplyScalar(0.35 + r() * 0.4);
      o.s = 0.6 + r() * 1;
    }, heartMat);
    pts.position.set(...g.pos);
    pts.rotation.set(g.tilt[0], g.tilt[1], 0);
    scene.add(pts);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTexture([[0, 'rgba(255,235,225,.7)'], [0.25, 'rgba(255,170,210,.2)'], [1, 'rgba(120,60,160,0)']]),
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    }));
    glow.scale.set(g.size * 1.2, g.size * 1.2, 1);
    pts.add(glow);
    sats.push(pts);
  });

  // Хаотичный рой звёзд в самой сердцевине: объёмный, разноцветный, с искрами
  const coreTints = ['#ffffff', '#fff1e2', '#ffe0c8', '#ffc8b4', '#ffd8d0', '#ffc8d0'].map((c) => new THREE.Color(c));
  scene.add(buildPoints(mobile ? 7000 : 14000, (i, o) => {
    const d = Math.pow(r(), 1.7) * 15, a = r() * Math.PI * 2, b = Math.acos(2 * r() - 1);
    o.p.set(Math.max(0.3, Math.sin(b) * d), a, Math.cos(b) * d * 0.55);
    o.c.copy(coreTints[Math.floor(r() * coreTints.length)]).multiplyScalar(0.4 + r() * 0.5);
    o.s = 0.6 + Math.pow(r(), 3) * 2;
    if (r() < 0.04) { o.s = 2.4 + r() * 3; o.t = r() < 0.4 ? 2 : 1; o.c.multiplyScalar(1.5); }
  }, orbitMat));

  // Звёздочки-искры по всему диску: разных цветов, размеров и форм
  scene.add(buildPoints(mobile ? 1800 : 3200, (i, o) => {
    const rad = 6 + Math.pow(r(), 0.9) * R * 1.05;
    const a = r() < 0.7 ? armAngle(i % GALAXY.arms, rad) + gauss() * 0.25 : r() * Math.PI * 2;
    o.p.set(rad, a, gauss() * 2.2);
    o.c.copy(STAR_TINTS[Math.floor(r() * STAR_TINTS.length)]).multiplyScalar(0.7 + r() * 0.6);
    o.s = 2 + Math.pow(r(), 2) * 5;
    o.t = r() < 0.35 ? 2 : 1;
  }, orbitMat));

  // Ядро: плотное кольцо света
  scene.add(buildPoints(mobile ? 5000 : 10000, (i, o) => {
    const rad = 3 + Math.pow(r(), 1.8) * 7;
    o.p.set(rad, r() * Math.PI * 2, (r() - 0.5) * 0.4);
    o.c.set(r() < 0.5 ? '#ffe9d8' : '#ff9a8c').multiplyScalar(0.6 + r() * 0.45);
    o.s = 0.6 + r() * 1;
  }, orbitMat));
  const coreGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture([[0, 'rgba(255,236,226,.75)'], [0.15, 'rgba(255,140,130,.35)'], [0.45, 'rgba(220,40,70,.1)'], [1, 'rgba(140,10,40,0)']]),
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  }));
  coreGlow.scale.set(40, 40, 1);
  scene.add(coreGlow);

  // ── Красное свечение вокруг галактики: плоский ореол по диску и мягкая дымка ──
  const haloTex = glowTexture([[0, 'rgba(255,90,90,.55)'], [0.25, 'rgba(235,30,70,.28)'], [0.6, 'rgba(160,10,50,.09)'], [1, 'rgba(90,0,40,0)']], 256);
  const discHalo = new THREE.Mesh(
    new THREE.PlaneGeometry(R * 2.9, R * 2.9),
    new THREE.MeshBasicMaterial({ map: haloTex, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false, opacity: 0.55 }),
  );
  discHalo.rotation.x = -Math.PI / 2;
  scene.add(discHalo);
  let vis = 1, dim = 1;
  const hazeFar = (camera) => { // дымку видно издалека, а изнутри диска она не заливает экран
    const d = camera.position.length();
    // галактика проступает из звёзд постепенно, только когда мы уже близко
    vis = Math.pow(Math.min(1, Math.max(0, (3300 - d) / 2000)), 1.6);
    orbitMat.uniforms.uVis.value = heartMat.uniforms.uVis.value = dMat.uniforms.uVis.value = vis;
    const nearK = Math.min(1, Math.max(0, (2600 - d) / 1200)); // ореолы видны на любом обычном расстоянии
    discHalo.material.opacity = 0.42 * nearK * dim * Math.max(0.4, Math.min(1, Math.abs(camera.position.y) / 40));
    coreGlow.material.opacity = 0.85 * nearK * vis * dim;
    for (const m of wordMeshes) m.material.opacity = 0.85 * vis;
  };

  // ── Большое объёмное сердце над ядром ──
  const heart = new THREE.Group();
  heart.position.y = HEART_Y;
  scene.add(heart);
  const HS = 17;
  const inHeart = (x, y, z) => { const a = x * x + 2.25 * z * z + y * y - 1; return a * a * a - x * x * y * y * y - 0.1125 * z * z * y * y * y; };
  const deep = new THREE.Color('#a0102e'), hot = new THREE.Color('#ff3a4e'), soft = new THREE.Color('#ffc0b8');
  heart.add(buildPoints(mobile ? 14000 : 26000, (i, o) => {
    const shell = r() < 0.78;
    // луч из центра сердца до его поверхности (бисекция) — точки ровно лежат на контуре
    const dir = new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize();
    let lo = 0, hi = 2;
    for (let k = 0; k < 22; k++) {
      const m = (lo + hi) / 2;
      if (inHeart(dir.x * m, 0.15 + dir.y * m, dir.z * m) <= 0) lo = m; else hi = m;
    }
    const sc = shell ? lo * (1 - Math.pow(r(), 3) * 0.06) : lo * Math.cbrt(r()) * 0.92;
    const x = dir.x * sc, y = 0.15 + dir.y * sc, z = dir.z * sc;
    o.p.set(x * HS, y * HS, z * HS);
    const h = (y + 1.1) / 2.4;
    if (shell) o.c.copy(hot).lerp(soft, Math.pow(h, 1.5)).multiplyScalar(0.75 + r() * 0.4);
    else o.c.copy(deep).lerp(hot, r() * 0.5).multiplyScalar(0.28 + r() * 0.2);
    o.s = shell ? 1.0 + r() * 1.3 : 0.6 + r() * 0.7;
    if (r() < 0.03) { o.c.setRGB(1, 0.9, 0.95); o.s = 2.5 + r() * 2.5; o.t = 1; }
  }, heartMat));
  const heartGlow = new THREE.Sprite(coreGlow.material.clone());
  heartGlow.material.opacity = 0.28;
  heartGlow.scale.set(60, 60, 1);
  heart.add(heartGlow);

  // Струйка света от сердца к ядру
  const streamN = 1400, stPos = new Float32Array(streamN * 3), stPh = new Float32Array(streamN);
  for (let i = 0; i < streamN; i++) stPh[i] = r();
  const stream = buildPoints(streamN, (i, o) => { o.c.set('#ffaaa0').multiplyScalar(0.4 + r() * 0.4); o.s = 0.6 + r() * 1; }, heartMat);
  stream.geometry.setAttribute('position', new THREE.BufferAttribute(stPos, 3));
  scene.add(stream);

  // ── Маленькие пожелания на диске ──
  const wordMeshes = [];
  const texCache = new Map();
  const wordCount = mobile ? 120 : 200;
  for (let i = 0; i < wordCount; i++) {
    const text = words[i % words.length];
    if (!texCache.has(text)) texCache.set(text, wordTexture(text));
    const { tex, aspect } = texCache.get(text);
    const rad = 14 + r() * (R - 16);
    const h = 0.9 + r() * 0.62;
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(h * aspect, h),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false, opacity: 0.85 }),
    );
    m.userData = { rad, a0: armAngle(i % GALAXY.arms, rad) + (r() - 0.5) * 0.25, y: 0.3 + r() * 0.6 };
    scene.add(m);
    wordMeshes.push(m);
  }

  // ── Сердечки: 10 разных светящихся вариантов из линий и точек ──
  const heartField = createHeartField({ scene, mobile, radius: R, rand: r, omega });
  scene.add(new THREE.AmbientLight('#ffd0d0', 0.7));
  const centerLight = new THREE.PointLight('#ff9e9e', 3000, 0, 2);
  centerLight.position.y = 8;
  scene.add(centerLight);

  const dummy = new THREE.Object3D();

  function update(dt, t, camera) {
    sky.update(dt, t, camera);
    hazeFar(camera);
    orbitMat.uniforms.uTime.value = heartMat.uniforms.uTime.value = dMat.uniforms.uTime.value = t;

    const beat = 1 + 0.06 * Math.pow(Math.max(0, Math.sin(t * 2.4)), 14) + 0.035 * Math.pow(Math.max(0, Math.sin(t * 2.4 - 0.55)), 14);
    heart.scale.setScalar(beat);
    heart.rotation.order = 'YXZ';
    heart.rotation.y = Math.atan2(camera.position.x, camera.position.z) + Math.sin(t * 0.35) * 0.32;
    const hd = Math.hypot(camera.position.x, camera.position.z);
    heart.rotation.x = -Math.atan2(camera.position.y - HEART_Y, hd) * 0.75;
    sats.forEach((g, i) => { g.rotateY(dt * (0.02 + i * 0.01)); });
    heartGlow.material.opacity = (0.22 + (beat - 1) * 2) * vis;

    const top = HEART_Y - HS * 1.0;
    for (let i = 0; i < streamN; i++) {
      const k = (stPh[i] + t * 0.05) % 1;
      const a = stPh[i] * 60 + t * 0.8;
      const rr = 0.3 + Math.pow(1 - k, 2) * 1.6 + Math.pow(k, 4) * 6;
      stPos[i * 3] = Math.cos(a) * rr;
      stPos[i * 3 + 1] = top - k * top;
      stPos[i * 3 + 2] = Math.sin(a) * rr;
    }
    stream.geometry.attributes.position.needsUpdate = true;

    for (const m of wordMeshes) {
      const u = m.userData, a = u.a0 + t * omega(u.rad);
      m.position.set(Math.cos(a) * u.rad, u.y, Math.sin(a) * u.rad);
      m.rotation.set(-Math.PI / 2, Math.PI / 2 - a, 0, 'YXZ');
    }

    heartField.update(t, camera, vis);
  }

  function resize() {}

  // рядом с фото галактика мягко приглушается, чтобы фото было хорошо видно
  function setFocus(k) {
    dim = 1 - 0.5 * k;
    orbitMat.uniforms.uDim.value = heartMat.uniforms.uDim.value = dim;
    dMat.uniforms.uDim.value = 1 - 0.35 * k;
  }

  return { update, resize, setFocus, heartY: HEART_Y };
}

function wordTexture(text) {
  const fs = 80;
  const c = document.createElement('canvas');
  const g = c.getContext('2d');
  const font = `italic 600 ${fs}px "Cormorant Garamond", Georgia, serif`;
  g.font = font;
  const w = Math.ceil(g.measureText(text).width + fs * 1.4);
  const h = Math.ceil(fs * 1.9);
  c.width = w; c.height = h;
  g.font = font;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  // только мягкий ореол того же цвета, что и буквы, — без обводки
  g.fillStyle = '#ffe9ec';
  [[34, 'rgba(255,70,90,.55)'], [16, 'rgba(255,120,130,.7)'], [5, 'rgba(255,215,220,.9)']].forEach(([blur, col]) => {
    g.shadowColor = col;
    g.shadowBlur = blur;
    g.fillText(text, w / 2, h / 2);
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return { tex, aspect: w / h };
}
