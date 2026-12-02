import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createIntro } from './intro.js';
import content from './content.js';
import { createLock } from './lock.js';
import { createGalaxy } from './galaxy.js';
import { createPhotos } from './photos.js';
import { createViewer } from './viewer.js';
import { makeDemoItems, makeRealItems } from './items.js';
import { fontsReady, isMobile, easeInOut } from './util.js';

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

const controls = new OrbitControls(gCam, canvas);
Object.assign(controls, {
  enabled: false, enableDamping: true, dampingFactor: 0.06, rotateSpeed: 0.5, zoomSpeed: 1.25,
  minDistance: 1.2, maxDistance: 900, zoomToCursor: true, screenSpacePanning: false, maxPolarAngle: Math.PI * 0.94,
});
controls.target.copy(TARGET);

const galaxy = createGalaxy({ scene: gScene, renderer, mobile: isMobile, words: content.words });
galaxy.resize(renderer.domElement.height);
const items = content.photos.length ? makeRealItems(content.photos) : makeDemoItems(content.demo.count, content.demo.start);
const photos = createPhotos({ scene: gScene, items });
const intro = createIntro({ scene: gScene, camera: gCam, photos, camEnd: CAM_END, target: TARGET, mobile: isMobile });

// Свечение: всё яркое (ядро, рукава, сердце) мягко светится
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(gScene, gCam));
const bloomScale = isMobile ? 0.5 : 0.6;
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.75, 0.55, 0.82);
const bloomSetSize = bloom.setSize.bind(bloom);
bloom.setSize = (w, h) => bloomSetSize(Math.round(w * bloomScale), Math.round(h * bloomScale)); // свечение в пониженном разрешении — дёшево и мягче
composer.addPass(bloom);
composer.addPass(new OutputPass());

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

// ── Замок → галактика ──
let mode = 'lock', lock = null, fly = -1, introOn = false;
let flyFrom = new THREE.Vector3(), targetFrom = TARGET.clone(), flyDur = 2.4;

function enterGalaxy() {
  $('#flash').classList.add('on');
  setTimeout(() => {
    mode = 'galaxy';
    introOn = true;
    intro.start(clock.elapsedTime);
    lock?.dispose();
    $('#flash').classList.remove('on');
  }, 650);
}

if (params.has('open')) {
  enterGalaxy();
} else {
  lock = createLock({
    renderer, canvas, hash: content.lock.hash,
    onUnlockStart: () => startMusic(),
    onUnlock: () => enterGalaxy(),
  });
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
  targetFrom = controls.target.clone();
  fly = 0;
  flyDur = 2.4;
});

// ── Цикл ──
const clock = new THREE.Clock();
function loop() {
  const rawDt = clock.getDelta(), dt = Math.min(rawDt, 0.05), t = clock.elapsedTime;
  if (mode === 'lock' && lock) {
    lock.update(dt, t);
    renderer.render(lock.scene, lock.camera);
  } else if (mode === 'galaxy') {
    if (introOn) {
      if (intro.update(dt, t)) {
        introOn = false;
        controls.target.copy(TARGET);
        controls.enabled = true;
        controls.update();
        $('#tools').hidden = false;
      }
    } else if (fly >= 0) {
      fly = Math.min(1, fly + Math.min(rawDt, 0.25) / flyDur);
      const k = easeInOut(fly);
      gCam.position.lerpVectors(flyFrom, CAM_END, k);
      controls.target.lerpVectors(targetFrom, TARGET, k);
      gCam.lookAt(controls.target);
      if (fly >= 1) { fly = -1; controls.enabled = true; }
    } else controls.update();
    if (hoverQueued && !viewer.isOpen()) {
      const i = photos.pick(hoverQueued.clientX, hoverQueued.clientY, gCam);
      photos.hover(i);
      canvas.style.cursor = i >= 0 ? 'pointer' : 'grab';
      hoverQueued = null;
    }
    galaxy.update(dt, t, gCam);
    photos.update(dt, t, gCam);
    composer.render(rawDt);
  }
  requestAnimationFrame(loop);
}
loop();
window.__galaxy = { photos, gCam, controls, viewer, lock, intro, bloom };

addEventListener('resize', () => {
  renderer.setSize(innerWidth, innerHeight);
  gCam.aspect = innerWidth / innerHeight;
  gCam.updateProjectionMatrix();
  galaxy.resize(renderer.domElement.height);
  composer.setSize(innerWidth, innerHeight);
  lock?.resize();
});
