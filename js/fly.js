// Свободный полёт по галактике.
// Мышь: тянуть — осмотреться, колесо — лететь туда, куда указывает курсор, правая кнопка — сдвиг.
// Клавиши: W A S D / стрелки — полёт, Q E — вниз/вверх, Shift — быстрее.
// Телефон: один палец — осмотреться, щипок — вперёд/назад, два пальца — сдвиг.
import * as THREE from 'three';

export function createFly(camera, dom, { speedAt } = {}) {
  let enabled = false, yaw = 0, pitch = 0;
  const vel = new THREE.Vector3();
  const keys = new Set();
  const pointers = new Map();
  let pinch = null, rightDrag = false;
  const euler = new THREE.Euler(0, 0, 0, 'YXZ');
  const fwd = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const ray = new THREE.Raycaster();

  function sync() {
    euler.setFromQuaternion(camera.quaternion, 'YXZ');
    yaw = euler.y; pitch = euler.x;
    vel.set(0, 0, 0);
  }
  const speed = () => (speedAt ? speedAt(camera.position) : 20);

  function look(dx, dy, k) {
    yaw -= dx * k;
    pitch = THREE.MathUtils.clamp(pitch - dy * k, -1.55, 1.55);
  }
  function strafe(dx, dy) {
    const s = speed() * 0.004;
    right.set(1, 0, 0).applyQuaternion(camera.quaternion);
    const u = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
    camera.position.addScaledVector(right, -dx * s).addScaledVector(u, dy * s);
  }

  dom.addEventListener('contextmenu', (e) => e.preventDefault());
  dom.addEventListener('pointerdown', (e) => {
    if (!enabled) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    rightDrag = e.button === 2;
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 };
    }
    dom.setPointerCapture?.(e.pointerId);
  });
  dom.addEventListener('pointermove', (e) => {
    if (!enabled || !pointers.has(e.pointerId)) return;
    const p = pointers.get(e.pointerId);
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    if (pointers.size === 1) {
      if (rightDrag) strafe(dx, dy);
      else look(dx, dy, e.pointerType === 'touch' ? 0.0045 : 0.0032);
    } else if (pointers.size === 2 && pinch) {
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y), cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
      fwd.set(0, 0, -1).applyQuaternion(camera.quaternion);
      camera.position.addScaledVector(fwd, (d - pinch.d) * speed() * 0.012);
      strafe(cx - pinch.cx, cy - pinch.cy);
      pinch = { d, cx, cy };
    }
  });
  const end = (e) => { pointers.delete(e.pointerId); if (pointers.size < 2) pinch = null; };
  dom.addEventListener('pointerup', end);
  dom.addEventListener('pointercancel', end);

  dom.addEventListener('wheel', (e) => {
    if (!enabled) return;
    e.preventDefault();
    // летим в сторону курсора
    ray.setFromCamera(new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1), camera);
    const amount = THREE.MathUtils.clamp(-e.deltaY, -120, 120) * speed() * 0.0075;
    vel.addScaledVector(ray.ray.direction, amount);
  }, { passive: false });

  addEventListener('keydown', (e) => { if (enabled && !e.metaKey && !e.ctrlKey) keys.add(e.code); });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());

  function update(dt) {
    if (!enabled) return;
    euler.set(pitch, yaw, 0, 'YXZ');
    camera.quaternion.slerp(new THREE.Quaternion().setFromEuler(euler), Math.min(1, dt * 14));
    fwd.set(0, 0, -1).applyQuaternion(camera.quaternion);
    right.set(1, 0, 0).applyQuaternion(camera.quaternion);
    const acc = new THREE.Vector3();
    if (keys.has('KeyW') || keys.has('ArrowUp')) acc.add(fwd);
    if (keys.has('KeyS') || keys.has('ArrowDown')) acc.sub(fwd);
    if (keys.has('KeyD') || keys.has('ArrowRight')) acc.add(right);
    if (keys.has('KeyA') || keys.has('ArrowLeft')) acc.sub(right);
    if (keys.has('KeyE') || keys.has('Space')) acc.add(up);
    if (keys.has('KeyQ')) acc.sub(up);
    if (acc.lengthSq() > 0) vel.addScaledVector(acc.normalize(), speed() * (keys.has('ShiftLeft') || keys.has('ShiftRight') ? 9 : 3.5) * dt);
    camera.position.addScaledVector(vel, dt);
    vel.multiplyScalar(Math.exp(-dt * 3.2));
    const lim = 1400;
    if (camera.position.length() > lim) camera.position.setLength(lim);
  }

  return {
    update, sync,
    set enabled(v) { enabled = v; if (v) sync(); else { pointers.clear(); keys.clear(); vel.set(0, 0, 0); } },
    get enabled() { return enabled; },
  };
}
