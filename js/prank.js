// Милый квест перед подарком. Стиль — «стикерный блокнот»: розовая бумага в точку,
// белые карточки с чёрным контуром и котик-стикер с разными эмоциями.
// После квеста молча прилетает настоящий замок.

const $ = (s, el = document) => el.querySelector(s);
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// квест обязателен только в первый раз — потом его можно пропустить
const DONE_KEY = 'podarok:quest-done';
const wasDone = () => { try { return localStorage.getItem(DONE_KEY) === '1'; } catch { return false; } };
const markDone = () => { try { localStorage.setItem(DONE_KEY, '1'); } catch {} };

// ── Котик-стикер ──
// эмоции, разложенные по настроению: в каждый момент берётся случайная подходящая
const MOODS = {
  beg: ['eyes', 'confused', 'oh', 'tease'],
  happy: ['happy', 'tongue', 'cheer', 'love', 'tease'],
  eat: ['tongue', 'tease', 'cheer', 'happy'],
  troll: ['grin', 'laugh', 'tease', 'smug'],
  sus: ['sus', 'smug', 'shh'],
  angry: ['angry', 'angry2'],
  shock: ['shock', 'oh'],
  love: ['love', 'happy'],
  sleep: ['drool'],
  think: ['shh', 'confused', 'sus', 'oh'],
  win: ['yippee', 'yay', 'cheer', 'thumb'],
  write: ['ok', 'paint'],
};
const CATS = [...new Set([...Object.values(MOODS).flat(), 'flowers'])];
const catSrc = (name) => `assets/cat/${name}.webp`;
CATS.forEach((n) => { const im = new Image(); im.src = catSrc(n); });
const catImg = (name, cls = '') => `<img class="pk-catimg ${cls}" src="${catSrc(name)}" data-cat="${name}" alt="" draggable="false">`;
function setCat(img, name) {
  if (!img || img.dataset.cat === name) return;
  img.dataset.cat = name;
  img.src = catSrc(name);
  img.classList.remove('pk-pop'); void img.offsetWidth; img.classList.add('pk-pop');
}
// случайная эмоция нужного настроения, не повторяя текущую
function feel(img, type) {
  const all = MOODS[type], opts = all.filter((n) => n !== img?.dataset.cat);
  setCat(img, pick(opts.length ? opts : all));
}
const catFor = (type) => pick(MOODS[type]);

// ── Дудл-иконки в том же стиле, что и кот: чёрный контур, мягкая заливка ──
const S = 'stroke="#2b1a22" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"';
const ICON = {
  heart: `<svg viewBox="0 0 24 24"><path d="M12 20s-7.5-4.6-9-9.2C2 7.4 4.2 4.6 7.3 4.8 9.4 5 11 6.6 12 8c1-1.4 2.6-3 4.7-3.2 3.1-.2 5.3 2.6 4.3 6C19.5 15.4 12 20 12 20z" fill="#ff9ec0" ${S}/></svg>`,
  spark: `<svg viewBox="0 0 24 24"><path d="M12 3c.6 4.6 2.4 6.4 7 7-4.6.6-6.4 2.4-7 7-.6-4.6-2.4-6.4-7-7 4.6-.6 6.4-2.4 7-7z" fill="#fff3a6" ${S}/></svg>`,
  fish: `<svg viewBox="0 0 64 44"><path d="M8 22C14 9 32 5 44 14l12-9v34l-12-9C32 39 14 35 8 22z" fill="#9fd4ff" ${S}/><path d="M44 14c-3 5-3 11 0 16" fill="none" ${S}/><path d="M26 10c4 2 6 6 6 12" fill="none" stroke="#2b1a22" stroke-width="1.6" stroke-linecap="round" opacity=".5"/><path d="M20 30c4 0 7-2 9-5" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/><circle cx="17" cy="19" r="3.4" fill="#fff" ${S}/><circle cx="17.6" cy="19.4" r="1.6" fill="#2b1a22"/><path d="M30 31l4 6 4-5" fill="#7fc3f5" ${S}/></svg>`,
  milk: `<svg viewBox="0 0 44 60"><path d="M10 18l6-10h12l6 10v36H10z" fill="#fff" ${S}/><path d="M16 8V3h12v5" fill="#ff9ec0" ${S}/><path d="M10 18h24" fill="none" ${S}/><rect x="13" y="26" width="18" height="18" rx="3" fill="#ffd1e1" ${S}/><path d="M22 39l-4-4a2.4 2.4 0 0 1 4-3 2.4 2.4 0 0 1 4 3z" fill="#ff5c93"/><path d="M15 50h14" stroke="#9fd4ff" stroke-width="3" stroke-linecap="round"/></svg>`,
  shrimp: `<svg viewBox="0 0 60 48"><path d="M46 10C30 4 10 12 10 28c0 9 9 13 17 10 5-2 4-8-1-9-4-1-5-5-2-9 4-5 13-5 22-4z" fill="#ffb59e" ${S}/><path d="M22 18c2 3 2 7 0 10M30 14c2 3 2 7 0 10M38 12c1 3 1 6 0 9" fill="none" stroke="#e5795f" stroke-width="2" stroke-linecap="round"/><path d="M46 10l8-6M46 10l10 2" fill="none" ${S}/><circle cx="42" cy="13" r="2" fill="#2b1a22"/><path d="M14 36l-4 6 7-2" fill="#ff8f75" ${S}/></svg>`,
  cucumber: `<svg viewBox="0 0 64 36"><path d="M6 18c0-7 5-11 12-11h28c7 0 12 4 12 11s-5 11-12 11H18C11 29 6 25 6 18z" fill="#86cc63" ${S}/><path d="M14 14h36" stroke="#b9e89c" stroke-width="3" stroke-linecap="round"/><g fill="#2b1a22"><circle cx="18" cy="21" r="1.3"/><circle cx="27" cy="16" r="1.3"/><circle cx="35" cy="22" r="1.3"/><circle cx="44" cy="17" r="1.3"/></g><path d="M58 18h4" ${S}/></svg>`,
  sock: `<svg viewBox="0 0 46 60"><path d="M12 4h20v28c0 12-6 22-18 22-9 0-11-9-5-13 5-3 3-9 3-14z" fill="#d6c3ff" ${S}/><path d="M12 4h20v8H12z" fill="#fff" ${S}/><path d="M12 18h20M12 25h20" stroke="#a98bf0" stroke-width="3"/><path d="M6 44c3-1 6 0 8 3" fill="none" ${S}/></svg>`,
  broccoli: `<svg viewBox="0 0 54 60"><path d="M22 34l-3 22h16l-3-22" fill="#bfe8a4" ${S}/><path d="M14 36c-9 0-12-11-5-15-1-9 9-13 15-9 5-6 17-3 17 5 9 1 10 15 0 19z" fill="#5fb44c" ${S}/><g fill="#3f8f33"><circle cx="18" cy="24" r="2"/><circle cx="28" cy="20" r="2"/><circle cx="36" cy="27" r="2"/><circle cx="24" cy="30" r="2"/></g></svg>`,
  potato: `<svg viewBox="0 0 44 34"><path d="M6 18c0-9 10-14 20-12 9 2 14 9 12 15-3 8-14 9-22 7-6-1-10-4-10-10z" fill="#e8c38f" ${S}/><g fill="#2b1a22"><circle cx="16" cy="15" r="1"/><circle cx="26" cy="20" r="1"/><circle cx="30" cy="12" r="1"/></g></svg>`,
  rose: `<svg viewBox="0 0 40 44"><path d="M20 22v18" fill="none" ${S}/><path d="M20 32c-5-1-8-4-8-7 4 0 7 2 8 7z" fill="#9ad67a" ${S}/><path d="M10 12c0-6 5-9 10-9s10 3 10 9-4 11-10 11-10-5-10-11z" fill="#ff6f96" ${S}/><path d="M15 11c2-3 8-3 10 1-2 3-7 3-8 0" fill="none" ${S}/></svg>`,
  letter: `<svg viewBox="0 0 44 32"><rect x="4" y="5" width="36" height="24" rx="3" fill="#fff" ${S}/><path d="M4 7l18 13L40 7" fill="none" ${S}/><path d="M22 19l-3-3a2 2 0 0 1 3-2 2 2 0 0 1 3 2z" fill="#ff6f96" stroke="none"/></svg>`,
};
const icon = (n, cls = '') => `<span class="pk-ico ${cls}">${ICON[n]}</span>`;

// ── Звуки: мягкие, «бумажные» ──
let ac = null;
function audio() {
  if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { ac = null; } }
  if (ac?.state === 'suspended') ac.resume();
  return ac;
}
function tone(freq, dur = 0.15, type = 'sine', vol = 0.05, when = 0, slide = 0) {
  const a = audio(); if (!a) return;
  const t0 = a.currentTime + when, o = a.createOscillator(), g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(a.destination);
  o.start(t0); o.stop(t0 + dur + 0.03);
}
const sfx = {
  boing: () => tone(260, 0.3, 'sine', 0.09, 0, 420),
  pop: () => tone(760, 0.08, 'triangle', 0.05, 0, -300),
  nom: () => { tone(520, 0.07, 'triangle', 0.05); tone(660, 0.09, 'triangle', 0.05, 0.08); },
  bad: () => { tone(220, 0.22, 'triangle', 0.07, 0, -90); tone(170, 0.28, 'triangle', 0.06, 0.16, -60); },
  win: () => [659, 784, 988, 1319].forEach((f, i) => tone(f, 0.3, 'sine', 0.05, i * 0.09)),
  whoosh: () => tone(700, 0.22, 'triangle', 0.04, 0, -500),
  purr: () => { for (let i = 0; i < 3; i++) tone(70 + Math.random() * 10, 0.08, 'triangle', 0.05, i * 0.09); },
  chime: () => [523, 784, 1047].forEach((f, i) => tone(f, 0.8, 'sine', 0.035, i * 0.16)),
};

// ── Каркас ──
const decor = (n) => `<div class="pk-decor" aria-hidden="true">${Array.from({ length: n }, () => {
  const k = Math.random() < 0.6 ? 'heart' : 'spark';
  return `<span style="left:${rand(2, 92)}%;top:${rand(4, 92)}%;--s:${rand(14, 26)}px;--d:${rand(4, 9)}s;--r:${rand(-25, 25)}deg;animation-delay:-${rand(0, 9)}s">${ICON[k]}</span>`;
}).join('')}</div>`;

function frame(root, { title, hint, step, center = false }) {
  root.innerHTML = `${decor(10)}
    <header class="pk-head">
      <div class="pk-steps">${[1, 2, 3, 4, 5].map((i) => `<i class="${i < step ? 'done' : i === step ? 'now' : ''}"></i>`).join('')}</div>
      <h2 class="pk-title">${title}</h2>
      ${hint ? `<p class="pk-hint">${hint}</p>` : ''}
    </header>
    <main class="pk-stage${center ? ' pk-center' : ''}"></main>`;
  return $('.pk-stage', root);
}
function floatText(stage, text, x, y, cls = '') {
  const el = document.createElement('div');
  el.className = 'pk-float ' + cls;
  el.innerHTML = text;
  el.style.left = x + 'px'; el.style.top = y + 'px';
  stage.appendChild(el);
  setTimeout(() => el.remove(), 1400);
}
const floatHeart = (stage, x, y) => floatText(stage, ICON.heart, x, y, 'pk-float-ico');

// ── 0. Начало: предложение пропустить (в первый раз — нельзя) ──
function sceneIntro(root) {
  return new Promise((done) => {
    const seen = wasDone();
    root.innerHTML = `${decor(14)}
      <div class="pk-card pk-modal">
        ${catImg(catFor('beg'), 'pk-modal-cat')}
        <p class="pk-modal-title">${seen ? 'Ты уже проходила квест' : 'Пройдёшь маленький квест?'}</p>
        <p class="pk-modal-sub">${seen ? 'можно сразу к подарку' : 'пять шагов, минуты три'}</p>
        <div class="pk-modal-btns">
          <button class="pk-btn pk-go" type="button">${seen ? 'Пройти ещё раз' : 'Начать'}</button>
          <button class="pk-skip" type="button">Пропустить</button>
        </div>
      </div>`;
    const skip = $('.pk-skip', root), cat = $('.pk-modal-cat', root), sub = $('.pk-modal-sub', root);
    let tries = 0;
    $('.pk-go', root).addEventListener('click', () => { audio(); sfx.pop(); feel(cat, 'win'); setTimeout(() => done('play'), 350); });
    skip.addEventListener('click', () => {
      audio();
      if (seen) { done('skip'); return; }
      tries++;
      sfx.boing();
      if (tries === 1) { skip.textContent = 'точно?'; feel(cat, 'sus'); sub.textContent = 'котик смотрит с подозрением'; }
      else if (tries === 2) { skip.textContent = 'совсем-совсем точно?'; feel(cat, 'angry'); sub.textContent = 'котик возмущён'; }
      else {
        skip.textContent = 'нельзя';
        feel(cat, 'troll');
        sub.textContent = 'в первый раз — только пешком';
        skip.classList.add('pk-fall');
        setTimeout(() => skip.remove(), 1300);
      }
    });
  });
}

// ── 1. Обложка: кнопка убегает долго и энергично ──
function sceneCover(root) {
  return new Promise((done) => {
    root.innerHTML = `${decor(16)}
      <div class="pk-cover">
        ${catImg(catFor('win'), 'pk-cover-cat')}
        <p class="pk-kicker">для самой любимой</p>
        <h1 class="pk-big">С годовщиной</h1>
        <p class="pk-note">поймай кнопку, и начнём</p>
        <button class="pk-btn pk-run" type="button">Открыть</button>
      </div>`;
    const btn = $('.pk-run', root), cat = $('.pk-cover-cat', root), note = $('.pk-note', root);
    const lines = ['ой', 'не поймаешь', 'хи-хи', 'мимо', 'быстрее!', 'устала?', 'ещё разок', 'почти', 'ладно, ладно'];
    const moods = ['troll', 'troll', 'sus', 'troll', 'troll', 'sus', 'troll', 'troll', 'win'];
    const DODGES = lines.length;
    let dodges = 0;
    sfx.chime();
    const run = (e) => {
      if (dodges >= DODGES) return;
      e.preventDefault();
      const r = root.getBoundingClientRect(), b = btn.getBoundingClientRect();
      const fx = e.clientX ?? b.left, fy = e.clientY ?? b.top;
      // прыгаем подальше от пальца
      let x, y, n = 0;
      do { x = rand(12, r.width - b.width - 12); y = rand(r.height * 0.08, r.height - b.height - 20); }
      while (n++ < 24 && Math.hypot(x + b.width / 2 - fx, y + b.height / 2 - fy) < r.width * 0.5);
      for (let k = 0; k < 4; k++) floatText(root, ICON.spark, b.left - r.left + b.width / 2 + rand(-34, 34), b.top - r.top + rand(-14, 24), 'pk-float-ico pk-float-sm');
      btn.style.position = 'absolute';
      btn.style.left = x + 'px'; btn.style.top = y + 'px';
      btn.style.setProperty('--rot', `${rand(-28, 28)}deg`);
      btn.classList.remove('pk-squish'); void btn.offsetWidth; btn.classList.add('pk-squish');
      floatText(root, lines[dodges], x + b.width / 2, y - 14);
      feel(cat, moods[dodges]);
      tone(300 + dodges * 60, 0.25, 'sine', 0.08, 0, 520);
      dodges++;
      if (dodges > 4) btn.classList.add('pk-nervous');
      if (dodges === DODGES) { btn.textContent = 'ну жми'; btn.classList.remove('pk-nervous'); note.textContent = 'всё, сдаюсь'; }
    };
    btn.addEventListener('pointerdown', run);
    btn.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') run(e); });
    // палец подкрадывается — кнопка удирает заранее
    root.addEventListener('pointermove', (e) => {
      if (dodges >= DODGES || e.pointerType === 'mouse') return;
      const b = btn.getBoundingClientRect();
      if (Math.hypot(e.clientX - (b.left + b.width / 2), e.clientY - (b.top + b.height / 2)) < 80) run(e);
    });
    btn.addEventListener('click', () => { if (dodges >= DODGES) { sfx.win(); feel(cat, 'win'); setTimeout(done, 500); } });
  });
}

// ── 2. Покорми котика: води пальцем, лови еду, не лови гадость; потом погладь ──
const GOOD = ['fish', 'milk', 'shrimp', 'fish'];
const BAD = ['cucumber', 'sock', 'broccoli', 'cucumber'];
function sceneFeed(root) {
  return new Promise((done) => {
    const stage = frame(root, { step: 1, title: 'Покорми котика', hint: 'води котика пальцем, лови рыбку и молоко — огурцы не лови' });
    stage.innerHTML = `
      <div class="pk-meter"><span>сытость</span><div class="pk-bar"><i></i></div><b>0/<em>9</em></b></div>
      <div class="pk-feedcat"><div class="pk-bubble">мяу?</div>${catImg(catFor('beg'), 'pk-feed-img')}</div>
      <div class="pk-pet" hidden><span>мурчание</span><div class="pk-bar"><i></i></div></div>`;
    const cat = $('.pk-feedcat', stage), img = $('.pk-feed-img', stage), bubble = $('.pk-bubble', stage);
    const meterFill = $('.pk-meter .pk-bar i', stage), meterB = $('.pk-meter b', stage);
    const petBar = $('.pk-pet', stage), petFill = $('.pk-pet .pk-bar i', stage);
    let goal = 9, fed = 0, trolled = false, phase = 'catch', moodT = 0;
    let catX = stage.clientWidth / 2, targetX = catX, raf = 0, last = performance.now(), spawnT = 0.4, pet = 0, petHearts = 0, lastP = null, petInside = false, petMoveT = 0;
    const foods = [];
    const mood = (type, t = 0.6) => { feel(img, type); moodT = t; };
    const say = (t) => { bubble.textContent = t; bubble.classList.remove('pk-pop'); void bubble.offsetWidth; bubble.classList.add('pk-pop'); };
    const showMeter = () => { meterB.innerHTML = `${fed}/<em>${goal}</em>`; meterFill.style.width = (fed / goal * 100) + '%'; };

    const move = (e) => {
      const r = stage.getBoundingClientRect();
      if (phase === 'catch') targetX = Math.max(44, Math.min(r.width - 44, e.clientX - r.left));
      else if (phase === 'pet') {
        // зона побольше самого кота, чтобы курсор не приходилось целить пиксель в пиксель
        const c = img.getBoundingClientRect(), pad = 24;
        petInside = e.clientX > c.left - pad && e.clientX < c.right + pad && e.clientY > c.top - pad && e.clientY < c.bottom + pad;
        if (petInside) {
          petMoveT = performance.now();
          const d = lastP ? Math.hypot(e.clientX - lastP.x, e.clientY - lastP.y) : 0;
          pet = Math.min(1, pet + Math.min(d, 60) / 1600 + 0.004);
          if (pet * 14 > petHearts) { petHearts++; floatHeart(stage, e.clientX - r.left, e.clientY - r.top - 20); sfx.purr(); }
          if (pet > 0.15 && Math.random() < 0.04) feel(img, 'love');
        }
      }
      lastP = { x: e.clientX, y: e.clientY };
    };
    stage.addEventListener('pointermove', move);
    stage.addEventListener('pointerdown', move);

    function spawn() {
      const bad = fed >= 1 && Math.random() < 0.45;
      const fake = !bad && fed >= 3 && Math.random() < 0.2; // рыбка-обманка
      const kind = bad ? pick(BAD) : pick(GOOD);
      const el = document.createElement('div');
      el.className = 'pk-food';
      el.dataset.kind = kind;
      el.innerHTML = ICON[kind];
      stage.appendChild(el);
      foods.push({ el, kind, bad, fake, x: rand(34, stage.clientWidth - 34), y: -50, v: rand(170, 240) + fed * 14, rot: rand(-180, 180), sway: rand(0, 6), amp: fed >= 4 ? rand(0, 38) : 0 });
    }

    function tick(now) {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      const H = stage.clientHeight;
      catX += (targetX - catX) * Math.min(1, dt * 9);
      cat.style.left = catX + 'px';
      cat.style.setProperty('--tilt', `${(targetX - catX) * 0.07}deg`);
      if (moodT > 0 && (moodT -= dt) <= 0 && phase === 'catch') feel(img, fed > goal / 2 ? 'happy' : 'beg');

      if (phase === 'catch') {
        if ((spawnT -= dt) <= 0) { spawn(); spawnT = rand(0.5, 0.85); }
        const mouthY = H - img.clientHeight * 0.85;
        for (let i = foods.length - 1; i >= 0; i--) {
          const f = foods[i];
          f.y += f.v * dt;
          if (f.fake && f.y > H * 0.42) { f.fake = false; f.bad = true; f.kind = f.el.dataset.kind = 'cucumber'; f.el.innerHTML = ICON.cucumber; f.el.classList.add('pk-swap'); }
          const fx = f.x + Math.sin(f.y / 60 + f.sway) * f.amp;
          f.el.style.transform = `translate(${fx}px, ${f.y}px) rotate(${f.rot * f.y / 300}deg)`;
          if (f.y > mouthY && f.y < mouthY + 54 && Math.abs(fx - catX) < img.clientWidth * 0.45) {
            f.el.remove(); foods.splice(i, 1);
            if (f.bad) {
              const cuc = f.kind === 'cucumber';
              fed = Math.max(0, fed - (cuc ? 2 : 1));
              mood(cuc ? 'shock' : 'angry', 1.1);
              say(cuc ? 'ОГУРЕЦ?!' : 'фу, это не еда');
              cat.classList.remove('pk-jump'); void cat.offsetWidth; cat.classList.add('pk-jump');
              sfx.bad();
            } else {
              fed++;
              mood('eat', 0.5);
              say(pick(['ням', 'вкусно', 'ещё!', 'мрр']));
              floatHeart(stage, catX, mouthY - 10);
              sfx.nom();
            }
            showMeter();
            // на «почти всё» котик нагло поднимает планку
            if (fed === goal - 1 && !trolled) {
              trolled = true; goal = 11;
              setTimeout(() => { showMeter(); meterB.classList.add('pk-shake'); mood('troll', 1.8); say('я передумал. одиннадцать'); sfx.boing(); }, 450);
            }
            if (fed >= goal) startPet();
          } else if (f.y > H + 50) { f.el.remove(); foods.splice(i, 1); }
        }
      }
      if (phase === 'pet') {
        // пока курсор (или палец) водит по коту — мурчание копится и со временем, даже при медленном движении
        const rubbing = petInside && now - petMoveT < 200;
        if (rubbing) pet = Math.min(1, pet + dt * 0.3);
        img.classList.toggle('pk-petting', rubbing);
        petFill.style.width = (pet * 100) + '%';
        if (pet >= 1) {
          phase = 'end';
          feel(img, 'sleep');
          say('хр-р-р…');
          sfx.win();
          setTimeout(() => { feel(img, 'win'); say('спасибо!'); }, 1500);
          setTimeout(() => { cancelAnimationFrame(raf); done(); }, 2900);
        }
      }
      raf = requestAnimationFrame(tick);
    }
    function startPet() {
      phase = 'pet';
      foods.forEach((f) => f.el.remove()); foods.length = 0;
      targetX = stage.clientWidth / 2;
      feel(img, 'beg');
      say('а теперь погладь');
      $('.pk-hint', root).textContent = 'води курсором или пальцем по котику, пока не замурчит';
      $('.pk-meter', stage).hidden = true;
      petBar.hidden = false;
      cat.classList.add('pk-big');       // котик крупнее — удобнее гладить
      stage.style.cursor = 'grab';
      sfx.win();
    }
    raf = requestAnimationFrame(tick);
  });
}

// ── 3. Лук: тянешь от котика назад, как рогатку; лук поворачивается, пунктир показывает полёт ──
function bowSVG() {
  return `<svg viewBox="0 0 120 120" class="bow" aria-hidden="true">
    <path d="M14 100 Q60 -30 106 100" fill="none" stroke="#2b1a22" stroke-width="9" stroke-linecap="round"/>
    <path d="M14 100 Q60 -30 106 100" fill="none" stroke="#ff9ec0" stroke-width="4.5" stroke-linecap="round"/>
    <path class="string" d="M14 100 L60 100 L106 100" fill="none" stroke="#2b1a22" stroke-width="2"/>
    <g class="nock"><line x1="60" y1="100" x2="60" y2="22" stroke="#2b1a22" stroke-width="4"/>
    <path d="M60 6 l-9 18 h18z" fill="#ff6f96" stroke="#2b1a22" stroke-width="2.4" stroke-linejoin="round"/></g>
  </svg>`;
}
function sceneBow(root) {
  return new Promise((done) => {
    const stage = frame(root, { step: 2, title: 'Попади в сердце', hint: 'тяни от котика вниз, как рогатку, и отпускай' });
    stage.innerHTML = `
      <svg class="pk-aim" aria-hidden="true"><path d=""/></svg>
      <div class="pk-target">${ICON.heart}</div>
      <div class="pk-score">${[0, 1, 2].map(() => `<i>${ICON.heart}</i>`).join('')}</div>
      <div class="pk-archer">${catImg('sus', 'pk-archer-cat')}<div class="pk-bowwrap">${bowSVG()}</div></div>`;
    const target = $('.pk-target', stage), scoreI = [...stage.querySelectorAll('.pk-score i')];
    const bowWrap = $('.pk-bowwrap', stage), string = $('.string', stage), nock = $('.nock', stage);
    const archer = $('.pk-archer-cat', stage), aimPath = $('.pk-aim path', stage);
    const G = 520;
    let hits = 0, missed = 0, aiming = false, angle = -Math.PI / 2, pull = 0, raf = 0, last = performance.now();
    let tx = 0, ty = 0, tPhase = rand(0, 6), dodgeT = 0, moodT = 0;
    const arrows = [];
    const misses = ['мимо', 'почти', 'ай', 'чуть левее?', 'целься'];

    const origin = () => { const s = stage.getBoundingClientRect(), b = bowWrap.getBoundingClientRect(); return { x: b.left - s.left + b.width / 2, y: b.top - s.top + b.height / 2 }; };
    const velocity = () => { const sp = 380 + pull * 820; return { x: Math.cos(angle) * sp, y: Math.sin(angle) * sp }; };
    function drawAim() {
      if (!aiming) { aimPath.setAttribute('d', ''); return; }
      const o = origin(), v = velocity();
      let d = `M${o.x} ${o.y}`;
      for (let t = 0.04; t < 0.9; t += 0.04) d += ` L${o.x + v.x * t} ${o.y + v.y * t + 0.5 * G * t * t}`;
      aimPath.setAttribute('d', d);
    }
    function aimAt(e) {
      const s = stage.getBoundingClientRect(), o = origin();
      const dx = o.x - (e.clientX - s.left), dy = o.y - (e.clientY - s.top);
      const len = Math.hypot(dx, dy);
      if (len < 6) return;
      angle = Math.max(-Math.PI + 0.15, Math.min(-0.15, Math.atan2(dy, dx)));
      pull = Math.min(1, len / 150);
    }
    stage.addEventListener('pointerdown', (e) => { e.preventDefault(); audio(); aiming = true; aimAt(e); feel(archer, 'sus'); });
    stage.addEventListener('pointermove', (e) => { if (aiming) aimAt(e); });
    const release = () => {
      if (!aiming) return;
      aiming = false;
      if (pull > 0.12) shoot(); else floatText(stage, 'тяни сильнее', stage.clientWidth / 2, stage.clientHeight * 0.5, 'pk-bad');
      pull = 0;
    };
    addEventListener('pointerup', release);
    function shoot() {
      sfx.whoosh();
      const o = origin(), v = velocity();
      const el = document.createElement('div');
      el.className = 'pk-arrow';
      stage.appendChild(el);
      arrows.push({ el, x: o.x, y: o.y, vx: v.x, vy: v.y, near: false });
    }
    function tick(now) {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      const W = stage.clientWidth, H = stage.clientHeight;
      const mercy = missed >= 5; // после многих промахов сердце больше и медленнее
      tPhase += dt * (0.55 + hits * 0.22) * (mercy ? 0.4 : 1);
      dodgeT -= dt;
      if (moodT > 0 && (moodT -= dt) <= 0) feel(archer, 'think');
      tx = W * (0.5 + 0.36 * Math.sin(tPhase * 1.3));
      ty = H * (0.2 + 0.14 * Math.sin(tPhase * 2.1 + 1));
      target.style.transform = `translate(${tx}px, ${ty}px) translate(-50%, -50%) rotate(${Math.sin(now / 300) * 14}deg) scale(${mercy ? 1.5 : 1})`;
      const deg = angle * 180 / Math.PI + 90;
      bowWrap.style.transform = `rotate(${deg}deg)`;
      archer.style.transform = `rotate(${deg * 0.2}deg)`;
      string.setAttribute('d', `M14 100 L60 ${100 + pull * 16} L106 100`);
      nock.setAttribute('transform', `translate(0 ${pull * 16})`);
      drawAim();

      for (let i = arrows.length - 1; i >= 0; i--) {
        const a = arrows[i];
        a.vy += G * dt; a.x += a.vx * dt; a.y += a.vy * dt;
        a.el.style.transform = `translate(${a.x}px, ${a.y}px) rotate(${Math.atan2(a.vy, a.vx)}rad)`;
        const dist = Math.hypot(a.x - tx, a.y - ty), hitR = mercy ? 62 : 30;
        if (!a.near && dist < 90 && hits < 2 && !mercy && dodgeT <= 0 && Math.random() < 0.3) {
          a.near = true; dodgeT = 2.5; tPhase += 0.9;
          floatText(stage, 'увернулось', tx, ty - 34, 'pk-bad');
          feel(archer, 'shock'); moodT = 1;
        }
        if (dist < hitR) {
          a.el.remove(); arrows.splice(i, 1);
          scoreI[hits].classList.add('on');
          hits++;
          target.classList.remove('pk-hit'); void target.offsetWidth; target.classList.add('pk-hit');
          floatText(stage, mercy ? 'сердце сжалилось' : pick(['попала!', 'в самое сердце', 'ура']), tx, ty - 34, 'pk-good');
          missed = 0;
          feel(archer, 'win'); moodT = 1.2;
          sfx.win();
          if (hits >= 3) {
            cancelAnimationFrame(raf);
            removeEventListener('pointerup', release);
            aimPath.setAttribute('d', '');
            target.classList.add('pk-burst');
            for (let k = 0; k < 12; k++) floatHeart(stage, tx + rand(-70, 70), ty + rand(-40, 60));
            feel(archer, 'win');
            setTimeout(done, 1600);
            return;
          }
        } else if (a.y > H + 40 || a.x < -60 || a.x > W + 60 || a.y < -260) {
          a.el.remove(); arrows.splice(i, 1);
          missed++;
          floatText(stage, pick(misses), W / 2, H * 0.5, 'pk-bad');
          feel(archer, Math.random() < 0.5 ? 'angry' : 'troll'); moodT = 0.9;
          sfx.bad();
        }
      }
      raf = requestAnimationFrame(tick);
    }
    raf = requestAnimationFrame(tick);
  });
}

// ── 4. Капча: три подборки, первые две «неверно», третья — «все ответы верные» ──
const CAP_POOLS = [
  [catImg('happy'), icon('potato'), catImg('love'), icon('sock'), catImg('tongue'), icon('rose'), catImg('ok'), icon('fish'), icon('letter')],
  [icon('milk'), catImg('cheer'), icon('broccoli'), icon('heart'), catImg('confused'), icon('cucumber'), catImg('tease'), icon('rose'), icon('shrimp')],
  [catImg('yay'), icon('letter'), catImg('smug'), icon('potato'), icon('heart'), catImg('oh'), icon('fish'), catImg('love'), icon('sock')],
];
function sceneCaptcha(root) {
  return new Promise((done) => {
    const stage = frame(root, { step: 3, title: 'Проверка', hint: '' });
    stage.innerHTML = `
      <div class="pk-card pk-cap">
        <div class="pk-cap-head"><small>выберите все картинки, где есть</small><b>любовь</b><span class="pk-cap-round">1/3</span></div>
        <div class="pk-captcha"></div>
        <div class="pk-cap-foot"><span class="pk-cap-hint">выбрано: <b>0</b></span><button class="pk-btn pk-btn-sm pk-ok" type="button">Готово</button></div>
      </div>
      <label class="pk-card pk-robot"><input type="checkbox"><span>я не робот</span>${catImg('sus', 'pk-robot-cat')}</label>
      <p class="pk-verdict"></p>`;
    const grid = $('.pk-captcha', stage), verdict = $('.pk-verdict', stage), robotCat = $('.pk-robot-cat', stage);
    const card = $('.pk-cap', stage), roundEl = $('.pk-cap-round', stage), picked = $('.pk-cap-hint b', stage), ok = $('.pk-ok', stage);
    let round = 0, busy = false;
    const count = () => { picked.textContent = grid.querySelectorAll('.pk-cell.on').length; };
    function fill() {
      roundEl.textContent = `${round + 1}/3`;
      grid.innerHTML = CAP_POOLS[round].map((c, i) => `<button type="button" class="pk-cell" style="--d:${i * 40}ms">${c}<span class="pk-tick"></span></button>`).join('');
      grid.classList.remove('pk-deal'); void grid.offsetWidth; grid.classList.add('pk-deal');
      grid.querySelectorAll('.pk-cell').forEach((b) => b.addEventListener('click', () => { if (busy) return; b.classList.toggle('on'); sfx.pop(); count(); }));
      count();
    }
    fill();
    const robot = $('.pk-robot input', stage);
    robot.addEventListener('change', () => {
      sfx.pop();
      if (robot.checked && round < 2) setTimeout(() => { robot.checked = false; verdict.textContent = 'слишком быстро. подозрительно'; feel(robotCat, 'sus'); }, 500);
      else if (robot.checked) feel(robotCat, 'happy');
    });
    const WRONG = ['неверно. попробуйте ещё раз', 'снова мимо. котик в замешательстве'];
    ok.addEventListener('click', async () => {
      if (busy) return;
      if (!grid.querySelector('.pk-cell.on')) { verdict.textContent = 'выберите хотя бы одну'; feel(robotCat, 'think'); return; }
      busy = true;
      if (round < 2) {
        verdict.textContent = WRONG[round];
        card.classList.remove('pk-cap-err'); void card.offsetWidth; card.classList.add('pk-cap-err');
        feel(robotCat, round === 0 ? 'sus' : 'troll');
        sfx.bad();
        await wait(1300);
        round++;
        fill();
        verdict.textContent = round === 1 ? 'новая подборка' : 'последняя попытка';
        busy = false;
      } else {
        // третья попытка: любовь, оказывается, была везде
        const cells = [...grid.querySelectorAll('.pk-cell')];
        for (const [i, b] of cells.entries()) { await wait(110); if (!b.classList.contains('on')) { b.classList.add('on'); sfx.pop(); } }
        count();
        card.classList.remove('pk-cap-err');
        card.classList.add('pk-cap-ok');
        robot.checked = true;
        feel(robotCat, 'win');
        verdict.textContent = 'все ответы верные: любовь есть на каждой картинке';
        sfx.win();
        setTimeout(done, 2000);
      }
    });
  });
}

// ── 5. Свечи: три раунда, с каждым свечи разгораются быстрее, в последнем — на время ──
const CAKE_ROUNDS = [
  { n: 5, relight: 0, time: 0, title: 'Задуй свечи', hint: 'нажимай на огоньки' },
  { n: 6, relight: 2600, time: 0, title: 'Упрямые свечи', hint: 'погасшие свечи снова загораются — успей потушить все' },
  { n: 8, relight: 1500, time: 9, title: 'Быстрее!', hint: 'все восемь — пока не кончилось время' },
];
function sceneCake(root) {
  return new Promise((done) => {
    let round = 0, fails = 0;
    function startRound() {
      const R = CAKE_ROUNDS[round];
      const stage = frame(root, { step: 4, title: R.title, hint: R.hint, center: true });
      // после неудач свечи разгораются помедленнее
      const relight = R.relight ? R.relight + fails * 500 : 0;
      stage.innerHTML = `
        <div class="pk-cake-rounds">${CAKE_ROUNDS.map((_, i) => `<i class="${i < round ? 'done' : i === round ? 'now' : ''}"></i>`).join('')}</div>
        ${R.time ? '<div class="pk-timer"><div class="pk-bar"><i></i></div></div>' : ''}
        <div class="pk-cake">
          <div class="pk-candles">${Array.from({ length: R.n }, () => `<button type="button" class="pk-candle" style="--h:${rand(46, 72)}px;--r:${rand(-9, 9)}deg"><i></i></button>`).join('')}</div>
          <div class="pk-cake-top"><span>с годовщиной</span></div>
          <div class="pk-cake-low"></div>
          ${catImg(catFor(round === 0 ? 'beg' : 'think'), 'pk-cake-cat')}
        </div>
        <p class="pk-verdict"></p>`;
      const candles = [...stage.querySelectorAll('.pk-candle')], cat = $('.pk-cake-cat', stage), verdict = $('.pk-verdict', stage);
      const timerFill = $('.pk-timer .pk-bar i', stage);
      let finished = false, raf = 0;
      const timers = new Set();
      const later = (fn, ms) => { const id = setTimeout(() => { timers.delete(id); fn(); }, ms); timers.add(id); };
      const stopAll = () => { finished = true; timers.forEach(clearTimeout); timers.clear(); cancelAnimationFrame(raf); };

      candles.forEach((c) => c.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        if (finished || c.classList.contains('out')) return;
        c.classList.add('out');
        sfx.pop();
        if (candles.every((x) => x.classList.contains('out'))) return win();
        if (relight) later(() => {
          if (finished) return;
          c.classList.remove('out');
          c.classList.add('pk-relit');
          setTimeout(() => c.classList.remove('pk-relit'), 400);
          sfx.boing();
          if (Math.random() < 0.5) { feel(cat, 'troll'); verdict.textContent = pick(['снова горит', 'не так быстро', 'хе-хе']); }
        }, relight + rand(-300, 300));
      }));

      // таймер последнего раунда
      if (R.time) {
        const t0 = performance.now();
        const tick = (now) => {
          if (finished) return;
          const left = 1 - (now - t0) / 1000 / R.time;
          timerFill.style.width = Math.max(0, left * 100) + '%';
          if (left <= 0) return lose();
          raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      }
      // иногда в середине раунда одна свеча вспыхивает сама
      if (round === 2) later(() => { const lit = candles.filter((x) => x.classList.contains('out')); if (lit.length) { pick(lit).classList.remove('out'); feel(cat, 'troll'); verdict.textContent = 'ветерок!'; } }, 4200);

      function win() {
        stopAll();
        feel(cat, 'win');
        sfx.win();
        if (round < CAKE_ROUNDS.length - 1) {
          verdict.textContent = round === 0 ? 'легко? это только начало' : 'почти! последний раунд';
          later(() => { round++; fails = 0; startRound(); }, 1500);
          finished = true;
        } else {
          verdict.textContent = 'загадай желание';
          setTimeout(done, 1900);
        }
      }
      function lose() {
        stopAll();
        fails++;
        feel(cat, 'troll');
        verdict.textContent = 'время вышло — ещё раз';
        sfx.bad();
        setTimeout(startRound, 1500);
      }
    }
    startRound();
  });
}

// ── 6. Комплименты (серьёзные) и оценка ──
const COMPLIMENTS = [
  'Рядом с тобой даже самый обычный вторник становится праздником.',
  'Твой смех — мой самый любимый звук на свете.',
  'Ты делаешь мир мягче просто тем, что ты в нём есть.',
  'С тобой мне хочется становиться лучше. Каждый день.',
  'Ты — мой самый тёплый дом.',
  'Я выбираю тебя. Сегодня, завтра и в каждый следующий день.',
  'В тебе столько света, что его хватает на нас двоих.',
  'Спасибо, что ты есть. Правда.',
];
function sceneGenerator(root) {
  return new Promise((done) => {
    const stage = frame(root, { step: 5, title: 'Котик пишет тебе', hint: 'нажми три раза', center: true });
    stage.innerHTML = `<div class="pk-gen">
        <figure class="pk-card pk-compl"><p class="pk-out">котик готов писать</p><figcaption>${ICON.heart}<span>0/3</span></figcaption></figure>
        ${catImg('ok', 'pk-gen-cat')}
        <button class="pk-btn pk-gen-btn" type="button">Написать</button>
      </div>`;
    const out = $('.pk-out', stage), btn = $('.pk-gen-btn', stage), count = $('.pk-compl figcaption span', stage), card = $('.pk-compl', stage), cat = $('.pk-gen-cat', stage);
    const pool = [...COMPLIMENTS].sort(() => Math.random() - 0.5);
    let n = 0, typing = false, finished = false;
    btn.addEventListener('click', async () => {
      if (typing) return;
      if (n >= 3) { if (!finished) { finished = true; rate(root).then(done); } return; }
      typing = true;
      setCat(cat, 'paint');
      card.classList.remove('pk-new'); void card.offsetWidth; card.classList.add('pk-new');
      out.textContent = '';
      for (const ch of pool[n]) { out.textContent += ch; if (Math.random() < 0.15) tone(rand(900, 1300), 0.03, 'sine', 0.015); await wait(rand(30, 60)); }
      n++;
      count.textContent = `${n}/3`;
      feel(cat, n === 3 ? 'love' : 'happy');
      typing = false;
      btn.textContent = n < 3 ? 'Ещё' : 'Дальше';
    });
  });
}

// оценка: любые звёзды дорастают до пяти
function rate(root) {
  return new Promise((done) => {
    root.innerHTML = `${decor(10)}<div class="pk-card pk-modal">
        ${catImg(catFor('beg'), 'pk-modal-cat')}
        <p class="pk-modal-title">Как тебе квест?</p>
        <div class="pk-stars">${[1, 2, 3, 4, 5].map((i) => `<button type="button" data-i="${i}" aria-label="${i}"></button>`).join('')}</div>
        <p class="pk-modal-sub pk-rate-msg">&nbsp;</p>
      </div>`;
    const stars = [...root.querySelectorAll('.pk-stars button')], msg = $('.pk-rate-msg', root), cat = $('.pk-modal-cat', root);
    let answered = false;
    stars.forEach((b) => b.addEventListener('click', async () => {
      if (answered) return;
      answered = true;
      const n = +b.dataset.i;
      stars.forEach((s, i) => s.classList.toggle('on', i < n));
      sfx.pop();
      await wait(500);
      if (n < 5) {
        feel(cat, 'sus');
        msg.textContent = 'кажется, палец соскользнул';
        for (let i = n; i < 5; i++) { await wait(280); stars[i].classList.add('on', 'pk-hit'); sfx.pop(); }
        await wait(400);
      }
      feel(cat, 'win');
      msg.textContent = 'пять звёзд. котик счастлив';
      sfx.win();
      await wait(1600);
      done();
    }));
  });
}

// Финал: котик дорисовывает и дарит цветы, затем тихо гаснет свет
async function finale(root) {
  root.innerHTML = `${decor(8)}<div class="pk-load">${catImg('paint', 'pk-load-cat')}<p>котик рисует твой подарок</p><div class="pk-bar"><i></i></div><p class="pk-pct">0%</p></div>`;
  const bar = $('.pk-bar i', root), pct = $('.pk-pct', root), cat = $('.pk-load-cat', root);
  const set = (v) => { bar.style.width = v + '%'; pct.textContent = Math.round(v) + '%'; };
  for (let v = 0; v <= 99; v += rand(4, 11)) { set(Math.min(99, v)); await wait(rand(70, 160)); }
  set(99); await wait(900);
  pct.textContent = '99% · ещё чуть-чуть'; setCat(cat, 'drool'); await wait(1400);
  feel(cat, 'shock'); pct.textContent = 'ой, проснулся'; await wait(700);
  setCat(cat, 'paint');
  set(100); await wait(500);
  root.innerHTML = `${decor(14)}<div class="pk-gift">${catImg('flowers', 'pk-gift-cat')}<p class="pk-gift-text">это тебе</p></div>`;
  sfx.chime();
  await wait(2400);
  root.classList.add('pk-dark');
  await wait(1300);
}

export function runPrank({ onDone }) {
  const root = document.createElement('div');
  root.id = 'prank';
  document.body.appendChild(root);
  (async () => {
    const choice = await sceneIntro(root);
    if (choice === 'play') {
      await sceneCover(root);
      await sceneFeed(root);
      await sceneBow(root);
      await sceneCaptcha(root);
      await sceneCake(root);
      await sceneGenerator(root);
      markDone();
      await finale(root);
    }
    root.classList.add('pk-leave');
    onDone?.();
    setTimeout(() => root.remove(), 1600);
  })();
}
