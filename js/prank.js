// Розыгрыш перед настоящим подарком: нарочито ужасная «нейросетевая» открытка-квест.
// Кривые анимации, смайлики, Comic Sans и котики, нарисованные «очень плохой моделью».
// В конце — «Шутка!», и прилетает настоящий замок.

const $ = (s, el = document) => el.querySelector(s);
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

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
  pop: () => tone(880, 0.08, 'square', 0.05, 0, -500),
  nom: () => { tone(300, 0.08, 'square', 0.06); tone(240, 0.1, 'square', 0.06, 0.1); },
  bad: () => { tone(140, 0.25, 'sawtooth', 0.07); tone(110, 0.3, 'sawtooth', 0.06, 0.2); },
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.18, 'square', 0.045, i * 0.1)),
  whoosh: () => tone(900, 0.25, 'triangle', 0.05, 0, -700),
  // «музыкальная открытка»: фальшивая мелодия на квадратной волне
  melody: () => [[523, 0], [523, 0.2], [587, 0.4], [523, 0.7], [698, 1.0], [660, 1.3], [523, 1.8], [523, 2.0], [587, 2.2], [523, 2.5], [784, 2.8], [698, 3.1]]
    .forEach(([f, w]) => tone(f * (Math.random() < 0.25 ? 1.06 : 1), 0.22, 'square', 0.035, w)),
};

// ── Кот, нарисованный «нейросетью»: милый, но с ошибками (глаза разные, лишний хвост, шесть пальцев) ──
function catSVG({ mood = 'happy', fat = 0, cupid = false, tint = '#f4a64a' } = {}) {
  const w = 60 + fat * 9;
  const eyes = mood === 'scared'
    ? `<circle cx="80" cy="92" r="13" fill="#fff" stroke="#222" stroke-width="3"/><circle cx="80" cy="94" r="4"/>
       <circle cx="122" cy="90" r="17" fill="#fff" stroke="#222" stroke-width="3"/><circle cx="124" cy="92" r="5"/>`
    : `<ellipse cx="80" cy="92" rx="9" ry="12" fill="#2b2b2b"/><circle cx="83" cy="87" r="3.5" fill="#fff"/>
       <ellipse cx="121" cy="91" rx="12" ry="11" fill="#2b2b2b"/><circle cx="125" cy="86" r="4" fill="#fff"/><circle cx="117" cy="95" r="2" fill="#fff"/>`;
  const mouth = mood === 'scared'
    ? `<ellipse cx="101" cy="122" rx="8" ry="11" fill="#7a1c2c"/>`
    : mood === 'eat'
      ? `<ellipse cx="101" cy="121" rx="12" ry="9" fill="#7a1c2c"/>`
      : `<path d="M88 116 q6 9 13 0 q7 10 14 -1" fill="none" stroke="#2b2b2b" stroke-width="3" stroke-linecap="round"/>`;
  const bow = cupid ? `
    <g class="cat-wings"><path d="M40 150 q-38 -30 -30 -66 q18 22 40 30 q-22 8 -10 36z" fill="#fff" stroke="#bbb" stroke-width="2"/>
    <path d="M162 150 q40 -26 34 -64 q-18 20 -42 26 q22 10 8 38z" fill="#fff" stroke="#bbb" stroke-width="2"/></g>
    <path d="M58 44 q42 -22 86 2" fill="none" stroke="#ffd34d" stroke-width="5" stroke-dasharray="4 3"/>` : '';
  return `<svg viewBox="0 0 200 240" class="cat" aria-hidden="true">
    ${bow}
    <path d="M150 200 q55 -10 38 -70" fill="none" stroke="${tint}" stroke-width="12" stroke-linecap="round"/>
    <path d="M156 206 q40 18 30 -24" fill="none" stroke="${tint}" stroke-width="9" stroke-linecap="round" opacity=".9"/>
    <ellipse cx="100" cy="180" rx="${w}" ry="${50 + fat * 4}" fill="${tint}" stroke="#b8702a" stroke-width="3"/>
    <ellipse cx="100" cy="188" rx="${w * 0.55}" ry="32" fill="#fff1dc"/>
    <g fill="${tint}" stroke="#b8702a" stroke-width="3">
      <ellipse cx="70" cy="225" rx="20" ry="11"/><ellipse cx="132" cy="225" rx="20" ry="11"/>
    </g>
    <g stroke="#b8702a" stroke-width="2">${[0, 1, 2, 3, 4, 5].map((i) => `<line x1="${117 + i * 5}" y1="219" x2="${117 + i * 5}" y2="232"/>`).join('')}</g>
    <path d="M52 66 l6 -46 l32 28z" fill="${tint}" stroke="#b8702a" stroke-width="3"/>
    <path d="M128 44 l30 -30 l4 56z" fill="${tint}" stroke="#b8702a" stroke-width="3"/>
    <path d="M60 58 l3 -26 l17 16z" fill="#ffb3c1"/>
    <ellipse cx="100" cy="98" rx="58" ry="50" fill="${tint}" stroke="#b8702a" stroke-width="3"/>
    <path d="M70 60 q8 10 0 20 M96 54 q6 8 0 18 M122 58 q6 10 -2 18" fill="none" stroke="#c97a2c" stroke-width="4"/>
    ${eyes}
    <path d="M96 106 l10 0 l-5 7z" fill="#ff7b9c"/>
    ${mouth}
    <g stroke="#2b2b2b" stroke-width="1.6" fill="none">
      <path d="M60 110 l-40 -8 M60 115 l-44 2 M62 120 l-38 12"/>
      <path d="M140 108 l46 -12 M141 113 l50 -2 M141 118 l44 8 M140 123 l40 16 M139 127 l30 22"/>
    </g>
    <ellipse cx="68" cy="116" rx="9" ry="5" fill="#ff9db0" opacity=".7"/><ellipse cx="136" cy="114" rx="11" ry="6" fill="#ff9db0" opacity=".7"/>
  </svg>`;
}

function bowSVG() {
  return `<svg viewBox="0 0 120 120" class="bow" aria-hidden="true">
    <path d="M14 100 Q60 -30 106 100" fill="none" stroke="#8b4a1c" stroke-width="7" stroke-linecap="round"/>
    <path class="string" d="M14 100 L60 100 L106 100" fill="none" stroke="#fff" stroke-width="2"/>
    <g class="nock"><line x1="60" y1="100" x2="60" y2="18" stroke="#ffd34d" stroke-width="4"/>
    <path d="M60 6 l-9 16 h18z" fill="#ff2d6f"/><path d="M60 100 l-8 10 M60 100 l8 10" stroke="#ff7aa8" stroke-width="4"/></g>
  </svg>`;
}

// ── Каркас открытки ──
function frame(root, { title, hint, step }) {
  root.innerHTML = `
    <div class="pk-sparkles" aria-hidden="true">${Array.from({ length: 18 }, () => `<span style="left:${rand(0, 96)}%;top:${rand(0, 96)}%;animation-delay:${rand(0, 2)}s">${pick(['✨', '💖', '⭐', '🌸', '💕', '🦋'])}</span>`).join('')}</div>
    <header class="pk-head">
      <p class="pk-step">Шаг ${step} из 5 ${'💗'.repeat(step)}</p>
      <h2 class="pk-title">${title}</h2>
      <p class="pk-hint">${hint}</p>
    </header>
    <main class="pk-stage"></main>
    <p class="pk-water">сгенерировано нейросетью ЛюбовьGPT v0.3 (пробная версия) • не является открыткой</p>`;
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

// ── Сцена 1: открытка с убегающей кнопкой ──
function sceneCover(root) {
  return new Promise((done) => {
    root.innerHTML = `
      <div class="pk-sparkles" aria-hidden="true">${Array.from({ length: 30 }, () => `<span style="left:${rand(0, 96)}%;top:${rand(0, 96)}%;animation-delay:${rand(0, 2)}s">${pick(['✨', '💖', '🌹', '💕', '🎉', '🥰', '💐'])}</span>`).join('')}</div>
      <div class="pk-cover">
        <p class="pk-wordart">С ГОДОВЩИНОЙ</p>
        <p class="pk-wordart pk-wa2">ЛЮБИМАЯ!!!!!11</p>
        <div class="pk-emoji-row">🌹💖🥰💐💕🎂🍾😘</div>
        <p class="pk-poem">Ты как солнце ☀️ ты как луна 🌙<br>ты как wi-fi 📶 ты мне нужна!!!<br><small>— стих сгенерирован автоматически</small></p>
        <button class="pk-btn pk-run" type="button">🎁 ОТКРЫТЬ ОТКРЫТКУ 🎁</button>
      </div>
      <p class="pk-water">сгенерировано нейросетью ЛюбовьGPT v0.3 (пробная версия)</p>`;
    const btn = $('.pk-run', root);
    const lines = ['ой 🙈', 'не поймаешь 😜', 'ладно ладно 😅'];
    let dodges = 0, started = false;
    const run = (e) => {
      if (!started) { started = true; sfx.melody(); }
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
      if (dodges === 3) btn.textContent = '🎁 ну жми уже 🎁';
    };
    btn.addEventListener('pointerdown', run);
    btn.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') run(e); });
    btn.addEventListener('click', () => { if (dodges >= 3) { sfx.win(); done(); } });
  });
}

// ── Сцена 2: покорми котика ──
function sceneFeed(root) {
  return new Promise((done) => {
    const stage = frame(root, { step: 1, title: 'Покорми котика!!! 😿', hint: 'Котик очень голодный. Нажимай на рыбки 🐟 чтобы покормить' });
    stage.innerHTML = `<div class="pk-cat-wrap"><div class="pk-bubble">мяу. я голоден 🥺</div><div class="pk-cat"></div><p class="pk-meter">Сытость котика: <b>0</b>/5</p></div>`;
    const catBox = $('.pk-cat', stage), bubble = $('.pk-bubble', stage), meter = $('.pk-meter b', stage);
    let fed = 0, cucumber = false;
    const draw = (mood) => { catBox.innerHTML = catSVG({ mood, fat: fed }); };
    draw('happy');
    const fishes = [];
    function spawn() {
      if (fed >= 5) return;
      const f = document.createElement('button');
      f.type = 'button';
      const isCuc = fed === 3 && !cucumber;
      f.className = 'pk-fish';
      f.textContent = isCuc ? '🥒' : pick(['🐟', '🐠', '🐡', '🍣']);
      f.dataset.cuc = isCuc ? '1' : '';
      const r = stage.getBoundingClientRect();
      f.style.left = rand(8, r.width - 60) + 'px';
      f.style.top = rand(4, r.height * 0.42) + 'px';
      f.style.animationDuration = rand(1.2, 2.4) + 's';
      stage.appendChild(f);
      fishes.push(f);
      f.addEventListener('click', () => eat(f), { once: true });
    }
    function eat(f) {
      const c = catBox.getBoundingClientRect(), s = stage.getBoundingClientRect(), fr = f.getBoundingClientRect();
      f.style.transition = 'left .45s cubic-bezier(.6,-0.4,.4,1.6), top .45s cubic-bezier(.6,-0.4,.4,1.6), transform .45s';
      f.style.animation = 'none';
      f.style.left = (c.left - s.left + c.width / 2 - fr.width / 2) + 'px';
      f.style.top = (c.top - s.top + c.height * 0.45) + 'px';
      f.style.transform = 'scale(.3) rotate(720deg)';
      setTimeout(() => {
        f.remove();
        if (f.dataset.cuc) {
          cucumber = true;
          draw('scared');
          catBox.classList.add('pk-jump');
          bubble.textContent = 'ОГУРЕЦ?!?! 😱😱😱';
          sfx.bad();
          setTimeout(() => { catBox.classList.remove('pk-jump'); draw('happy'); bubble.textContent = 'больше так не делай 😾'; spawn(); }, 1300);
          return;
        }
        fed++;
        meter.textContent = fed;
        draw('eat');
        sfx.nom();
        bubble.textContent = pick(['ням 😋', 'ням ням', 'вкусна 😻', 'ещё!!!', 'мрррр']);
        setTimeout(() => draw('happy'), 400);
        if (fed >= 5) {
          fishes.forEach((x) => x.remove());
          bubble.textContent = 'я сыт. теперь я КУПИДОН 💘';
          sfx.win();
          setTimeout(done, 1600);
        } else spawn();
      }, 460);
    }
    spawn(); spawn(); spawn();
  });
}

// ── Сцена 3: лук Купидона ──
function sceneBow(root) {
  return new Promise((done) => {
    const stage = frame(root, { step: 2, title: 'Помоги Купидону!! 💘🏹', hint: 'Зажми палец, чтобы натянуть лук, и отпусти, чтобы выстрелить в сердечко. Нужно 3 попадания' });
    stage.innerHTML = `
      <div class="pk-target">💖</div>
      <p class="pk-score">Попаданий: <b>0</b>/3</p>
      <div class="pk-archer"><div class="pk-cat pk-cat-small">${catSVG({ cupid: true, tint: '#f2b562' })}</div>${bowSVG()}</div>
      <div class="pk-power"><i></i><span>СИЛА ЛЮБВИ</span></div>`;
    const target = $('.pk-target', stage), score = $('.pk-score b', stage), power = $('.pk-power i', stage);
    const bow = $('.bow', stage), string = $('.string', stage), nock = $('.nock', stage);
    let hits = 0, missed = 0, pull = 0, pulling = false, tx = 0.5, dir = 1, raf = 0, last = performance.now(), dodgeT = 0;
    const misses = ['МИМО 😭', 'почти!!', 'сердечко увернулось 😂', 'целься лучше 🙃', 'ай', 'промах.exe'];
    function tick(now) {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      const speed = 0.28 + hits * 0.12;
      tx += dir * speed * dt;
      if (tx > 0.86) { tx = 0.86; dir = -1; } if (tx < 0.14) { tx = 0.14; dir = 1; }
      dodgeT -= dt;
      const wob = Math.sin(now / 180) * 10;
      target.style.left = (tx * 100) + '%';
      target.style.transform = `translate(-50%, ${wob}px) rotate(${Math.sin(now / 300) * 20}deg)`;
      if (pulling) pull = Math.min(1, pull + dt * 1.7);
      power.style.width = (pull * 100) + '%';
      const py = 100 + pull * 14;
      string.setAttribute('d', `M14 100 L60 ${py} L106 100`);
      nock.setAttribute('transform', `translate(0 ${pull * 14})`);
      raf = requestAnimationFrame(tick);
    }
    raf = requestAnimationFrame(tick);
    const down = (e) => { e.preventDefault(); pulling = true; pull = 0; audio(); };
    const up = () => {
      if (!pulling) return;
      pulling = false;
      shoot(pull);
      pull = 0;
    };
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
      // слабый выстрел — стрела жалко падает
      const flight = strong ? 330 : 700;
      const endY = strong ? ty : y0 - 90;
      const drift = strong ? 0 : rand(-60, 60);
      arrow.animate([
        { transform: 'translate(-50%,0) rotate(-45deg)' },
        { transform: `translate(calc(-50% + ${drift}px), ${endY - y0}px) rotate(${strong ? -45 : 120}deg)` },
      ], { duration: flight, easing: strong ? 'cubic-bezier(.2,.7,.4,1)' : 'ease-in', fill: 'forwards' });
      setTimeout(() => {
        const t2 = target.getBoundingClientRect();
        // после нескольких промахов подряд сердечко «жалеет» и подставляется
        const mercy = missed >= 4;
        const hitX = mercy || Math.abs((t2.left + t2.width / 2) - (s.left + x0)) < t2.width * 0.9;
        // иногда сердечко уворачивается в последний момент
        const dodge = !mercy && hitX && strong && hits < 2 && Math.random() < 0.25 && dodgeT <= 0;
        if (strong && hitX && !dodge) {
          hits++;
          score.textContent = hits;
          if (mercy) floatText(stage, 'сердечко сжалилось 🥺', s.width / 2, s.height * 0.5, 'pk-good');
          missed = 0;
          target.classList.remove('pk-hit'); void target.offsetWidth; target.classList.add('pk-hit');
          floatText(stage, pick(['ПОПАЛ 💘', 'В САМОЕ СЕРДЦЕ', 'вау 😍']), t2.left - s.left + t2.width / 2, t2.top - s.top, 'pk-good');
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
          floatText(stage, dodge ? 'хаха увернулось 😜' : strong ? pick(misses) : 'слабенько 🥲 натяни сильнее', s.width / 2, s.height * 0.45, 'pk-bad');
          sfx.bad();
          arrow.style.opacity = '.4';
          setTimeout(() => arrow.remove(), 600);
        }
      }, flight);
    }
  });
}

// ── Сцена 4: капча ──
function sceneCaptcha(root) {
  return new Promise((done) => {
    const stage = frame(root, { step: 3, title: 'Подтвердите что вы не робот 🤖', hint: 'Выберите ВСЕ картинки, где есть ЛЮБОВЬ 💕' });
    const cells = ['🐱', '🍕', '💖', '🧦', '😻', '🥔', '🌹', '🐟', '💌'];
    stage.innerHTML = `<div class="pk-captcha">${cells.map((c, i) => `<button type="button" class="pk-cell" data-i="${i}">${c}</button>`).join('')}</div>
      <label class="pk-robot"><input type="checkbox"> я не робот 🙂</label>
      <button class="pk-btn pk-ok" type="button">ПОДТВЕРДИТЬ</button>
      <p class="pk-verdict"></p>`;
    let tries = 0;
    stage.querySelectorAll('.pk-cell').forEach((b) => b.addEventListener('click', () => { b.classList.toggle('on'); sfx.pop(); }));
    const robot = $('.pk-robot input', stage);
    robot.addEventListener('change', () => {
      sfx.pop();
      if (robot.checked && tries === 0) setTimeout(() => { robot.checked = false; $('.pk-verdict', stage).textContent = 'вы слишком быстро нажали. подозрительно 🤨'; }, 500);
    });
    $('.pk-ok', stage).addEventListener('click', () => {
      tries++;
      const v = $('.pk-verdict', stage);
      if (tries === 1) {
        v.textContent = '❌ НЕВЕРНО. Любовь есть на ВСЕХ картинках 🥺 даже на картошке';
        sfx.bad();
        stage.querySelectorAll('.pk-cell').forEach((b, i) => setTimeout(() => { b.classList.add('on'); sfx.pop(); }, 150 * i));
      } else {
        v.textContent = '✅ Вы не робот. Наверное. 🤖💕';
        sfx.win();
        setTimeout(done, 1200);
      }
    });
  });
}

// ── Сцена 5: торт с «волшебными» свечами ──
function sceneCake(root) {
  return new Promise((done) => {
    const stage = frame(root, { step: 4, title: 'Задуй свечки!!! 🎂', hint: 'Нажимай на огоньки. Все свечи должны погаснуть одновременно' });
    const N = 6, trick = new Set([1, 4]);
    stage.innerHTML = `<div class="pk-cake">
        <div class="pk-candles">${Array.from({ length: N }, (_, i) => `<button type="button" class="pk-candle" data-i="${i}" style="--h:${rand(46, 74)}px;--r:${rand(-14, 14)}deg"><i></i></button>`).join('')}</div>
        <div class="pk-cake-body"><span>С ГОДОВЩИНОЙ!!</span></div>
        <div class="pk-cake-body pk-cake-low"><span>🍓 🍓 🍓 🍓</span></div>
      </div>
      <p class="pk-verdict"></p>`;
    const candles = [...stage.querySelectorAll('.pk-candle')];
    let relights = 0, finished = false;
    candles.forEach((c) => c.addEventListener('click', () => {
      if (finished || c.classList.contains('out')) return;
      c.classList.add('out');
      sfx.pop();
      const i = +c.dataset.i;
      if (trick.has(i) && relights < 4) {
        setTimeout(() => {
          if (finished) return;
          relights++;
          c.classList.remove('out');
          sfx.boing();
          $('.pk-verdict', stage).textContent = pick(['свеча волшебная 🪄 она снова горит', 'хихи 🔥', 'не так быстро 😏', 'это свеча-приколюха']);
        }, 1100);
      }
      if (candles.every((x) => x.classList.contains('out'))) {
        finished = true;
        $('.pk-verdict', stage).textContent = '🎉 Загадай желание!!! (желание отправлено на сервер)';
        sfx.win();
        setTimeout(done, 1700);
      }
    }));
  });
}

// ── Сцена 6: генератор комплиментов и «идеальная открытка» ──
const COMPLIMENTS = [
  'Ты прекраснее, чем 4К разрешение на телевизоре 📺',
  'Твои глаза как два красивых JPEG-файла 👀',
  'Ты моя любимая ошибка 404: моё сердце не найдено без тебя 💔➡️💖',
  'Ты как зарядка на 1%: без тебя я сразу выключаюсь 🔋',
  'Ты красивая как котик, но человек 🐱👩',
  'Я люблю тебя больше, чем нейросеть любит слово «безусловно» 🤖',
];
function sceneGenerator(root) {
  return new Promise((done) => {
    const stage = frame(root, { step: 5, title: 'Генератор комплиментов ✨🤖✨', hint: 'Нажми 3 раза, чтобы сгенерировать комплимент' });
    stage.innerHTML = `<div class="pk-gen"><p class="pk-out">…</p><button class="pk-btn pk-gen-btn" type="button">✨ СГЕНЕРИРОВАТЬ ✨</button><p class="pk-count">0/3</p></div>`;
    const out = $('.pk-out', stage), btn = $('.pk-gen-btn', stage), count = $('.pk-count', stage);
    const pool = [...COMPLIMENTS].sort(() => Math.random() - 0.5);
    let n = 0, typing = false;
    btn.addEventListener('click', async () => {
      if (typing) return;
      if (n >= 3) { finale(root).then(done); return; }
      typing = true;
      out.textContent = '';
      const text = pool[n];
      for (const ch of text) { out.textContent += ch; if (Math.random() < 0.3) tone(rand(600, 1200), 0.03, 'square', 0.02); await wait(rand(18, 55)); }
      n++;
      count.textContent = `${n}/3`;
      typing = false;
      if (n === 3) btn.textContent = '🪄 СГЕНЕРИРОВАТЬ ИДЕАЛЬНУЮ ОТКРЫТКУ 🪄';
    });
  });
}

// «Генерация идеальной открытки» → зависание → глитч → трещины → «Шутка»
async function finale(root) {
  root.innerHTML = `<div class="pk-load"><p>Генерирую идеальную открытку…</p><div class="pk-bar"><i></i></div><p class="pk-pct">0%</p></div>`;
  const bar = $('.pk-bar i', root), pct = $('.pk-pct', root);
  const set = (v) => { bar.style.width = v + '%'; pct.textContent = Math.round(v) + '%'; };
  for (let v = 0; v <= 99; v += rand(2, 9)) { set(Math.min(99, v)); await wait(rand(60, 180)); }
  set(99); await wait(1200);
  pct.textContent = '99% (осталось 3 часа)'; await wait(1300);
  set(12); pct.textContent = '12% 🙃'; sfx.bad(); await wait(900);
  for (let v = 12; v <= 100; v += 11) { set(Math.min(100, v)); await wait(70); }
  set(100);
  root.classList.add('pk-glitch');
  sfx.bad();
  await wait(1100);
  root.classList.remove('pk-glitch');
  root.innerHTML = `<svg class="pk-crack" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <path d="M50 46 L38 0 M50 46 L100 30 M50 46 L86 100 M50 46 L0 64 M50 46 L58 0 M50 46 L18 100 M50 46 L100 74 M50 46 L0 20"/></svg>
    <div class="pk-joke"><p class="pk-joke-big">Шутка 😄</p><p class="pk-joke-small">а теперь — настоящий подарок</p></div>`;
  tone(1200, 0.4, 'triangle', 0.05, 0, -900);
  await wait(2800);
}

export function runPrank({ onDone }) {
  const root = document.createElement('div');
  root.id = 'prank';
  document.body.appendChild(root);
  (async () => {
    await sceneCover(root);
    await sceneFeed(root);
    await sceneBow(root);
    await sceneCaptcha(root);
    await sceneCake(root);
    await sceneGenerator(root);
    root.classList.add('pk-leave');
    onDone?.();
    setTimeout(() => root.remove(), 1600);
  })();
}
