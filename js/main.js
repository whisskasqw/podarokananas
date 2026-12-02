import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import content from './content.js';
import { createLock } from './lock.js';
import { createGalaxy } from './galaxy.js';
import { createPhotos } from './photos.js';
import { createViewer } from './viewer.js';
import { makeDemoItems, makeRealItems } from './items.js';
import { fontsReady, isMobile, codeToISO, daysSince, plural, formatDate, easeInOut } from './util.js';

const $ = (s) => document.querySelector(s);
const canvas = $('#scene');
const params = new URLSearchParams(location.search);

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, isMobile ? 1.75 : 2));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.outputColorSpace = THREE.SRGBColorSpace;

await fontsReady();

// ── Галактика (строится сразу, пока на экране замок) ──
const gScene = new THREE.Scene();
gScene.background = new THREE.Color('#07030d');
const gCam = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.05, 2000);
const CAM_END = isMobile ? new THREE.Vector3(0, 36, 84) : new THREE.Vector3(0, 26, 62);
const CAM_START = new THREE.Vector3(0, 140, 260);
gCam.position.copy(CAM_START);

const controls = new OrbitControls(gCam, canvas);
Object.assign(controls, {
  enabled: false, enableDamping: true, dampingFactor: 0.06, rotateSpeed: 0.55, zoomSpeed: 1.1,
  minDistance: 1.2, maxDistance: 170, zoomToCursor: true, screenSpacePanning: false, maxPolarAngle: Math.PI * 0.94,
});
controls.target.set(0, 1, 0);

const galaxy = createGalaxy({ scene: gScene, mobile: isMobile, words: content.words });
galaxy.resize(renderer.domElement.height);
const items = content.photos.length ? makeRealItems(content.photos) : makeDemoItems(content.demo.count, content.demo.start);
const photos = createPhotos({ parent: galaxy.group, items });
const viewer = createViewer({
  items,
  getRect: (i) => photos.screenRect(i, gCam),
  onOpen: () => document.body.classList.add('viewing'),
  onClose: () => document.body.classList.remove('viewing'),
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

// ── Замок ──
let mode = 'lock', lock = null, fly = -1;

function setupHud(code) {
  $('#hudTitle').textContent = content.title;
  if (code) {
    const iso = codeToISO(code), n = daysSince(iso);
    $('#hudSub').textContent = `с ${formatDate(iso)} · ${n} ${plural(n, 'день', 'дня', 'дней')} вместе`;
  } else $('#hudSub').textContent = `${items.length} ${plural(items.length, 'момент', 'момента', 'моментов')} вместе`;
}

function enterGalaxy(code) {
  setupHud(code);
  $('#flash').classList.add('on');
  setTimeout(() => {
    mode = 'galaxy';
    fly = 0;
    $('#lockUI').hidden = true;
    lock?.dispose();
    $('#flash').classList.remove('on');
    const g = $('#greeting');
    $('#greetTitle').textContent = content.greeting.title;
    $('#greetText').textContent = content.greeting.text;
    g.hidden = false;
    g.classList.add('show');
    setTimeout(() => g.classList.add('out'), 4200);
    setTimeout(() => { g.hidden = true; }, 5600);
    setTimeout(() => { $('#hud').hidden = false; $('#tools').hidden = false; $('#hint').hidden = false; }, 4600);
    setTimeout(() => $('#hint').classList.add('fade'), 13000);
  }, 650);
}

if (params.has('open')) {
  enterGalaxy(null);
} else {
  $('#lockTitle').textContent = content.lock.title;
  $('#lockPrompt').textContent = content.lock.prompt;
  $('#lockHint').textContent = content.lock.hint || '';
  $('#lockHint').hidden = !content.lock.hint;
  const msg = $('#lockMsg');
  lock = createLock({
    renderer, canvas, hash: content.lock.hash,
    onChange: () => { msg.textContent = ''; },
    onWrong: () => {
      const lines = ['Не та дата. Вспомни тот самый день', 'Почти. Попробуй ещё', 'Сердце пока закрыто'];
      msg.textContent = lines[Math.floor(Math.random() * lines.length)];
    },
    onUnlockStart: () => { msg.textContent = ''; $('#lockUI').classList.add('opening'); startMusic(); },
    onUnlock: (c) => enterGalaxy(c),
  });
  $('#tryBtn').addEventListener('click', () => lock.tryOpen());
  $('#lockUI').hidden = false;
}
$('#loading').classList.add('gone');

// ── Клики по фото ──
let down = null, hoverQueued = null;
canvas.addEventListener('pointerdown', (e) => { if (mode === 'galaxy') down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
canvas.addEventListener('pointerup', (e) => {
  if (mode !== 'galaxy' || !down || fly >= 0) return;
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
  targetFrom = controls.target.clone();
  fly = 0;
  flyDur = 2.2;
});

// ── Цикл ──
let flyFrom = CAM_START.clone(), targetFrom = new THREE.Vector3(0, 1, 0), flyDur = 4.8;
const clock = new THREE.Clock();
function loop() {
  const rawDt = clock.getDelta(), dt = Math.min(rawDt, 0.05), t = clock.elapsedTime;
  if (mode === 'lock' && lock) {
    lock.update(dt, t);
    renderer.render(lock.scene, lock.camera);
  } else if (mode === 'galaxy') {
    if (fly >= 0) {
      fly = Math.min(1, fly + Math.min(rawDt, 0.25) / flyDur);
      const k = easeInOut(fly);
      gCam.position.lerpVectors(flyFrom, CAM_END, k);
      controls.target.lerpVectors(targetFrom, new THREE.Vector3(0, 1, 0), k);
      gCam.lookAt(controls.target);
      if (fly >= 1) { fly = -1; controls.enabled = true; flyDur = 4.8; }
    } else controls.update();
    if (hoverQueued && !viewer.isOpen()) {
      const i = photos.pick(hoverQueued.clientX, hoverQueued.clientY, gCam);
      photos.hover(i);
      canvas.style.cursor = i >= 0 ? 'pointer' : 'grab';
      hoverQueued = null;
    }
    galaxy.update(dt, t, gCam);
    photos.update(dt, gCam);
    renderer.render(gScene, gCam);
  }
  requestAnimationFrame(loop);
}
loop();
window.__galaxy = { photos, gCam, controls, viewer };

addEventListener('resize', () => {
  renderer.setSize(innerWidth, innerHeight);
  gCam.aspect = innerWidth / innerHeight;
  gCam.updateProjectionMatrix();
  galaxy.resize(renderer.domElement.height);
  lock?.resize();
});
