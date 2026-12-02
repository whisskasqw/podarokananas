import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createIntro } from './intro.js';
import { runPrank } from './prank.js';
import { createFly } from './fly.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import content from './content.js';
import { createLock } from './lock.js';
import { createGalaxy } from './galaxy.js';
import { createPhotos } from './photos.js';
import { createViewer } from './viewer.js';
import { makeDemoItems, makeRealItems } from './items.js';
import { fontsReady, isMobile, easeInOut, smooth } from './util.js';

const $ = (s) => document.querySelector(s);
const canvas = $('#scene');
const params = new URLSearchParams(location.search);

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.outputColorSpace = THREE.SRGBColorSpace;

await fontsReady();

// ── Галактика (строится сразу, пока на экране замок) ──
const gScene = new THREE.Scene();
gScene.background = new THREE.Color('#010003');
const gCam = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.05, 8000);
const TARGET = new THREE.Vector3(0, 10, 0);
const CAM_END = innerWidth < innerHeight ? new THREE.Vector3(0, 190, 340) : new THREE.Vector3(0, 95, 215);
gCam.position.set(0, 900, 1500);


const galaxy = createGalaxy({ scene: gScene, renderer, mobile: isMobile, words: content.words });
galaxy.resize(renderer.domElement.height);
const items = content.photos.length ? makeRealItems(content.photos) : makeDemoItems(content.demo.count, content.demo.start);
const photos = createPhotos({ scene: gScene, items });
const intro = createIntro({ scene: gScene, camera: gCam, photos, camEnd: CAM_END, target: TARGET, mobile: isMobile });

// Свечение: всё яркое (ядро, рукава, сердце) мягко светится
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(gScene, gCam));
const bloomScale = isMobile ? 0.5 : 0.6;
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.5, 0.9, 0.82);
const bloomSetSize = bloom.setSize.bind(bloom);
bloom.setSize = (w, h) => bloomSetSize(Math.round(w * bloomScale), Math.round(h * bloomScale)); // свечение в пониженном разрешении — дёшево и мягче
composer.addPass(bloom);
composer.addPass(new OutputPass());

// Камера по умолчанию привязана к центру галактики (вращение и зум вокруг него).
// Кнопка «свободный полёт» переключает на полёт куда угодно.
const orbit = new OrbitControls(gCam, canvas);
Object.assign(orbit, {
  enabled: false, enableDamping: true, dampingFactor: 0.07, rotateSpeed: 0.55, zoomSpeed: 1.1,
  minDistance: 4, maxDistance: 900, enablePan: false, maxPolarAngle: Math.PI * 0.94,
});
orbit.target.copy(TARGET);
// скорость свободного полёта зависит от того, что рядом: у фото медленно, в пустоте быстро
const free = createFly(gCam, canvas, {
  speedAt: (p) => THREE.MathUtils.clamp(Math.min(photos.nearest() * 1.1, p.length() * 0.45 + 2), 1.2, 260),
});
let freeMode = false, ctlOn = false;
const controls = {
  get enabled() { return ctlOn; },
  set enabled(v) {
    ctlOn = v;
    free.enabled = v && freeMode;
    orbit.enabled = v && !freeMode;
    if (orbit.enabled) { orbit.target.copy(TARGET); orbit.update(); }
  },
  update(dt) { if (freeMode) free.update(dt); else orbit.update(); },
};
function setFreeMode(on) {
  freeMode = on;
  $('#freeBtn').classList.toggle('on', on);
  $('#freeBtn').setAttribute('aria-pressed', String(on));
  if (!on) { // возвращаемся к центру: плавно разворачиваем камеру на галактику
    flyFrom = gCam.position.clone();
    targetFrom = gCam.position.clone().add(gCam.getWorldDirection(new THREE.Vector3()).multiplyScalar(60));
    controls.enabled = false;
    fly = 0; flyDur = 1.6; flyToEnd = false;
  } else controls.enabled = ctlOn || fly < 0;
}
const viewer = createViewer({
  items,
  getRect: (i) => photos.screenRect(i, gCam),
  setHidden: (i, v) => photos.setHidden(i, v),
  onOpen: () => { document.body.classList.add('viewing'); controls.enabled = false; },
  onClose: () => { document.body.classList.remove('viewing'); if (fly < 0) controls.enabled = true; },
});

// ── Музыка ──
let audio = null;
if (content.music) {
  audio = new Audio(content.music);
  audio.loop = true;
  audio.volume = 0;
  $('#musicBtn').hidden = false;
}
function startMusic() {
  if (!audio) return;
  audio.play().then(() => {
    const t0 = performance.now();
    const fade = () => { audio.volume = Math.min(0.6, ((performance.now() - t0) / 4000) * 0.6); if (audio.volume < 0.6) requestAnimationFrame(fade); };
    fade();
    $('#musicBtn').classList.add('on');
  }).catch(() => {});
}
$('#musicBtn').addEventListener('click', () => {
  if (!audio) return;
  if (audio.paused) { audio.volume = 0.6; audio.play(); $('#musicBtn').classList.add('on'); }
  else { audio.pause(); $('#musicBtn').classList.remove('on'); }
});

// ── Замок → галактика ──
let mode = 'lock', lock = null, fly = -1, introOn = false;
let flyFrom = new THREE.Vector3(), targetFrom = TARGET.clone(), flyDur = 2.4, flyToEnd = true;

// Рывок сквозь сердце: звёзды галактики уже несутся, а замок ещё виден поверх и улетает в точку
function startBlend() {
  if (mode !== 'lock') return;
  mode = 'blend';
  introOn = true;
  intro.start(clock.elapsedTime);
  lock?.overlay();
  $('#skipBtn').hidden = true;
}
function enterGalaxy() {
  if (mode === 'lock') { introOn = true; intro.start(clock.elapsedTime); }
  mode = 'galaxy';
  lock?.dispose();
  $('#skipBtn').hidden = true;
}

if (params.has('open')) {
  setTimeout(enterGalaxy, 0); // после того как цикл и часы созданы
} else {
  const startLock = (arrive) => {
    lock = createLock({
      renderer, canvas, hash: content.lock.hash, arrive,
      onUnlockStart: () => startMusic(),
      onDash: () => startBlend(),
      onUnlock: () => enterGalaxy(),
    });
    mode = 'lock';
    setTimeout(() => { $('#skipBtn').hidden = false; }, arrive ? 3000 : 0);
  };
  $('#skipBtn').addEventListener('click', () => { $('#skipBtn').hidden = true; lock?.skip(); });
  // Сначала розыгрыш — нарочито ужасная открытка; ?noprank — сразу к замку
  if (params.has('noprank')) startLock(false);
  else { mode = 'prank'; runPrank({ onDone: () => startLock(true) }); }
}
// Прогрев: один скрытый кадр галактики, пока виден экран загрузки — шейдеры компилируются,
// текстуры (надписи, сердечки, фото) уходят в видеокарту заранее, и пролёт не подтормаживает
{
  const keep = gCam.position.clone(), keepQ = gCam.quaternion.clone();
  gCam.position.copy(CAM_END); gCam.lookAt(TARGET);
  renderer.compile(gScene, gCam);
  galaxy.update(0, 0, gCam);
  photos.update(0, 0, gCam);
  composer.render(0);
  gCam.position.copy(keep); gCam.quaternion.copy(keepQ);
}
$('#loading').classList.add('gone');

// ── Клики по фото ──
let down = null, hoverQueued = null;
canvas.addEventListener('pointerdown', (e) => { if (mode === 'galaxy') down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
canvas.addEventListener('pointerup', (e) => {
  if (mode !== 'galaxy' || !down || fly >= 0 || introOn) return;
  const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
  if (moved < 7 && performance.now() - down.t < 500) {
    const i = photos.pick(e.clientX, e.clientY, gCam);
    if (i >= 0) viewer.open(i);
  }
  down = null;
});
canvas.addEventListener('pointermove', (e) => { if (mode === 'galaxy' && e.pointerType === 'mouse') hoverQueued = e; });

$('#homeBtn').addEventListener('click', () => {
  flyFrom = gCam.position.clone();
  targetFrom = gCam.position.clone().add(gCam.getWorldDirection(new THREE.Vector3()).multiplyScalar(60));
  controls.enabled = false;
  fly = 0;
  flyDur = 2.6;
  flyToEnd = true;
});
$('#freeBtn').addEventListener('click', () => setFreeMode(!freeMode));

// ── Цикл ──
const clock = new THREE.Clock();
let focus = 0;
function loop() {
  const rawDt = clock.getDelta(), dt = Math.min(rawDt, 0.05), t = clock.elapsedTime;
  if (mode === 'lock' && lock) {
    lock.update(dt, t);
    renderer.render(lock.scene, lock.camera);
  } else if (mode === 'galaxy' || mode === 'blend') {
    if (introOn) {
      if (intro.update(dt, t)) {
        introOn = false;
        controls.enabled = true;
        $('#tools').hidden = false;
      }
    } else if (fly >= 0) {
      fly = Math.min(1, fly + Math.min(rawDt, 0.25) / flyDur);
      const k = easeInOut(fly);
      // «домой» — на общий план; выход из свободного полёта — только разворот к центру
      if (flyToEnd) gCam.position.lerpVectors(flyFrom, CAM_END, k);
      gCam.lookAt(new THREE.Vector3().lerpVectors(targetFrom, TARGET, k));
      if (fly >= 1) { fly = -1; controls.enabled = true; }
    } else controls.update(dt);
    if (hoverQueued && !viewer.isOpen()) {
      const i = photos.pick(hoverQueued.clientX, hoverQueued.clientY, gCam);
      photos.hover(i);
      canvas.style.cursor = i >= 0 ? 'pointer' : 'crosshair';
      hoverQueued = null;
    }
    galaxy.update(dt, t, gCam);
    photos.update(dt, t, gCam);
    // подлетаем к фото — звёзды и свечение плавно тише, фото видно чётко
    focus += (smooth(30, 6, photos.nearest()) - focus) * Math.min(1, dt * 4);
    galaxy.setFocus(focus);
    bloom.strength = 0.5 * (1 - 0.65 * focus);
    composer.render(rawDt);
    if (mode === 'blend' && lock) {
      lock.update(dt, t);
      renderer.autoClear = false;
      renderer.clearDepth();
      renderer.render(lock.scene, lock.camera);
      renderer.autoClear = true;
    }
  }
  requestAnimationFrame(loop);
}
loop();
window.__galaxy = { photos, gCam, controls, viewer, lock, intro, bloom };
window.__lockU = () => lock?.opening; // прогресс открытия замка (для проверки анимации)

addEventListener('resize', () => {
  renderer.setSize(innerWidth, innerHeight);
  gCam.aspect = innerWidth / innerHeight;
  gCam.updateProjectionMatrix();
  galaxy.resize(renderer.domElement.height);
  composer.setSize(innerWidth, innerHeight);
  lock?.resize();
});
