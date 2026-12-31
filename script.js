(() => {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const TAU = Math.PI * 2;
  const COLORS = ['#F5D58B', '#FFB8D0', '#BDA8FF', '#9EDCFF', '#FFFFFF'];
  const TYPES = ['chrysanthemum', 'peony', 'willow', 'ring', 'heart', 'glitter'];
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let calm = motion.matches;

  /* ================= เสียง (Web Audio สร้างเองทั้งหมด) ================= */
  const audio = (() => {
    let ac, master, noise, timer, nextBar = 0, bar = 0, on = false;
    const CHORDS = [[48, 55, 64, 67], [45, 52, 60, 64], [41, 48, 57, 60], [43, 50, 59, 62]];
    const MELODY = [[76, 79], [72, 76], [69, 72], [74, 71], [79, 76], [76, 72], [72, 69], [71, 74]];
    function init() {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ac = new AC();
      master = ac.createGain(); master.gain.value = .6; master.connect(ac.destination);
      noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      return true;
    }
    function env(peak, t, attack, dur) {
      const g = ac.createGain();
      g.gain.setValueAtTime(.0001, t);
      g.gain.exponentialRampToValueAtTime(peak, t + attack);
      g.gain.exponentialRampToValueAtTime(.0001, t + dur);
      g.connect(master);
      return g;
    }
    function tone(freq, t, dur, peak, type = 'sine', endFreq) {
      const o = ac.createOscillator();
      o.type = type; o.frequency.setValueAtTime(freq, t);
      if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
      o.connect(env(peak, t, .015, dur)); o.start(t); o.stop(t + dur + .05);
    }
    function burst(t, dur, peak, type, freq) {
      const s = ac.createBufferSource(), f = ac.createBiquadFilter();
      s.buffer = noise; f.type = type; f.frequency.value = freq;
      s.connect(f); f.connect(env(peak, t, .008, dur)); s.start(t, rand(0, 1)); s.stop(t + dur + .05);
    }
    const note = (m, t, peak) => {
      const f = 440 * 2 ** ((m - 69) / 12);
      tone(f, t, 2.8, peak, 'triangle'); tone(f * 2, t, 1.2, peak * .25);
    };
    function schedule() {
      while (nextBar < ac.currentTime + 1) {
        const c = CHORDS[bar % 4];
        [0, 1, 2, 3, 2, 1].forEach((n, i) => note(c[n], nextBar + i * .55, .07));
        MELODY[bar % 8].forEach((m, i) => note(m, nextBar + i * 1.65, .11));
        nextBar += 3.3; bar++;
      }
    }
    return {
      toggle() {
        if (!ac && !init()) return false;
        on = !on;
        clearInterval(timer);
        if (on) {
          ac.resume(); master.gain.value = .6;
          nextBar = ac.currentTime + .1; schedule(); timer = setInterval(schedule, 250);
        } else ac.suspend();
        return on;
      },
      launch() { if (on) tone(rand(300, 420), ac.currentTime, .9, .05, 'sine', rand(1100, 1500)); },
      boom(v = 1) {
        if (!on) return;
        const t = ac.currentTime;
        burst(t, 1.1, .5 * v, 'lowpass', 420); tone(90, t, .5, .3 * v, 'sine', 40);
      },
      sparkle() {
        if (!on) return;
        const t = ac.currentTime;
        for (let i = 0; i < 9; i++) burst(t + .25 + rand(0, .9), .05, .09, 'highpass', 5000);
      },
      chime() { if (on) [84, 88, 91, 96].forEach((m, i) => note(m, ac.currentTime + i * .12, .08)); }
    };
  })();

  /* ================= Canvas ================= */
  const [sky, far, near, city] = ['#sky', '#far', '#near', '#city'].map($);
  const cx = { sky: sky.getContext('2d'), far: far.getContext('2d'), near: near.getContext('2d'), city: city.getContext('2d') };
  let W = 0, H = 0, stars = [], bokeh = [], shells = [], parts = [], floaters = [], meteor = null;
  let scene = 'intro', nextAmbient = 800, nextFloat = 0, gather = false;

  function resize() {
    const dpr = Math.min(devicePixelRatio || 1, W && W < 700 ? 1.5 : 2);
    W = innerWidth; H = innerHeight;
    for (const c of [sky, far, near, city]) {
      c.width = W * dpr; c.height = H * dpr;
      c.getContext('2d').setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    stars = Array.from({ length: Math.min(260, Math.round(W * H / 4500)) }, () => ({ x: rand(0, W), y: rand(0, H * .85), r: rand(.3, 1.4), p: rand(0, TAU), s: rand(.6, 2.4) }));
    bokeh = Array.from({ length: W < 700 ? 12 : 22 }, () => ({ x: rand(0, W), y: rand(H * .35, H), r: rand(10, 38), v: rand(3, 10), c: pick(COLORS), p: rand(0, TAU) }));
    drawCity();
    drawSky(0);
  }

  function drawCity() {
    const g = cx.city;
    g.clearRect(0, 0, W, H);
    // แสงสะท้อนสีทองที่ขอบฟ้า
    const glow = g.createLinearGradient(0, H * .72, 0, H);
    glow.addColorStop(0, 'rgba(245,213,139,0)'); glow.addColorStop(1, 'rgba(245,213,139,.22)');
    g.fillStyle = glow; g.fillRect(0, H * .72, W, H * .28);
    [['#151b3d', .17, .25], ['#05070f', .12, .5]].forEach(([color, height, lit]) => {
      for (let x = -10; x < W;) {
        const w = rand(28, 78), h = H * height * rand(.35, 1.15), y = H - h;
        g.fillStyle = color; g.fillRect(x, y, w, h);
        if (Math.random() < .2) g.fillRect(x + w / 2 - 1, y - 16, 2, 16);
        for (let wx = x + 6; wx < x + w - 6; wx += 9)
          for (let wy = y + 8; wy < H - 5; wy += 12)
            if (Math.random() < lit * .45) {
              g.fillStyle = pick(['#F5D58B', '#ffe9b8', '#FFB8D0', '#9EDCFF']);
              g.globalAlpha = rand(.35, .9); g.fillRect(wx, wy, 3, 4); g.globalAlpha = 1;
            }
        x += w + rand(0, 4);
      }
    });
  }

  function drawSky(t, dt = 0) {
    const g = cx.sky;
    g.clearRect(0, 0, W, H);
    g.fillStyle = '#fff';
    for (const s of stars) {
      g.globalAlpha = calm ? .7 : .25 + .75 * Math.abs(Math.sin(s.p + t * s.s / 1000));
      g.beginPath(); g.arc(s.x, s.y, s.r, 0, TAU); g.fill();
    }
    for (const b of bokeh) {
      b.y -= b.v * dt; if (b.y < H * .25) b.y = H + b.r;
      g.globalAlpha = .07 + .04 * Math.sin(b.p + t / 1400);
      g.fillStyle = b.c; g.beginPath(); g.arc(b.x + Math.sin(b.p + t / 3000) * 20, b.y, b.r, 0, TAU); g.fill();
    }
    g.globalAlpha = 1;
    if (!meteor && dt && Math.random() < dt * .2) meteor = { x: rand(W * .35, W), y: rand(0, H * .3), life: 0 };
    if (meteor) {
      meteor.life += dt; meteor.x -= 560 * dt; meteor.y += 250 * dt;
      const l = g.createLinearGradient(meteor.x, meteor.y, meteor.x + 120, meteor.y - 54);
      l.addColorStop(0, '#fff'); l.addColorStop(1, 'rgba(255,255,255,0)');
      g.strokeStyle = l; g.lineWidth = 1.6;
      g.beginPath(); g.moveTo(meteor.x, meteor.y); g.lineTo(meteor.x + 120, meteor.y - 54); g.stroke();
      if (meteor.life > 1.1) meteor = null;
    }
  }

  /* ---------- พลุ ---------- */
  function launch({ type = pick(TYPES), layer = 'near', x = rand(W * .15, W * .85), y = rand(H * .12, H * .42), color = pick(COLORS), size = rand(.8, 1.15), quiet = false } = {}) {
    if (calm) return explode({ x, y, type, layer, color, size, quiet });
    const time = rand(.9, 1.35), startY = H * .9;
    // ความเร็วต้นคำนวณจากแรงโน้มถ่วง ให้ชะลอตัวและแตกที่จุดสูงสุด
    const vy = 2 * (y - startY) / time;
    shells.push({ x: x + rand(-30, 30), y: startY, vx: rand(-14, 14), vy, g: -vy / time, t: time, type, layer, color, size, quiet });
    if (layer === 'near' && !quiet) audio.launch();
  }

  function explode({ x, y, type, layer, color, size, quiet }) {
    const depth = layer === 'far' ? .45 : 1;
    const k = Math.min(1.15, Math.max(.62, W / 900)) * size * depth;
    const n = Math.round((W < 700 ? 70 : 120) * (layer === 'far' ? .5 : 1));
    const second = pick(COLORS);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      let speed = 230 * Math.sqrt(Math.random()), angle = rand(0, TAU);
      let c = color, max = rand(1.2, 1.9), g = 55, drag = .22, width = 2.2, glitter = false;
      if (type === 'chrysanthemum') { angle = a; speed = (i % 3 ? 240 : 150) * rand(.94, 1.06); max = rand(1.7, 2.2); c = i % 3 ? color : second; }
      if (type === 'peony') { speed = rand(150, 215); angle = a + rand(-.04, .04); width = 3; }
      if (type === 'willow') { c = '#F5D58B'; max = rand(2.4, 3.3); g = 90; drag = .3; speed *= .85; width = 1.6; }
      if (type === 'ring') { angle = a; speed = 220; }
      if (type === 'glitter') { c = pick(['#F5D58B', '#fff1c4', '#FFFFFF']); glitter = true; max = rand(1.6, 2.6); }
      let vx = Math.cos(angle) * speed, vy = Math.sin(angle) * speed;
      if (type === 'heart') {
        vx = 16 * Math.sin(a) ** 3 * 14;
        vy = -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) * 14;
        c = '#FFB8D0'; g = 30; max = rand(1.8, 2.1);
      }
      // ปรับเฉดสีแบบสุ่มเล็กน้อย
      if (Math.random() < .08) c = '#FFFFFF';
      parts.push({ x, y, vx: vx * k, vy: vy * k, c, life: 0, max, g: g * depth, drag, width: width * depth, glitter, layer });
    }
    if (parts.length > 2200) parts.splice(0, parts.length - 2200);
    if (layer === 'near' && !quiet) { audio.boom(size); if (type === 'glitter' || type === 'willow') audio.sparkle(); }
    if (calm) drawCalm();
  }

  function spark(p, layer = 'near') {
    parts.push({ vx: rand(-18, 18), vy: rand(-10, 30), life: 0, max: rand(.3, .7), g: 40, drag: .3, width: 1.4, c: '#F5D58B', glitter: true, layer, ...p });
  }

  // โหมดลดการเคลื่อนไหว: พลุเป็นภาพนิ่ง
  function drawCalm() {
    for (const layer of ['far', 'near']) cx[layer].clearRect(0, 0, W, H);
    for (const p of parts.slice(-500)) {
      const g = cx[p.layer];
      g.fillStyle = p.c; g.globalAlpha = .7;
      g.beginPath(); g.arc(p.x + p.vx * .5, p.y + p.vy * .5, p.width, 0, TAU); g.fill();
    }
    cx.near.globalAlpha = cx.far.globalAlpha = 1;
    parts = [];
  }

  function updateFireworks(dt) {
    // จางภาพเฟรมก่อน เพื่อให้เกิดหางแสง
    for (const g of [cx.far, cx.near]) {
      g.globalCompositeOperation = 'destination-out';
      g.fillStyle = `rgba(0,0,0,${1 - Math.pow(.000001, dt)})`;
      g.fillRect(0, 0, W, H);
      g.globalCompositeOperation = 'lighter';
      g.lineCap = 'round';
    }
    for (let i = shells.length - 1; i >= 0; i--) {
      const s = shells[i], g = cx[s.layer];
      const px = s.x, py = s.y;
      s.vy += s.g * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.t -= dt;
      g.strokeStyle = '#ffe9b0'; g.lineWidth = s.layer === 'far' ? 1.2 : 2.6;
      g.beginPath(); g.moveTo(px, py); g.lineTo(s.x, s.y); g.stroke();
      if (Math.random() < .5) spark({ x: s.x, y: s.y }, s.layer);
      if (s.t <= 0) { shells.splice(i, 1); explode(s); }
    }
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.life += dt;
      if (p.life >= p.max) { parts.splice(i, 1); continue; }
      const d = Math.pow(p.drag, dt), px = p.x, py = p.y;
      p.vx *= d; p.vy = p.vy * d + p.g * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      const g = cx[p.layer];
      g.globalAlpha = (1 - p.life / p.max) * (p.glitter && Math.random() < .4 ? .15 : 1);
      g.strokeStyle = p.c; g.lineWidth = p.width;
      g.beginPath(); g.moveTo(px, py); g.lineTo(p.x, p.y + .1); g.stroke();
    }
    cx.far.globalAlpha = cx.near.globalAlpha = 1;
  }

  /* ---------- หัวใจ อนุภาคลอย และการรวมตัวของแสง ---------- */
  function updateFloaters(dt, now) {
    const g = cx.near;
    g.globalCompositeOperation = 'source-over';
    for (let i = floaters.length - 1; i >= 0; i--) {
      const f = floaters[i];
      f.life += dt;
      if (f.target) { // อนุภาคทองรวมตัวกันกลางจอ
        const e = Math.min(1, dt * (.2 + f.life * .9));
        f.x += (f.target.x - f.x) * e; f.y += (f.target.y - f.y) * e;
      } else { f.y -= f.v * dt; f.x += Math.sin(now / 600 + f.p) * 18 * dt; }
      if (f.y < -40 || f.life > f.max) { floaters.splice(i, 1); continue; }
      g.globalAlpha = Math.min(1, (f.max - f.life)) * .85;
      g.fillStyle = f.c;
      if (f.heart) { g.font = `${f.size}px serif`; g.fillText('♥', f.x, f.y); }
      else { g.beginPath(); g.arc(f.x, f.y, f.size / 7, 0, TAU); g.fill(); }
    }
    g.globalAlpha = 1;
  }

  function addFloater() {
    const heart = Math.random() < .6;
    floaters.push({ x: rand(0, W), y: H + 20, v: rand(40, 110), p: rand(0, TAU), size: rand(12, 30), heart, c: heart ? pick(['#FFB8D0', '#ff8fb4', '#BDA8FF']) : '#F5D58B', life: 0, max: 12 });
  }

  function gatherGold() {
    for (let i = 0; i < (W < 700 ? 90 : 160); i++)
      floaters.push({ x: rand(0, W), y: rand(0, H * .7), size: rand(10, 22), c: pick(['#F5D58B', '#fff1c4']), life: 0, max: 3.6, target: { x: W / 2 + rand(-70, 70), y: H / 2 + rand(-45, 45) } });
  }

  let last = 0, raf = 0;
  function frame(now) {
    const dt = Math.min((now - last) / 1000 || 0, .05);
    last = now;
    drawSky(now, dt);
    updateFireworks(dt);
    updateFloaters(dt, now);

    nextAmbient -= dt * 1000;
    if (nextAmbient <= 0) {
      const quiet = gather || scene === 'letter';
      launch({ layer: 'far', y: rand(H * .25, H * .55), quiet: true });
      if (scene === 'end') launch({ type: pick(['willow', 'glitter', 'heart']), color: '#F5D58B' });
      nextAmbient = quiet ? rand(3200, 5000) : scene === 'end' ? rand(900, 1600) : rand(1500, 2800);
    }
    if (scene === 'end' && (nextFloat -= dt * 1000) <= 0) { addFloater(); nextFloat = 220; }
    raf = requestAnimationFrame(frame);
  }

  function startLoop() {
    cancelAnimationFrame(raf);
    for (const g of [cx.far, cx.near]) g.clearRect(0, 0, W, H);
    if (calm) { shells = []; floaters = []; meteor = null; drawSky(0); }
    else { last = performance.now(); raf = requestAnimationFrame(frame); }
  }

  /* ================= ลำดับฉาก ================= */
  let timers = [];
  const later = (fn, ms) => timers.push(setTimeout(fn, ms));
  const clearTimers = () => { timers.forEach(clearTimeout); timers = []; };

  function go(name) {
    scene = name;
    document.querySelectorAll('.scene').forEach((s) => {
      const active = s.dataset.scene === name;
      s.classList.toggle('active', active);
      s.inert = !active;
    });
  }

  function show(layout) {
    layout.forEach(([ms, type, fx, fy, size]) => later(() => launch({ type, x: W * fx, y: H * fy, size }), calm ? 0 : ms));
  }

  $('#start').addEventListener('click', () => {
    go('wish');
    audio.chime();
  });

  $('#launch').addEventListener('click', () => {
    $('#launch').classList.add('gone');
    // แสงเล็ก ๆ ที่ด้านล่างก่อนพลุพุ่งขึ้น
    for (let i = 0; i < 30; i++) spark({ x: W / 2 + rand(-14, 14), y: H * .9 + rand(-6, 6), max: rand(.6, 1) });
    later(() => launch({ type: 'peony', x: W / 2, y: H * .24, color: '#F5D58B', size: 1.25 }), 600);
    show([
      [2000, 'chrysanthemum', .25, .2, 1], [2700, 'ring', .75, .27, .9], [3600, 'willow', .5, .16, 1.15],
      [4700, 'heart', .5, .25, 1.15], [5600, 'peony', .2, .34, .85], [5950, 'glitter', .8, .18, 1],
      [7000, 'chrysanthemum', .5, .2, 1.35], [7500, 'willow', .22, .22, 1], [7800, 'willow', .78, .24, 1]
    ]);
    later(() => $('#quote').classList.add('show'), calm ? 0 : 3000);
    later(() => { gather = true; if (!calm) gatherGold(); }, calm ? 2500 : 10500);
    later(() => { go('gift'); audio.chime(); $('#open').focus({ preventScroll: true }); }, calm ? 3500 : 13000);
  });

  const lines = [...document.querySelectorAll('.line')];
  const paper = $('#paper');
  function finishLetter() {
    clearTimers();
    lines.forEach((l) => l.classList.add('show'));
    $('#skip').hidden = true;
    $('#next').hidden = false;
  }

  function readLetter() {
    go('letter');
    lines.forEach((l) => l.classList.remove('show'));
    $('#skip').hidden = false; $('#next').hidden = true;
    paper.scrollTop = 0;
    // จังหวะตามความยาวข้อความ ให้อ่านทัน
    let at = 1200;
    lines.forEach((l) => {
      later(() => {
        l.classList.add('show');
        const over = l.offsetTop + l.offsetHeight + 30 - paper.clientHeight;
        if (over > paper.scrollTop) paper.scrollTo({ top: over, behavior: calm ? 'auto' : 'smooth' });
      }, at);
      at += 1200 + l.textContent.length * 40;
    });
    later(finishLetter, at);
  }

  let opening = false;
  function openLetter() {
    if (opening) return;
    opening = true;
    $('#envelope').classList.add('open');
    audio.chime();
    later(() => { gather = false; opening = false; readLetter(); }, calm ? 200 : 1900);
  }
  $('#open').addEventListener('click', openLetter);
  $('#envelope').addEventListener('click', openLetter);
  $('#skip').addEventListener('click', finishLetter);

  $('#next').addEventListener('click', () => {
    clearTimers();
    go('end');
    nextAmbient = 3000;
    show([
      [500, 'chrysanthemum', .5, .2, 1.4], [900, 'willow', .2, .25, 1.1], [1150, 'willow', .8, .22, 1.1],
      [1900, 'heart', .28, .22, 1], [2200, 'heart', .72, .26, 1], [2900, 'glitter', .5, .15, 1.3]
    ]);
  });

  $('#again').addEventListener('click', () => { clearTimers(); readLetter(); finishLetter(); });
  $('#replay').addEventListener('click', () => {
    clearTimers();
    gather = false; floaters = [];
    $('#launch').classList.remove('gone');
    $('#quote').classList.remove('show');
    $('#envelope').classList.remove('open');
    go('intro');
  });

  /* ---------- ปุ่มเสียง ---------- */
  $('#sound').addEventListener('click', () => {
    const on = audio.toggle();
    $('#sound').setAttribute('aria-pressed', String(on));
    $('#sound span').textContent = on ? 'ปิดเสียง' : 'เปิดเสียง';
  });

  let resizeTimer, lastW = innerWidth, lastH = innerHeight;
  addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      // แถบเบราว์เซอร์มือถือยืด/หดเล็กน้อย ไม่ต้องสร้างฉากใหม่
      if (innerWidth === lastW && Math.abs(innerHeight - lastH) < 100) return;
      lastW = innerWidth; lastH = innerHeight; resize();
    }, 200);
  });
  motion.addEventListener('change', (e) => { calm = e.matches; startLoop(); });

  go('intro');
  resize();
  startLoop();
})();
