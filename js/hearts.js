// Сердечки в галактике: 10 разных светящихся вариантов из линий и точек.
// Каждый вариант — своя текстура и один InstancedMesh (10 вызовов отрисовки на все сердечки).
// Сердечки всегда повёрнуты к камере, плывут по орбитам вместе с рукавами и слегка покачиваются.
import * as THREE from 'three';
import { heartXY } from './util.js';

const SIZE = 128;

// точки контура сердца в координатах холста
function contour(g, scale = 0.36, cx = SIZE / 2, cy = SIZE * 0.47, steps = 200) {
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const [x, y] = heartXY((i / steps) * Math.PI * 2);
    pts.push([cx + x * SIZE * scale, cy - y * SIZE * scale]);
  }
  return pts;
}
function pathOf(g, pts) {
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
}
// мягкое свечение + яркая линия поверх
function glowStroke(g, draw, width, blur = 10) {
  g.save();
  g.shadowColor = 'rgba(255,255,255,0.9)';
  g.shadowBlur = blur;
  g.strokeStyle = '#fff';
  g.lineWidth = width;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  draw();
  g.stroke();
  g.restore();
}
function dots(g, pts, every, r, blur = 6) {
  g.save();
  g.fillStyle = '#fff';
  g.shadowColor = '#fff';
  g.shadowBlur = blur;
  for (let i = 0; i < pts.length - 1; i += every) {
    g.beginPath();
    g.arc(pts[i][0], pts[i][1], r, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}
function sparkle(g, x, y, s) {
  g.save();
  g.fillStyle = '#fff';
  g.shadowColor = '#fff';
  g.shadowBlur = 8;
  g.beginPath();
  g.moveTo(x, y - s); g.quadraticCurveTo(x, y, x + s, y); g.quadraticCurveTo(x, y, x, y + s);
  g.quadraticCurveTo(x, y, x - s, y); g.quadraticCurveTo(x, y, x, y - s);
  g.fill();
  g.restore();
}

// 10 вариантов
const VARIANTS = [
  // 1. тонкий светящийся контур
  (g) => { const p = contour(g); glowStroke(g, () => pathOf(g, p), 3, 12); },
  // 2. двойной контур
  (g) => { glowStroke(g, () => pathOf(g, contour(g, 0.38)), 2.5, 8); glowStroke(g, () => pathOf(g, contour(g, 0.27)), 1.6, 6); },
  // 3. контур из точек
  (g) => dots(g, contour(g, 0.37, undefined, undefined, 240), 8, 3.2),
  // 4. пунктир
  (g) => { g.setLineDash([9, 7]); glowStroke(g, () => pathOf(g, contour(g)), 3, 8); g.setLineDash([]); },
  // 5. мягкое заполненное сердце с ярким краем
  (g) => {
    const p = contour(g);
    pathOf(g, p);
    const grd = g.createRadialGradient(SIZE / 2, SIZE * 0.45, 2, SIZE / 2, SIZE * 0.5, SIZE * 0.42);
    grd.addColorStop(0, 'rgba(255,255,255,.95)'); grd.addColorStop(0.6, 'rgba(255,255,255,.35)'); grd.addColorStop(1, 'rgba(255,255,255,.1)');
    g.fillStyle = grd; g.fill();
    glowStroke(g, () => pathOf(g, p), 2, 10);
  },
  // 6. сердце, «насыпанное» из звёздной пыли
  (g) => {
    const p = contour(g, 0.37);
    pathOf(g, p);
    g.save(); g.clip();
    g.fillStyle = '#fff';
    for (let i = 0; i < 260; i++) {
      const x = Math.random() * SIZE, y = Math.random() * SIZE, r = Math.random() < 0.1 ? 2.2 : 1 + Math.random() * 0.8;
      g.globalAlpha = 0.35 + Math.random() * 0.65;
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    }
    g.restore();
    dots(g, p, 6, 1.6, 4);
  },
  // 7. контур с искрой-бликом
  (g) => { glowStroke(g, () => pathOf(g, contour(g, 0.34)), 3, 10); sparkle(g, SIZE * 0.68, SIZE * 0.28, 13); sparkle(g, SIZE * 0.3, SIZE * 0.66, 6); },
  // 8. «каркас»: контур и тонкая штриховка внутри
  (g) => {
    const p = contour(g, 0.37);
    g.save(); pathOf(g, p); g.clip();
    g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1.2;
    for (let k = -SIZE; k < SIZE * 2; k += 10) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + SIZE, SIZE); g.stroke(); }
    g.restore();
    glowStroke(g, () => pathOf(g, p), 2.5, 8);
  },
  // 9. три вложенных контура, тающих к центру
  (g) => {
    [[0.39, 3, 1], [0.3, 2, 0.7], [0.21, 1.5, 0.45]].forEach(([s, w, a]) => { g.globalAlpha = a; glowStroke(g, () => pathOf(g, contour(g, s)), w, 8); });
    g.globalAlpha = 1;
  },
  // 10. сердце, пронзённое стрелой
  (g) => {
    glowStroke(g, () => pathOf(g, contour(g, 0.32)), 3, 10);
    glowStroke(g, () => { g.beginPath(); g.moveTo(SIZE * 0.12, SIZE * 0.8); g.lineTo(SIZE * 0.86, SIZE * 0.2); }, 2.2, 6);
    glowStroke(g, () => { g.beginPath(); g.moveTo(SIZE * 0.86, SIZE * 0.2); g.lineTo(SIZE * 0.74, SIZE * 0.22); g.moveTo(SIZE * 0.86, SIZE * 0.2); g.lineTo(SIZE * 0.84, SIZE * 0.32); }, 2.2, 6);
    glowStroke(g, () => { g.beginPath(); g.moveTo(SIZE * 0.12, SIZE * 0.8); g.lineTo(SIZE * 0.17, SIZE * 0.7); g.moveTo(SIZE * 0.12, SIZE * 0.8); g.lineTo(SIZE * 0.22, SIZE * 0.76); }, 1.6, 4);
  },
];

function texture(draw) {
  const c = document.createElement('canvas');
  c.width = c.height = SIZE;
  draw(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

const TINTS = ['#ff4d6d', '#ff7a8f', '#ff2e55', '#ffb3c1', '#ffd6dc', '#ff9a76', '#ffffff', '#ff5e8a'].map((c) => new THREE.Color(c));

export function heartTextures() { return VARIANTS.map((d) => { const c = document.createElement('canvas'); c.width = c.height = SIZE; d(c.getContext('2d')); return c; }); }

export function createHeartField({ scene, mobile, radius, rand, omega }) {
  const group = new THREE.Group();
  scene.add(group);
  const total = mobile ? 420 : 700;
  const perVariant = Math.ceil(total / VARIANTS.length);
  const geo = new THREE.PlaneGeometry(1, 1);
  const layers = VARIANTS.map((draw) => {
    const mat = new THREE.MeshBasicMaterial({
      map: texture(draw), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide,
    });
    const mesh = new THREE.InstancedMesh(geo, mat, perVariant);
    mesh.frustumCulled = false;
    const data = [];
    for (let i = 0; i < perVariant; i++) {
      const rad = 8 + Math.pow(rand(), 0.75) * (radius + 6);
      data.push({
        rad, a0: rand() * Math.PI * 2,
        y: (rand() - 0.5) * 2 * (1.5 + 7 * Math.pow(rand(), 2)) * (1 - rad / (radius * 1.7)),
        k: 0.8 + rand() * 0.5, ph: rand() * 6, spin: (rand() - 0.5) * 0.8,
        s: 0.45 + Math.pow(rand(), 3.2) * 4.35, beat: rand() < 0.35,
      });
      // приглушённые цвета — сердечки разной яркости
      mesh.setColorAt(i, TINTS[Math.floor(rand() * TINTS.length)].clone().multiplyScalar(0.75 + rand() * 0.55));
    }
    group.add(mesh);
    return { mesh, data };
  });

  const m4 = new THREE.Matrix4(), pos = new THREE.Vector3(), quat = new THREE.Quaternion(), roll = new THREE.Quaternion(), scl = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1);

  function update(t, camera, vis = 1) {
    group.visible = vis > 0.02;
    for (const { mesh, data } of layers) {
      mesh.material.opacity = vis;
      for (let i = 0; i < data.length; i++) {
        const d = data[i], a = d.a0 + t * omega(d.rad) * d.k;
        pos.set(Math.cos(a) * d.rad, d.y + Math.sin(t * 0.6 + d.ph) * 0.7, Math.sin(a) * d.rad);
        // всегда лицом к камере, с лёгким покачиванием
        roll.setFromAxisAngle(Z, Math.sin(t * 0.5 + d.ph) * 0.35 + t * d.spin * 0.2);
        quat.copy(camera.quaternion).multiply(roll);
        const pulse = d.beat ? 1 + 0.12 * Math.pow(Math.max(0, Math.sin(t * 2.4 + d.ph)), 10) : 1;
        scl.setScalar(d.s * pulse);
        mesh.setMatrixAt(i, m4.compose(pos, quat, scl));
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
  }
  return { group, update };
}
