// Розыгрыш перед настоящим подарком: нарочито кривая «нейросетевая» открытка-квест.
// Розовая, милая и очень корявая. После неё молча прилетает настоящий замок.

const $ = (s, el = document) => el.querySelector(s);
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// квест обязателен только в первый раз — потом его можно пропустить
const DONE_KEY = 'podarok:quest-done';
const wasDone = () => { try { return localStorage.getItem(DONE_KEY) === '1'; } catch { return false; } };
const markDone = () => { try { localStorage.setItem(DONE_KEY, '1'); } catch {} };

// ── Звуки «как из дешёвой открытки» ──
let ac = null;
function audio() {
  if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { ac = null; } }
  if (ac?.state === 'suspended') ac.resume();
  return ac;
}
function tone(freq, dur = 0.15, type = 'square', vol = 0.05, when = 0, slide = 0) {
  const a = audio(); if (!a) return;
  const t0 = a.currentTime + when, o = a.createOscillator(), g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(a.destination);
  o.start(t0); o.stop(t0 + dur + 0.03);
}
const sfx = {
  boing: () => tone(220, 0.35, 'sine', 0.12, 0, 500),
  pop: () => tone(880, 0.08, 'square', 0.04, 0, -500),
  nom: () => { tone(300, 0.08, 'square', 0.05); tone(240, 0.1, 'square', 0.05, 0.1); },
  bad: () => { tone(140, 0.25, 'sawtooth', 0.06); tone(110, 0.3, 'sawtooth', 0.05, 0.2); },
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.18, 'square', 0.04, i * 0.1)),
  whoosh: () => tone(900, 0.25, 'triangle', 0.05, 0, -700),
  purr: () => { for (let i = 0; i < 4; i++) tone(55 + Math.random() * 8, 0.09, 'sawtooth', 0.03, i * 0.1); },
  melody: () => [[523, 0], [523, 0.2], [587, 0.4], [523, 0.7], [698, 1.0], [660, 1.3], [523, 1.8], [523, 2.0], [587, 2.2], [523, 2.5], [784, 2.8], [698, 3.1]]
    .forEach(([f, w]) => tone(f * (Math.random() < 0.25 ? 1.06 : 1), 0.22, 'square', 0.03, w)),
};

// ── Кот «от нейросети»: милый, но с ошибками (глаза разные, два хвоста, шесть пальцев) ──
function catSVG({ mood = 'happy', fat = 0, cupid = false } = {}) {
  const fur = '#ffd6c9', line = '#e28a9b', belly = '#fff4f2';
  const w = 58 + fat * 6;
  const eyes = {
    scared: `<circle cx="80" cy="92" r="13" fill="#fff" stroke="#5a2a3a" stroke-width="3"/><circle cx="80" cy="94" r="4" fill="#5a2a3a"/>
      <circle cx="122" cy="90" r="17" fill="#fff" stroke="#5a2a3a" stroke-width="3"/><circle cx="124" cy="92" r="5" fill="#5a2a3a"/>`,
    sleep: `<path d="M70 94 q10 8 20 0" fill="none" stroke="#5a2a3a" stroke-width="3.5" stroke-linecap="round"/>
      <path d="M110 92 q12 9 24 -1" fill="none" stroke="#5a2a3a" stroke-width="3.5" stroke-linecap="round"/>`,
    love: `<path d="M80 100 l-10 -10 a6 6 0 0 1 10 -7 a6 6 0 0 1 10 7z" fill="#ff3d7f"/><path d="M122 100 l-12 -12 a7 7 0 0 1 12 -8 a7 7 0 0 1 12 8z" fill="#ff3d7f"/>`,
  }[mood] || `<ellipse cx="80" cy="92" rx="10" ry="13" fill="#5a2a3a"/><circle cx="83" cy="86" r="4" fill="#fff"/><circle cx="77" cy="97" r="1.8" fill="#fff"/>
      <ellipse cx="121" cy="91" rx="13" ry="12" fill="#5a2a3a"/><circle cx="125" cy="85" r="4.5" fill="#fff"/><circle cx="117" cy="96" r="2" fill="#fff"/>`;
  const mouth = {
    scared: `<ellipse cx="101" cy="122" rx="8" ry="11" fill="#b0304f"/>`,
    eat: `<ellipse cx="101" cy="121" rx="12" ry="9" fill="#b0304f"/>`,
    yuck: `<path d="M86 122 l6 -5 l6 5 l6 -5 l6 5 l6 -5" fill="none" stroke="#5a2a3a" stroke-width="3" stroke-linecap="round"/>`,
    sleep: `<path d="M94 118 q7 5 14 0" fill="none" stroke="#5a2a3a" stroke-width="3" stroke-linecap="round"/>`,
  }[mood] || `<path d="M88 116 q6 9 13 0 q7 10 14 -1" fill="none" stroke="#5a2a3a" stroke-width="3" stroke-linecap="round"/>`;
  const wings = cupid ? `
    <path d="M40 150 q-38 -30 -30 -66 q18 22 40 30 q-22 8 -10 36z" fill="#fff" stroke="#f3a5b8" stroke-width="2"/>
    <path d="M162 150 q40 -26 34 -64 q-18 20 -42 26 q22 10 8 38z" fill="#fff" stroke="#f3a5b8" stroke-width="2"/>
    <path d="M58 44 q42 -22 86 2" fill="none" stroke="#ffd34d" stroke-width="5" stroke-dasharray="4 3"/>` : '';
  const zzz = mood === 'sleep' ? `<text x="150" y="40" font-size="28" fill="#c2547a" font-family="Comic Sans MS, Comic Neue, cursive">z<tspan dy="-12" font-size="20">z</tspan><tspan dy="-10" font-size="14">z</tspan></text>` : '';
  return `<svg viewBox="0 0 200 240" class="cat" aria-hidden="true">
    ${wings}
    <path d="M150 200 q55 -10 38 -70" fill="none" stroke="${fur}" stroke-width="13" stroke-linecap="round"/>
    <path d="M150 200 q55 -10 38 -70" fill="none" stroke="${line}" stroke-width="2" stroke-dasharray="3 9"/>
    <path d="M156 206 q40 18 30 -24" fill="none" stroke="${fur}" stroke-width="9" stroke-linecap="round"/>
    <ellipse cx="100" cy="180" rx="${w}" ry="${50 + fat * 3}" fill="${fur}" stroke="${line}" stroke-width="3"/>
    <ellipse cx="100" cy="188" rx="${w * 0.55}" ry="32" fill="${belly}"/>
    <path d="M92 182 l-4 -4 a3 3 0 0 1 4 -3 a3 3 0 0 1 4 3z" fill="#ff8fab"/>
    <g fill="${fur}" stroke="${line}" stroke-width="3"><ellipse cx="70" cy="225" rx="20" ry="11"/><ellipse cx="132" cy="225" rx="20" ry="11"/></g>
    <g stroke="${line}" stroke-width="2">${[0, 1, 2, 3, 4, 5].map((i) => `<line x1="${117 + i * 5}" y1="219" x2="${117 + i * 5}" y2="232"/>`).join('')}</g>
    <path d="M52 66 l6 -46 l32 28z" fill="${fur}" stroke="${line}" stroke-width="3"/>
    <path d="M128 44 l30 -30 l4 56z" fill="${fur}" stroke="${line}" stroke-width="3"/>
    <path d="M60 58 l3 -26 l17 16z" fill="#ffadc2"/><path d="M136 46 l18 -18 l2 30z" fill="#ffadc2"/>
    <ellipse cx="100" cy="98" rx="58" ry="50" fill="${fur}" stroke="${line}" stroke-width="3"/>
    <path d="M86 52 q-6 -12 6 -14 q10 8 -6 14z" fill="#ff6f9c"/><path d="M92 50 q12 -10 18 0 q-8 8 -18 0z" fill="#ff6f9c"/>
    ${eyes}
    <path d="M96 106 l10 0 l-5 7z" fill="#ff7b9c"/>
    ${mouth}
    <g stroke="#7a4a5a" stroke-width="1.6" fill="none">
      <path d="M60 110 l-40 -8 M60 115 l-44 2 M62 120 l-38 12"/>
      <path d="M140 108 l46 -12 M141 113 l50 -2 M141 118 l44 8 M140 123 l40 16 M139 127 l30 22"/>
    </g>
    <ellipse cx="66" cy="116" rx="10" ry="6" fill="#ff8fab" opacity=".75"/><ellipse cx="138" cy="114" rx="12" ry="7" fill="#ff8fab" opacity=".75"/>
    ${zzz}
  </svg>`;
}

function bowSVG() {
  return `<svg viewBox="0 0 120 120" class="bow" aria-hidden="true">
    <path d="M14 100 Q60 -30 106 100" fill="none" stroke="#c2547a" stroke-width="7" stroke-linecap="round"/>
    <path class="string" d="M14 100 L60 100 L106 100" fill="none" stroke="#fff" stroke-width="2"/>
    <g class="nock"><line x1="60" y1="100" x2="60" y2="18" stroke="#ffd34d" stroke-width="4"/>
    <path d="M60 6 l-9 16 h18z" fill="#ff2d6f"/><path d="M60 100 l-8 10 M60 100 l8 10" stroke="#ff7aa8" stroke-width="4"/></g>
  </svg>`;
}

const SPARK = ['✨', '💖', '🌸', '💕', '🎀', '💗', '🩷'];
const sparkles = (n) => `<div class="pk-sparkles" aria-hidden="true">${Array.from({ length: n }, () => `<span style="left:${rand(0, 94)}%;top:${rand(0, 94)}%;animation-delay:${rand(0, 2)}s">${pick(SPARK)}</span>`).join('')}</div>`;
const WATER = '<p class="pk-water">ЛюбовьGPT v0.3 (пробная версия) • не является открыткой</p>';

function frame(root, { title, hint, step }) {
  root.innerHTML = `${sparkles(14)}
    <header class="pk-head">
      <p class="pk-step">шаг ${step}/5 ${'🩷'.repeat(step)}</p>
      <h2 class="pk-title">${title}</h2>
      ${hint ? `<p class="pk-hint">${hint}</p>` : ''}
    </header>
    <main class="pk-stage"></main>${WATER}`;
  return $('.pk-stage', root);
}
function floatText(stage, text, x, y, cls = '') {
  const el = document.createElement('div');
  el.className = 'pk-float ' + cls;
  el.textContent = text;
  el.style.left = x + 'px'; el.style.top = y + 'px';
  stage.appendChild(el);
  setTimeout(() => el.remove(), 1400);
}

// ── 0. Предложение пропустить: в первый раз — не получится ──
function sceneIntro(root) {
  return new Promise((done) => {
    const seen = wasDone();
    root.innerHTML = `${sparkles(16)}
      <div class="pk-modal">
        <p class="pk-modal-emoji">🎀🐱🎀</p>
        <p class="pk-modal-title">${seen ? 'Ты уже проходила квест 🙈' : 'Тут маленький квест 💗'}</p>
        <p class="pk-modal-sub">${seen ? 'Можно пропустить' : 'минуты три, честно'}</p>
        <div class="pk-modal-btns">
          <button class="pk-btn pk-go" type="button">${seen ? 'Пройти ещё раз' : 'Начать ✨'}</button>
          <button class="pk-skip" type="button">Пропустить</button>
        </div>
      </div>${WATER}`;
    const skip = $('.pk-skip', root);
    let tries = 0;
    $('.pk-go', root).addEventListener('click', () => { audio(); sfx.pop(); done('play'); });
    skip.addEventListener('click', () => {
      audio();
      if (seen) { done('skip'); return; }
      tries++;
      sfx.boing();
      if (tries === 1) skip.textContent = 'точно? 🥺';
      else if (tries === 2) skip.textContent = 'ну совсем точно?';
      else {
        skip.textContent = 'нельзя 😝';
        skip.classList.add('pk-fall');
        setTimeout(() => skip.remove(), 1300);
      }
    });
  });
}

// ── 1. Обложка с убегающей кнопкой ──
function sceneCover(root) {
  return new Promise((done) => {
    root.innerHTML = `${sparkles(24)}
      <div class="pk-cover">
        <p class="pk-wordart">С годовщиной</p>
        <p class="pk-wordart pk-wa2">любимая!!!11</p>
        <div class="pk-emoji-row">🌹💖🥰🎀💕</div>
        <p class="pk-poem">ты как солнце ☀️ ты как луна 🌙<br>ты как wi-fi 📶 ты мне нужна</p>
        <button class="pk-btn pk-run" type="button">🎁 открыть 🎁</button>
      </div>${WATER}`;
    const btn = $('.pk-run', root);
    const lines = ['ой 🙈', 'не поймаешь 😜', 'ладно 😅'];
    let dodges = 0;
    sfx.melody();
    const run = (e) => {
      if (dodges >= 3) return;
      e.preventDefault();
      const r = root.getBoundingClientRect(), b = btn.getBoundingClientRect();
      const x = rand(16, r.width - b.width - 16), y = rand(r.height * 0.15, r.height - b.height - 40);
      btn.style.position = 'absolute';
      btn.style.left = x + 'px'; btn.style.top = y + 'px';
      btn.style.transform = `rotate(${rand(-25, 25)}deg)`;
      floatText(root, lines[dodges], x + b.width / 2, y - 10);
      sfx.boing();
      dodges++;
      if (dodges === 3) btn.textContent = '🎁 ну жми 🎁';
    };
    btn.addEventListener('pointerdown', run);
    btn.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') run(e); });
    btn.addEventListener('click', () => { if (dodges >= 3) { sfx.win(); done(); } });
  });
}

// ── 2. Котик: лови еду, не лови гадость, потом погладь ──
const GOOD = ['🐟', '🍣', '🥛', '🍤', '🐟'];
const BAD = ['🥒', '🥦', '🧦'];
function sceneFeed(root) {
  return new Promise((done) => {
    const stage = frame(root, { step: 1, title: 'Покорми котика 😿', hint: 'води котика пальцем и лови 🐟 · 🥒 не лови' });
    stage.innerHTML = `
      <p class="pk-meter">сытость <b>0</b>/<i>6</i></p>
      <div class="pk-feedcat"><div class="pk-bubble">мяу 🥺</div><div class="pk-cat"></div></div>
      <div class="pk-pet" hidden><i></i><span>мурчание</span></div>`;
    const cat = $('.pk-feedcat', stage), catBox = $('.pk-cat', stage), bubble = $('.pk-bubble', stage);
    const meterB = $('.pk-meter b', stage), meterI = $('.pk-meter i', stage);
    const petBar = $('.pk-pet', stage), petFill = $('.pk-pet i', stage);
    let goal = 6, fed = 0, trolled = false, phase = 'catch', mood = 'happy', moodT = 0;
    let catX = stage.clientWidth / 2, targetX = catX, raf = 0, last = performance.now(), spawnT = 0.3, pet = 0, petHearts = 0;
    const foods = [];
    const draw = () => { catBox.innerHTML = catSVG({ mood, fat: fed }); };
    const setMood = (m, t = 0.6) => { mood = m; moodT = t; draw(); };
    draw();

    let lastP = null;
    const move = (e) => {
      const r = stage.getBoundingClientRect();
      if (phase === 'catch') targetX = Math.max(40, Math.min(r.width - 40, e.clientX - r.left));
      else if (phase === 'pet') {
        // гладим: движение пальцем по котику
        const c = catBox.getBoundingClientRect();
        if (e.clientX > c.left && e.clientX < c.right && e.clientY > c.top && e.clientY < c.bottom) {
          const d = lastP ? Math.hypot(e.clientX - lastP.x, e.clientY - lastP.y) : 0;
          pet = Math.min(1, pet + Math.min(d, 60) / 1400 + 0.004);
          if (pet * 12 > petHearts) { petHearts++; floatText(stage, pick(['💗', '💕', 'мрр', '🩷']), e.clientX - r.left, e.clientY - r.top - 20); sfx.purr(); }
        }
      }
      lastP = { x: e.clientX, y: e.clientY };
    };
    stage.addEventListener('pointermove', move);
    stage.addEventListener('pointerdown', move);

    function spawn() {
      const bad = fed >= 1 && Math.random() < 0.33;
      const el = document.createElement('div');
      el.className = 'pk-food';
      el.textContent = bad ? pick(BAD) : pick(GOOD);
      stage.appendChild(el);
      foods.push({ el, bad, x: rand(30, stage.clientWidth - 30), y: -40, v: rand(140, 210) + fed * 12, rot: rand(-200, 200) });
    }

    function tick(now) {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      const W = stage.clientWidth, H = stage.clientHeight;
      catX += (targetX - catX) * Math.min(1, dt * 9);
      cat.style.left = catX + 'px';
      cat.style.transform = `translateX(-50%) rotate(${(targetX - catX) * 0.08}deg)`;
      if (moodT > 0 && (moodT -= dt) <= 0 && phase === 'catch') { mood = 'happy'; draw(); }

      if (phase === 'catch') {
        if ((spawnT -= dt) <= 0) { spawn(); spawnT = rand(0.7, 1.1); }
        const catTop = H - catBox.clientHeight * 0.95;
        for (let i = foods.length - 1; i >= 0; i--) {
          const f = foods[i];
          f.y += f.v * dt;
          f.el.style.transform = `translate(${f.x}px, ${f.y}px) rotate(${f.rot * f.y / 300}deg)`;
          if (f.y > catTop && f.y < catTop + 50 && Math.abs(f.x - catX) < catBox.clientWidth * 0.42) {
            f.el.remove(); foods.splice(i, 1);
            if (f.bad) {
              fed = Math.max(0, fed - 1);
              setMood(f.el.textContent === '🥒' ? 'scared' : 'yuck', 1.1);
              bubble.textContent = f.el.textContent === '🥒' ? 'ОГУРЕЦ 😱' : 'фу 🤢';
              cat.classList.remove('pk-jump'); void cat.offsetWidth; cat.classList.add('pk-jump');
              sfx.bad();
            } else {
              fed++;
              setMood('eat', 0.4);
              bubble.textContent = pick(['ням 😋', 'вкусна', 'ещё!!', 'мрр 💗']);
              floatText(stage, '💗', catX, catTop - 10);
              sfx.nom();
            }
            meterB.textContent = fed;
            // троллинг: на «почти всё» котик поднимает планку
            if (fed === goal - 1 && !trolled) {
              trolled = true; goal = 7;
              setTimeout(() => { meterI.textContent = '7'; meterI.classList.add('pk-shake'); bubble.textContent = 'я передумал. 7 😼'; sfx.boing(); }, 500);
            }
            if (fed >= goal) startPet();
          } else if (f.y > H + 40) { f.el.remove(); foods.splice(i, 1); }
        }
      }
      if (phase === 'pet') {
        petFill.style.width = (pet * 100) + '%';
        if (pet >= 1) {
          phase = 'end';
          setMood('sleep');
          bubble.textContent = 'zzz…';
          sfx.win();
          setTimeout(() => { setMood('love'); bubble.textContent = 'я стал КУПИДОНОМ 💘'; }, 1400);
          setTimeout(() => { cancelAnimationFrame(raf); done(); }, 2900);
        }
      }
      raf = requestAnimationFrame(tick);
    }
    function startPet() {
      phase = 'pet';
      foods.forEach((f) => f.el.remove()); foods.length = 0;
      targetX = stage.clientWidth / 2;
      setMood('love');
      bubble.textContent = 'погладь меня 🫳';
      $('.pk-hint', root).textContent = 'гладь котика пальцем, пока не замурчит';
      petBar.hidden = false;
      sfx.win();
    }
    raf = requestAnimationFrame(tick);
  });
}

// ── 3. Лук Купидона ──
function sceneBow(root) {
  return new Promise((done) => {
    const stage = frame(root, { step: 2, title: 'Помоги Купидону 🏹', hint: 'зажми — натяни, отпусти — стреляй · 3 попадания' });
    stage.innerHTML = `
      <div class="pk-target">💖</div>
      <p class="pk-score">попаданий <b>0</b>/3</p>
      <div class="pk-archer"><div class="pk-cat pk-cat-small">${catSVG({ cupid: true })}</div>${bowSVG()}</div>
      <div class="pk-power"><i></i><span>сила любви</span></div>`;
    const target = $('.pk-target', stage), score = $('.pk-score b', stage), power = $('.pk-power i', stage);
    const bow = $('.bow', stage), string = $('.string', stage), nock = $('.nock', stage);
    let hits = 0, missed = 0, pull = 0, pulling = false, tx = 0.5, dir = 1, raf = 0, last = performance.now(), dodgeT = 0;
    const misses = ['мимо 😭', 'почти!!', 'ай', 'промах.exe', 'целься 🙃'];
    function tick(now) {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      tx += dir * (0.28 + hits * 0.12) * dt;
      if (tx > 0.86) { tx = 0.86; dir = -1; } if (tx < 0.14) { tx = 0.14; dir = 1; }
      dodgeT -= dt;
      target.style.left = (tx * 100) + '%';
      target.style.transform = `translate(-50%, ${Math.sin(now / 180) * 10}px) rotate(${Math.sin(now / 300) * 20}deg)`;
      if (pulling) pull = Math.min(1, pull + dt * 1.7);
      power.style.width = (pull * 100) + '%';
      string.setAttribute('d', `M14 100 L60 ${100 + pull * 14} L106 100`);
      nock.setAttribute('transform', `translate(0 ${pull * 14})`);
      raf = requestAnimationFrame(tick);
    }
    raf = requestAnimationFrame(tick);
    const down = (e) => { e.preventDefault(); pulling = true; pull = 0; audio(); };
    const up = () => { if (!pulling) return; pulling = false; shoot(pull); pull = 0; };
    stage.addEventListener('pointerdown', down);
    addEventListener('pointerup', up);
    function shoot(p) {
      sfx.whoosh();
      const s = stage.getBoundingClientRect(), b = bow.getBoundingClientRect();
      const arrow = document.createElement('div');
      arrow.className = 'pk-arrow';
      arrow.textContent = '➶';
      const x0 = b.left - s.left + b.width / 2, y0 = b.top - s.top;
      arrow.style.left = x0 + 'px'; arrow.style.top = y0 + 'px';
      stage.appendChild(arrow);
      const tRect = target.getBoundingClientRect();
      const ty = tRect.top - s.top + tRect.height / 2;
      const strong = p > 0.35;
      const flight = strong ? 330 : 700;
      const endY = strong ? ty : y0 - 90;
      const drift = strong ? 0 : rand(-60, 60);
      arrow.animate([
        { transform: 'translate(-50%,0) rotate(-45deg)' },
        { transform: `translate(calc(-50% + ${drift}px), ${endY - y0}px) rotate(${strong ? -45 : 120}deg)` },
      ], { duration: flight, easing: strong ? 'cubic-bezier(.2,.7,.4,1)' : 'ease-in', fill: 'forwards' });
      setTimeout(() => {
        const t2 = target.getBoundingClientRect();
        const mercy = missed >= 4; // после промахов сердечко «жалеет» и подставляется
        const hitX = mercy || Math.abs((t2.left + t2.width / 2) - (s.left + x0)) < t2.width * 0.9;
        const dodge = !mercy && hitX && strong && hits < 2 && Math.random() < 0.25 && dodgeT <= 0;
        if (strong && hitX && !dodge) {
          hits++; missed = 0;
          score.textContent = hits;
          target.classList.remove('pk-hit'); void target.offsetWidth; target.classList.add('pk-hit');
          floatText(stage, mercy ? 'сжалилось 🥺' : pick(['попал 💘', 'в сердце!', 'вау 😍']), t2.left - s.left + t2.width / 2, t2.top - s.top, 'pk-good');
          sfx.win();
          arrow.remove();
          if (hits >= 3) {
            cancelAnimationFrame(raf);
            removeEventListener('pointerup', up);
            target.textContent = '💥';
            for (let i = 0; i < 14; i++) floatText(stage, pick(['💖', '💕', '💘', '✨']), t2.left - s.left + rand(-60, 60), t2.top - s.top + rand(-40, 60));
            setTimeout(done, 1500);
          }
        } else {
          if (strong) missed++;
          if (dodge) { dodgeT = 2; tx += dir * 0.18; }
          floatText(stage, dodge ? 'увернулось 😜' : strong ? pick(misses) : 'слабенько 🥲', s.width / 2, s.height * 0.45, 'pk-bad');
          sfx.bad();
          arrow.style.opacity = '.4';
          setTimeout(() => arrow.remove(), 600);
        }
      }, flight);
    }
  });
}

// ── 4. Капча ──
function sceneCaptcha(root) {
  return new Promise((done) => {
    const stage = frame(root, { step: 3, title: 'Вы не робот? 🤖', hint: 'выберите всё, где есть любовь 💕' });
    const cells = ['🐱', '🍕', '💖', '🧦', '😻', '🥔', '🌹', '🐟', '💌'];
    stage.innerHTML = `<div class="pk-captcha">${cells.map((c, i) => `<button type="button" class="pk-cell" data-i="${i}">${c}</button>`).join('')}</div>
      <label class="pk-robot"><input type="checkbox"> я не робот</label>
      <button class="pk-btn pk-ok" type="button">готово</button>
      <p class="pk-verdict"></p>`;
    let tries = 0;
    stage.querySelectorAll('.pk-cell').forEach((b) => b.addEventListener('click', () => { b.classList.toggle('on'); sfx.pop(); }));
    const robot = $('.pk-robot input', stage);
    robot.addEventListener('change', () => {
      sfx.pop();
      if (robot.checked && tries === 0) setTimeout(() => { robot.checked = false; $('.pk-verdict', stage).textContent = 'слишком быстро. подозрительно 🤨'; }, 500);
    });
    $('.pk-ok', stage).addEventListener('click', () => {
      tries++;
      const v = $('.pk-verdict', stage);
      if (tries === 1) {
        v.textContent = '❌ неверно. любовь везде 🥺 даже в картошке';
        sfx.bad();
        stage.querySelectorAll('.pk-cell').forEach((b, i) => setTimeout(() => { b.classList.add('on'); sfx.pop(); }, 150 * i));
      } else {
        v.textContent = '✅ вы не робот. наверное';
        sfx.win();
        setTimeout(done, 1200);
      }
    });
  });
}

// ── 5. Торт с «волшебными» свечами ──
function sceneCake(root) {
  return new Promise((done) => {
    const stage = frame(root, { step: 4, title: 'Задуй свечки 🎂', hint: 'тыкай на огоньки' });
    const N = 6, trick = new Set([1, 4]);
    stage.innerHTML = `<div class="pk-cake">
        <div class="pk-candles">${Array.from({ length: N }, (_, i) => `<button type="button" class="pk-candle" data-i="${i}" style="--h:${rand(46, 74)}px;--r:${rand(-14, 14)}deg"><i></i></button>`).join('')}</div>
        <div class="pk-cake-body"><span>с годовщиной!!</span></div>
        <div class="pk-cake-body pk-cake-low"><span>🍓 🍓 🍓 🍓</span></div>
      </div>
      <p class="pk-verdict"></p>`;
    const candles = [...stage.querySelectorAll('.pk-candle')];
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
          $('.pk-verdict', stage).textContent = pick(['свеча волшебная 🪄', 'хихи 🔥', 'не так быстро 😏']);
        }, 1100);
      }
      if (candles.every((x) => x.classList.contains('out'))) {
        finished = true;
        $('.pk-verdict', stage).textContent = '🎉 загадай желание (отправлено на сервер)';
        sfx.win();
        setTimeout(done, 1700);
      }
    }));
  });
}

// ── 6. Генератор комплиментов и оценка открытки ──
const COMPLIMENTS = [
  'Твои глаза как два красивых JPEG-файла 👀',
  'Ты прекраснее 4К на телевизоре 📺',
  'Без тебя я как зарядка на 1% 🔋',
  'Ты красивая как котик, но человек 🐱',
  'Люблю тебя больше, чем нейросеть любит слово «безусловно» 🤖',
  'Ты моя любимая ошибка 404 💔➡️💖',
];
function sceneGenerator(root) {
  return new Promise((done) => {
    const stage = frame(root, { step: 5, title: 'Комплимент ✨', hint: 'нажми 3 раза' });
    stage.innerHTML = `<div class="pk-gen"><p class="pk-out">…</p><button class="pk-btn pk-gen-btn" type="button">✨ сгенерировать ✨</button><p class="pk-count">0/3</p></div>`;
    const out = $('.pk-out', stage), btn = $('.pk-gen-btn', stage), count = $('.pk-count', stage);
    const pool = [...COMPLIMENTS].sort(() => Math.random() - 0.5);
    let n = 0, typing = false;
    btn.addEventListener('click', async () => {
      if (typing || n >= 3) return;
      typing = true;
      out.textContent = '';
      for (const ch of pool[n]) { out.textContent += ch; if (Math.random() < 0.3) tone(rand(600, 1200), 0.03, 'square', 0.02); await wait(rand(18, 55)); }
      n++;
      count.textContent = `${n}/3`;
      typing = false;
      if (n === 3) setTimeout(() => rate(root).then(done), 1300);
    });
  });
}

// оценка: любые звёзды превращаются в пять
function rate(root) {
  return new Promise((done) => {
    root.innerHTML = `${sparkles(12)}<div class="pk-modal">
        <p class="pk-modal-title">Оцените открытку</p>
        <div class="pk-stars">${[1, 2, 3, 4, 5].map((i) => `<button type="button" data-i="${i}">☆</button>`).join('')}</div>
        <p class="pk-modal-sub pk-rate-msg"> </p>
      </div>${WATER}`;
    const stars = [...root.querySelectorAll('.pk-stars button')];
    const msg = $('.pk-rate-msg', root);
    let answered = false;
    stars.forEach((b) => b.addEventListener('click', async () => {
      if (answered) return;
      answered = true;
      const n = +b.dataset.i;
      stars.forEach((s, i) => { s.textContent = i < n ? '★' : '☆'; });
      sfx.pop();
      await wait(500);
      if (n < 5) {
        msg.textContent = 'кажется, вы промахнулись 🙂';
        for (let i = n; i < 5; i++) { await wait(260); stars[i].textContent = '★'; stars[i].classList.add('pk-hit'); sfx.pop(); }
        await wait(400);
      }
      msg.textContent = 'спасибо за 5 звёзд!! ⭐⭐⭐⭐⭐';
      sfx.win();
      await wait(1500);
      done();
    }));
  });
}

// «Генерация идеальной открытки» → зависание → глитч → трещины → тишина
async function finale(root) {
  root.innerHTML = `${sparkles(8)}<div class="pk-load"><p>генерирую идеальную открытку…</p><div class="pk-bar"><i></i></div><p class="pk-pct">0%</p></div>`;
  const bar = $('.pk-bar i', root), pct = $('.pk-pct', root);
  const set = (v) => { bar.style.width = v + '%'; pct.textContent = Math.round(v) + '%'; };
  for (let v = 0; v <= 99; v += rand(3, 10)) { set(Math.min(99, v)); await wait(rand(60, 170)); }
  set(99); await wait(1100);
  pct.textContent = '99% · осталось 3 часа'; await wait(1300);
  set(12); pct.textContent = '12% 🙃'; sfx.bad(); await wait(900);
  for (let v = 12; v <= 100; v += 11) { set(Math.min(100, v)); await wait(70); }
  set(100);
  root.classList.add('pk-glitch');
  sfx.bad();
  await wait(1100);
  root.classList.remove('pk-glitch');
  root.innerHTML = `<svg class="pk-crack" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <path d="M50 46 L38 0 M50 46 L100 30 M50 46 L86 100 M50 46 L0 64 M50 46 L58 0 M50 46 L18 100 M50 46 L100 74 M50 46 L0 20"/></svg>`;
  tone(1200, 0.4, 'triangle', 0.05, 0, -900);
  await wait(900);
  root.classList.add('pk-dark');
  await wait(1500);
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
