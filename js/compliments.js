// Галактика из комплиментов: каллиграфические надписи лежат на диске, плывут вместе с рукавами,
// разного размера — в основном мелкие, реже средние, совсем редко крупные.
// Все фразы собраны в несколько общих текстур (атласов) с одним каналом яркости —
// так сотни надписей рисуются за 2–3 вызова и почти не занимают видеопамять.
import * as THREE from 'three';

const ATLAS = 2048;
const FONT_PX = 46;
const ROW = 96;                  // высота строки в атласе (с местом под свечение)
const PAD = 34;
const FONT = `400 ${FONT_PX}px "Great Vibes", "Marck Script", "Caveat", cursive`;

function buildAtlases(phrases) {
  const atlases = [], entries = [];
  let c, g, x = 0, y = 0;
  const fresh = () => {
    c = document.createElement('canvas');
    c.width = c.height = ATLAS;
    g = c.getContext('2d');
    g.font = FONT;
    g.textBaseline = 'middle';
    g.fillStyle = '#fff';
    atlases.push(c);
    x = 0; y = 0;
  };
  fresh();
  for (const text of phrases) {
    const w = Math.ceil(g.measureText(text).width) + PAD * 2;
    if (x + w > ATLAS) { x = 0; y += ROW; }
    if (y + ROW > ATLAS) fresh();
    // мягкий ореол + чёткие буквы поверх
    g.save();
    g.shadowColor = 'rgba(255,255,255,0.75)';
    g.shadowBlur = 14;
    g.globalAlpha = 0.55;
    g.fillText(text, x + PAD, y + ROW / 2);
    g.restore();
    g.fillText(text, x + PAD, y + ROW / 2);
    entries.push({ atlas: atlases.length - 1, x, y, w, h: ROW });
    x += w;
  }
  // в видеопамять уходит только один канал (яркость) — в 4 раза легче обычной текстуры
  const textures = atlases.map((cv) => {
    const src = cv.getContext('2d').getImageData(0, 0, ATLAS, ATLAS).data;
    const data = new Uint8Array(ATLAS * ATLAS);
    for (let i = 0; i < data.length; i++) data[i] = src[i * 4 + 3];
    const t = new THREE.DataTexture(data, ATLAS, ATLAS, THREE.RedFormat, THREE.UnsignedByteType);
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.magFilter = THREE.LinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = 4;
    t.needsUpdate = true;
    return t;
  });
  return { textures, entries };
}

function material(map, OMEGA_GLSL) {
  return new THREE.ShaderMaterial({
    uniforms: { uMap: { value: map }, uTime: { value: 0 }, uVis: { value: 1 }, uDim: { value: 1 } },
    vertexShader: /* glsl */ `
      ${OMEGA_GLSL}
      attribute vec3 iOrbit;   // радиус, начальный угол, высота
      attribute vec2 iSize;    // ширина, высота надписи
      attribute vec4 iUv;      // u0, v0 (верх), u1, v1 (низ)
      attribute vec3 iColor;
      attribute float iTilt;   // наклон к зрителю
      uniform float uTime, uVis, uDim;
      varying vec2 vUv; varying vec3 vColor;
      void main() {
        float a = iOrbit.y + uTime * omega(iOrbit.x);
        vec3 radial = vec3(cos(a), 0.0, sin(a));
        vec3 base = vec3(sin(a), 0.0, -cos(a));          // строка идёт вдоль орбиты
        vec3 up = normalize(-radial * cos(iTilt) + vec3(0.0, 1.0, 0.0) * sin(iTilt));
        vec3 center = radial * iOrbit.x + vec3(0.0, iOrbit.z, 0.0);
        vec3 p = center + base * position.x * iSize.x + up * position.y * iSize.y;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        vUv = vec2(mix(iUv.x, iUv.z, position.x + 0.5), mix(iUv.w, iUv.y, position.y + 0.5));
        // совсем близкие надписи тают, чтобы не заслонять фото
        float fade = smoothstep(0.6, 3.5, -mv.z);
        vColor = iColor * uVis * uDim * fade;
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      varying vec2 vUv; varying vec3 vColor;
      void main() {
        // срезаем слабый «туман» мелких мип-уровней — без серых прямоугольников под надписью
        float a = smoothstep(0.1, 0.75, texture2D(uMap, vUv).r);
        if (a < 0.01) discard;
        gl_FragColor = vec4(vColor * a, 1.0);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide,
  });
}

const TINTS = ['#ffe4e8', '#ffc2cc', '#ff9aaa', '#ffd9c8', '#ffffff', '#ffb0bd', '#ff8095'].map((c) => new THREE.Color(c));

export function createCompliments({ scene, phrases, mobile, radius, rand, armAngle, arms, omega, OMEGA_GLSL }) {
  const { textures, entries } = buildAtlases(phrases);
  const count = Math.max(phrases.length, mobile ? 1000 : 1700);
  const buckets = textures.map(() => []);
  for (let i = 0; i < count; i++) {
    const pi = i < phrases.length ? i : Math.floor(rand() * phrases.length); // каждая фраза — хотя бы один раз
    const e = entries[pi];
    // в основном мелкие, реже средние, совсем редко крупные
    const h = 0.42 + Math.pow(rand(), 3.6) * 2.4;
    const big = h > 1.6;
    const rad = big ? 30 + rand() * (radius - 20) : 12 + Math.pow(rand(), 0.85) * (radius + 4);
    // большая часть — вдоль рукавов, остальные рассыпаны по диску
    const a = rand() < 0.65 ? armAngle(i % arms, rad) + (rand() - 0.5) * 0.3 : rand() * Math.PI * 2;
    const y = big ? 1.5 + rand() * 3 : 0.2 + rand() * 1.4;
    const col = TINTS[Math.floor(rand() * TINTS.length)].clone().multiplyScalar(big ? 0.55 + rand() * 0.25 : 0.6 + rand() * 0.45);
    buckets[e.atlas].push({
      orbit: [rad, a, y], size: [h * (e.w / e.h), h],
      uv: [e.x / ATLAS, e.y / ATLAS, (e.x + e.w) / ATLAS, (e.y + e.h) / ATLAS],
      color: [col.r, col.g, col.b], tilt: 0.35 + rand() * 0.6,
    });
  }
  const group = new THREE.Group();
  const mats = [];
  const plane = new THREE.PlaneGeometry(1, 1);
  buckets.forEach((list, ai) => {
    if (!list.length) return;
    const g = new THREE.InstancedBufferGeometry();
    g.index = plane.index;
    g.setAttribute('position', plane.getAttribute('position'));
    const attr = (key, size) => new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap((d) => d[key])), size);
    g.setAttribute('iOrbit', attr('orbit', 3));
    g.setAttribute('iSize', attr('size', 2));
    g.setAttribute('iUv', attr('uv', 4));
    g.setAttribute('iColor', attr('color', 3));
    g.setAttribute('iTilt', new THREE.InstancedBufferAttribute(new Float32Array(list.map((d) => d.tilt)), 1));
    g.instanceCount = list.length;
    const m = material(textures[ai], OMEGA_GLSL);
    mats.push(m);
    const mesh = new THREE.Mesh(g, m);
    mesh.frustumCulled = false;
    group.add(mesh);
  });
  scene.add(group);

  function update(t, vis, dim) {
    group.visible = vis > 0.02;
    for (const m of mats) { m.uniforms.uTime.value = t; m.uniforms.uVis.value = vis; m.uniforms.uDim.value = dim; }
  }
  return { update };
}
