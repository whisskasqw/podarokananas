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
const CATS = ['angry', 'drool', 'eyes', 'flowers', 'grin', 'happy', 'love', 'ok', 'paint', 'shock', 'sus', 'thumb', 'tongue', 'yay', 'yippee'];
const catSrc = (name) => `assets/cat/${name}.webp`;
CATS.forEach((n) => { const im = new Image(); im.src = catSrc(n); });
const catImg = (name, cls = '') => `<img class="pk-catimg ${cls}" src="${catSrc(name)}" data-cat="${name}" alt="" draggable="false">`;
function setCat(img, name) {
  if (!img || img.dataset.cat === name) return;
  img.dataset.cat = name;
  img.src = catSrc(name);
  img.classList.remove('pk-pop'); void img.offsetWidth; img.classList.add('pk-pop');
}

// ── Дудл-иконки в том же стиле, что и кот: чёрный контур, мягкая заливка ──
const S = 'stroke="#2b1a22" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"';
const ICON = {
  heart: `<svg viewBox="0 0 24 24"><path d="M12 20s-7.5-4.6-9-9.2C2 7.4 4.2 4.6 7.3 4.8 9.4 5 11 6.6 12 8c1-1.4 2.6-3 4.7-3.2 3.1-.2 5.3 2.6 4.3 6C19.5 15.4 12 20 12 20z" fill="#ff9ec0" ${S}/></svg>`,
  spark: `<svg viewBox="0 0 24 24"><path d="M12 3c.6 4.6 2.4 6.4 7 7-4.6.6-6.4 2.4-7 7-.6-4.6-2.4-6.4-7-7 4.6-.6 6.4-2.4 7-7z" fill="#fff3a6" ${S}/></svg>`,
  fish: `<svg viewBox="0 0 48 32"><path d="M6 16c6-9 18-11 28-4l8-6v20l-8-6C24 27 12 25 6 16z" fill="#bfe3ff" ${S}/><circle cx="14" cy="14" r="1.8" fill="#2b1a22"/><path d="M20 10c2 4 2 8 0 12" fill="none" ${S}/></svg>`,
  milk: `<svg viewBox="0 0 32 44"><path d="M8 12l4-7h8l4 7v28H8z" fill="#fff" ${S}/><path d="M12 5h8v-2h-8z" fill="#ff9ec0" ${S}/><path d="M8 22h16v10H8z" fill="#ffd1e1" ${S}/><path d="M13 27l3-2 3 2" fill="none" ${S}/></svg>`,
  shrimp: `<svg viewBox="0 0 44 36"><path d="M34 8C22 4 8 10 8 22c0 6 6 9 12 7 3-1 3-5 0-6-3-1-4-4-2-7 3-4 10-4 16-3z" fill="#ffb59e" ${S}/><path d="M34 8l6-4M34 8l7 2" fill="none" ${S}/><circle cx="30" cy="10" r="1.5" fill="#2b1a22"/></svg>`,
  cucumber: `<svg viewBox="0 0 48 28"><rect x="4" y="6" width="40" height="16" rx="8" fill="#9ad67a" ${S}/><g fill="#2b1a22"><circle cx="14" cy="12" r="1.2"/><circle cx="22" cy="16" r="1.2"/><circle cx="30" cy="11" r="1.2"/><circle cx="36" cy="16" r="1.2"/></g></svg>`,
  sock: `<svg viewBox="0 0 34 44"><path d="M10 3h14v22c0 8-4 15-12 15-6 0-8-6-4-9 4-3 2-6 2-10z" fill="#d9c8ff" ${S}/><path d="M10 9h14M10 15h14" fill="none" ${S}/></svg>`,
  broccoli: `<svg viewBox="0 0 40 44"><path d="M16 26l-2 14h12l-2-14" fill="#b9e59a" ${S}/><path d="M10 26c-6 0-8-8-3-11 0-6 7-9 11-6 4-4 12-2 12 4 6 1 7 10 0 13z" fill="#6fbf5a" ${S}/></svg>`,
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

function frame(root, { title, hint, step }) {
  root.innerHTML = `${decor(10)}
    <header class="pk-head">
      <div class="pk-steps">${[1, 2, 3, 4, 5].map((i) => `<i class="${i < step ? 'done' : i === step ? 'now' : ''}"></i>`).join('')}</div>
      <h2 class="pk-title">${title}</h2>
      ${hint ? `<p class="pk-hint">${hint}</p>` : ''}
    </header>
    <main class="pk-stage"></main>`;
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
        ${catImg('eyes', 'pk-modal-cat')}
        <p class="pk-modal-title">${seen ? 'Ты уже проходила квест' : 'Пройдёшь маленький квест?'}</p>
        <p class="pk-modal-sub">${seen ? 'можно сразу к подарку' : 'пять шагов, минуты три'}</p>
        <div class="pk-modal-btns">
          <button class="pk-btn pk-go" type="button">${seen ? 'Пройти ещё раз' : 'Начать'}</button>
          <button class="pk-skip" type="button">Пропустить</button>
        </div>
      </div>`;
    const skip = $('.pk-skip', root), cat = $('.pk-modal-cat', root), sub = $('.pk-modal-sub', root);
    let tries = 0;
    $('.pk-go', root).addEventListener('click', () => { audio(); sfx.pop(); setCat(cat, 'yay'); setTimeout(() => done('play'), 350); });
    skip.addEventListener('click', () => {
      audio();
      if (seen) { done('skip'); return; }
      tries++;
      sfx.boing();
      if (tries === 1) { skip.textContent = 'точно?'; setCat(cat, 'sus'); sub.textContent = 'котик смотрит с подозрением'; }
      else if (tries === 2) { skip.textContent = 'совсем-совсем точно?'; setCat(cat, 'angry'); sub.textContent = 'котик возмущён'; }
      else {
        skip.textContent = 'нельзя';
        setCat(cat, 'tongue');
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
        ${catImg('yay', 'pk-cover-cat')}
        <p class="pk-kicker">для самой любимой</p>
        <h1 class="pk-big">С годовщиной</h1>
        <p class="pk-note">поймай кнопку, и начнём</p>
        <button class="pk-btn pk-run" type="button">Открыть</button>
      </div>`;
    const btn = $('.pk-run', root), cat = $('.pk-cover-cat', root), note = $('.pk-note', root);
    const lines = ['ой', 'не поймаешь', 'хи-хи', 'мимо', 'быстрее!', 'устала?', 'ещё разок', 'почти', 'ладно, ладно'];
    const moods = ['grin', 'tongue', 'grin', 'sus', 'tongue', 'grin', 'sus', 'tongue', 'thumb'];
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
      setCat(cat, moods[dodges]);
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
    btn.addEventListener('click', () => { if (dodges >= DODGES) { sfx.win(); setCat(cat, 'yippee'); setTimeout(done, 500); } });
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
      <div class="pk-feedcat"><div class="pk-bubble">мяу?</div>${catImg('eyes', 'pk-feed-img')}</div>
      <div class="pk-pet" hidden><span>мурчание</span><div class="pk-bar"><i></i></div></div>`;
    const cat = $('.pk-feedcat', stage), img = $('.pk-feed-img', stage), bubble = $('.pk-bubble', stage);
    const meterFill = $('.pk-meter .pk-bar i', stage), meterB = $('.pk-meter b', stage);
    const petBar = $('.pk-pet', stage), petFill = $('.pk-pet .pk-bar i', stage);
    let goal = 9, fed = 0, trolled = false, phase = 'catch', moodT = 0;
    let catX = stage.clientWidth / 2, targetX = catX, raf = 0, last = performance.now(), spawnT = 0.4, pet = 0, petHearts = 0, lastP = null;
    const foods = [];
    const mood = (name, t = 0.6) => { setCat(img, name); moodT = t; };
    const say = (t) => { bubble.textContent = t; bubble.classList.remove('pk-pop'); void bubble.offsetWidth; bubble.classList.add('pk-pop'); };
    const showMeter = () => { meterB.innerHTML = `${fed}/<em>${goal}</em>`; meterFill.style.width = (fed / goal * 100) + '%'; };

    const move = (e) => {
      const r = stage.getBoundingClientRect();
      if (phase === 'catch') targetX = Math.max(44, Math.min(r.width - 44, e.clientX - r.left));
      else if (phase === 'pet') {
        const c = img.getBoundingClientRect();
        if (e.clientX > c.left && e.clientX < c.right && e.clientY > c.top && e.clientY < c.bottom) {
          const d = lastP ? Math.hypot(e.clientX - lastP.x, e.clientY - lastP.y) : 0;
          pet = Math.min(1, pet + Math.min(d, 60) / 1600 + 0.003);
          if (pet * 14 > petHearts) { petHearts++; floatHeart(stage, e.clientX - r.left, e.clientY - r.top - 20); sfx.purr(); }
          if (pet > 0.15) setCat(img, 'happy');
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
      if (moodT > 0 && (moodT -= dt) <= 0 && phase === 'catch') setCat(img, 'eyes');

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
              mood('tongue', 0.45);
              say(pick(['ням', 'вкусно', 'ещё!', 'мрр']));
              floatHeart(stage, catX, mouthY - 10);
              sfx.nom();
            }
            showMeter();
            // на «почти всё» котик нагло поднимает планку
            if (fed === goal - 1 && !trolled) {
              trolled = true; goal = 11;
              setTimeout(() => { showMeter(); meterB.classList.add('pk-shake'); mood('grin', 1.6); say('я передумал. одиннадцать'); sfx.boing(); }, 450);
            }
            if (fed >= goal) startPet();
          } else if (f.y > H + 50) { f.el.remove(); foods.splice(i, 1); }
        }
      }
      if (phase === 'pet') {
        petFill.style.width = (pet * 100) + '%';
        if (pet >= 1) {
          phase = 'end';
          setCat(img, 'drool');
          say('хр-р-р…');
          sfx.win();
          setTimeout(() => { setCat(img, 'love'); say('спасибо!'); }, 1500);
          setTimeout(() => { cancelAnimationFrame(raf); done(); }, 2900);
        }
      }
      raf = requestAnimationFrame(tick);
    }
    function startPet() {
      phase = 'pet';
      foods.forEach((f) => f.el.remove()); foods.length = 0;
      targetX = stage.clientWidth / 2;
      setCat(img, 'love');
      say('а теперь погладь');
      $('.pk-hint', root).textContent = 'гладь котика пальцем, пока не замурчит';
      $('.pk-meter', stage).hidden = true;
      petBar.hidden = false;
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
    stage.addEventListener('pointerdown', (e) => { e.preventDefault(); audio(); aiming = true; aimAt(e); setCat(archer, 'sus'); });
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
      if (moodT > 0 && (moodT -= dt) <= 0) setCat(archer, 'sus');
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
          setCat(archer, 'shock'); moodT = 1;
        }
        if (dist < hitR) {
          a.el.remove(); arrows.splice(i, 1);
          scoreI[hits].classList.add('on');
          hits++;
          target.classList.remove('pk-hit'); void target.offsetWidth; target.classList.add('pk-hit');
          floatText(stage, mercy ? 'сердце сжалилось' : pick(['попала!', 'в самое сердце', 'ура']), tx, ty - 34, 'pk-good');
          missed = 0;
          setCat(archer, 'yippee'); moodT = 1.2;
          sfx.win();
          if (hits >= 3) {
            cancelAnimationFrame(raf);
            removeEventListener('pointerup', release);
            aimPath.setAttribute('d', '');
            target.classList.add('pk-burst');
            for (let k = 0; k < 12; k++) floatHeart(stage, tx + rand(-70, 70), ty + rand(-40, 60));
            setCat(archer, 'yay');
            setTimeout(done, 1600);
            return;
          }
        } else if (a.y > H + 40 || a.x < -60 || a.x > W + 60 || a.y < -260) {
          a.el.remove(); arrows.splice(i, 1);
          missed++;
          floatText(stage, pick(misses), W / 2, H * 0.5, 'pk-bad');
          setCat(archer, 'angry'); moodT = 0.9;
          sfx.bad();
        }
      }
      raf = requestAnimationFrame(tick);
    }
    raf = requestAnimationFrame(tick);
  });
}

// ── 4. Капча — как настоящая, только наша ──
function sceneCaptcha(root) {
  return new Promise((done) => {
    const stage = frame(root, { step: 3, title: 'Проверка', hint: '' });
    const cells = [catImg('happy'), icon('potato'), catImg('love'), icon('sock'), catImg('tongue'), icon('rose'), catImg('ok'), icon('fish'), icon('letter')];
    stage.innerHTML = `
      <div class="pk-card pk-cap">
        <div class="pk-cap-head"><small>выберите все картинки, где есть</small><b>любовь</b></div>
        <div class="pk-captcha">${cells.map((c, i) => `<button type="button" class="pk-cell" data-i="${i}">${c}<span class="pk-tick"></span></button>`).join('')}</div>
        <div class="pk-cap-foot"><button class="pk-btn pk-btn-sm pk-ok" type="button">Готово</button></div>
      </div>
      <label class="pk-card pk-robot"><input type="checkbox"><span>я не робот</span>${catImg('sus', 'pk-robot-cat')}</label>
      <p class="pk-verdict"></p>`;
    let tries = 0;
    const verdict = $('.pk-verdict', stage), robotCat = $('.pk-robot-cat', stage);
    stage.querySelectorAll('.pk-cell').forEach((b) => b.addEventListener('click', () => { b.classList.toggle('on'); sfx.pop(); }));
    const robot = $('.pk-robot input', stage);
    robot.addEventListener('change', () => {
      sfx.pop();
      if (robot.checked && tries === 0) setTimeout(() => { robot.checked = false; verdict.textContent = 'слишком быстро. подозрительно'; setCat(robotCat, 'sus'); }, 500);
      else if (robot.checked) setCat(robotCat, 'ok');
    });
    $('.pk-ok', stage).addEventListener('click', () => {
      tries++;
      if (tries === 1) {
        verdict.textContent = 'не совсем: любовь есть на каждой картинке. даже на картошке';
        $('.pk-cap', stage).classList.add('pk-cap-err');
        setCat(robotCat, 'angry');
        sfx.bad();
        stage.querySelectorAll('.pk-cell').forEach((b, i) => setTimeout(() => { b.classList.add('on'); sfx.pop(); }, 140 * i));
      } else {
        $('.pk-cap', stage).classList.remove('pk-cap-err');
        robot.checked = true;
        setCat(robotCat, 'thumb');
        verdict.textContent = 'проверка пройдена';
        sfx.win();
        setTimeout(done, 1300);
      }
    });
  });
}

// ── 5. Торт со свечами, две из которых упрямые ──
function sceneCake(root) {
  return new Promise((done) => {
    const stage = frame(root, { step: 4, title: 'Задуй свечи', hint: 'нажимай на огоньки — все должны погаснуть' });
    const N = 6, trick = new Set([1, 4]);
    stage.innerHTML = `<div class="pk-cake">
        <div class="pk-candles">${Array.from({ length: N }, (_, i) => `<button type="button" class="pk-candle" data-i="${i}" style="--h:${rand(48, 70)}px;--r:${rand(-9, 9)}deg"><i></i></button>`).join('')}</div>
        <div class="pk-cake-top"><span>с годовщиной</span></div>
        <div class="pk-cake-low"></div>
        ${catImg('drool', 'pk-cake-cat')}
      </div>
      <p class="pk-verdict"></p>`;
    const candles = [...stage.querySelectorAll('.pk-candle')], cat = $('.pk-cake-cat', stage), verdict = $('.pk-verdict', stage);
    let relights = 0, finished = false;
    candles.forEach((c) => c.addEventListener('click', () => {
      if (finished || c.classList.contains('out')) return;
      c.classList.add('out');
      sfx.pop();
      if (trick.has(+c.dataset.i) && relights < 4) {
        setTimeout(() => {
          if (finished) return;
          relights++;
          c.classList.remove('out');
          sfx.boing();
          setCat(cat, 'grin');
          verdict.textContent = pick(['эта свеча упрямая', 'снова горит', 'не так быстро']);
        }, 1100);
      }
      if (candles.every((x) => x.classList.contains('out'))) {
        finished = true;
        setCat(cat, 'yippee');
        verdict.textContent = 'загадай желание';
        sfx.win();
        setTimeout(done, 1800);
      }
    }));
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
    const stage = frame(root, { step: 5, title: 'Котик пишет тебе', hint: 'нажми три раза' });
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
      setCat(cat, n === 3 ? 'love' : 'ok');
      typing = false;
      btn.textContent = n < 3 ? 'Ещё' : 'Дальше';
    });
  });
}

// оценка: любые звёзды дорастают до пяти
function rate(root) {
  return new Promise((done) => {
    root.innerHTML = `${decor(10)}<div class="pk-card pk-modal">
        ${catImg('eyes', 'pk-modal-cat')}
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
        setCat(cat, 'sus');
        msg.textContent = 'кажется, палец соскользнул';
        for (let i = n; i < 5; i++) { await wait(280); stars[i].classList.add('on', 'pk-hit'); sfx.pop(); }
        await wait(400);
      }
      setCat(cat, 'yippee');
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
  setCat(cat, 'shock'); pct.textContent = 'ой, проснулся'; await wait(700);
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
