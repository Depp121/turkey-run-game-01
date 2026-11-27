// Pardon Run — Wattle the Turkey's Great Escape
// Original 2D canvas runner, written for the make.fun Turkey Run bounty.
// No external assets, no network: all art is drawn in code, all sounds are
// synthesized with WebAudio. Play with keyboard or mouse on desktop.
(function () {
  'use strict';
  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  var W = 1280, H = 720, GROUND = 600;
  var GOAL_M = 1500;

  var state = 'title'; // title | playing | paused | caught | escaped
  var score = 0, distance = 0, lives = 3, corn = 0;
  var speed = 340, time = 0, spawnT = 0, cornT = 0;
  var obstacles = [], corns = [], leaves = [], clouds = [];
  var farmerGap = 150; // px behind the turkey; 0 = caught
  var muted = false, audio = null;
  var best = 0;
  try { best = parseInt(localStorage.getItem('pardon-run-best') || '0', 10) || 0; } catch (e) { best = 0; }

  var turkey = { x: 220, y: GROUND, w: 92, h: 78, vy: 0, jumping: false, ducking: false, run: 0 };

  function beep(freq, dur, type, vol) {
    if (muted) return;
    try {
      if (!audio) audio = new (window.AudioContext || window.webkitAudioContext)();
      var o = audio.createOscillator(), g = audio.createGain();
      o.type = type || 'sine'; o.frequency.value = freq;
      g.gain.setValueAtTime(vol || 0.12, audio.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + dur);
      o.connect(g); g.connect(audio.destination);
      o.start(); o.stop(audio.currentTime + dur);
    } catch (e) {}
  }
  function sfx(name) {
    if (name === 'jump') beep(420, 0.14, 'square', 0.07);
    else if (name === 'corn') { beep(880, 0.08, 'sine', 0.1); setTimeout(function () { beep(1320, 0.1, 'sine', 0.1); }, 70); }
    else if (name === 'hit') { beep(140, 0.25, 'sawtooth', 0.14); }
    else if (name === 'win') { [523, 659, 784, 1046].forEach(function (f, i) { setTimeout(function () { beep(f, 0.18, 'triangle', 0.12); }, i * 130); }); }
    else if (name === 'gobble') { [300, 240, 320, 200].forEach(function (f, i) { setTimeout(function () { beep(f, 0.09, 'square', 0.06); }, i * 90); }); }
  }

  function rand(a, b) { return a + Math.random() * (b - a); }
  function resetWorld() {
    score = 0; distance = 0; lives = 3; corn = 0; speed = 340; time = 0;
    spawnT = 1.0; cornT = 1.6; obstacles = []; corns = []; farmerGap = 150;
    turkey.y = GROUND; turkey.vy = 0; turkey.jumping = false; turkey.ducking = false;
    leaves = []; clouds = [];
    for (var i = 0; i < 40; i++) leaves.push({ x: rand(0, W), y: rand(0, 420), s: rand(4, 10), v: rand(20, 60), ph: rand(0, 6) });
    for (var j = 0; j < 5; j++) clouds.push({ x: rand(0, W), y: rand(40, 160), s: rand(0.7, 1.4), v: rand(8, 20) });
  }
  function startGame() { resetWorld(); state = 'playing'; sfx('gobble'); }
  function endGame(escaped) {
    state = escaped ? 'escaped' : 'caught';
    if (escaped) sfx('win'); else sfx('hit');
    if (score > best) { best = score; try { localStorage.setItem('pardon-run-best', String(best)); } catch (e) {} }
  }

  function spawnObstacle() {
    var kinds = ['oven', 'knife', 'fence', 'hay'];
    var kind = kinds[Math.floor(Math.random() * kinds.length)];
    var o = { kind: kind, x: W + 60, passed: false };
    if (kind === 'oven') { o.w = 96; o.h = 110; o.y = GROUND - 110; }
    else if (kind === 'knife') { o.w = 110; o.h = 34; o.y = GROUND - 150; o.bob = 0; }
    else if (kind === 'fence') { o.w = 70; o.h = 72; o.y = GROUND - 72; }
    else { o.w = 100; o.h = 64; o.y = GROUND - 64; }
    obstacles.push(o);
  }
  function spawnCorn() {
    var y = Math.random() < 0.5 ? GROUND - 170 : GROUND - 70;
    corns.push({ x: W + 40, y: y, r: 16, got: false });
  }

  function turkeyBox() {
    var h = turkey.ducking ? 48 : 78;
    return { x: turkey.x - 46, y: turkey.y - h, w: 92, h: h };
  }
  function hit(a, b) { return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y; }

  function update(dt) {
    if (state !== 'playing') return;
    time += dt;
    speed = 340 + Math.min(260, distance * 0.16);
    distance += speed * dt / 28;
    score = Math.floor(distance) + corn * 50;
    farmerGap = Math.min(170, farmerGap + 14 * dt);

    // turkey physics
    turkey.run += dt * 14;
    if (turkey.jumping) {
      turkey.vy += 1900 * dt; turkey.y += turkey.vy * dt;
      if (turkey.y >= GROUND) { turkey.y = GROUND; turkey.vy = 0; turkey.jumping = false; }
    }

    spawnT -= dt; if (spawnT <= 0) { spawnObstacle(); spawnT = rand(0.85, 1.5) * (340 / speed) + 0.35; }
    cornT -= dt; if (cornT <= 0) { spawnCorn(); cornT = rand(1.4, 2.6); }

    var tb = turkeyBox();
    for (var i = obstacles.length - 1; i >= 0; i--) {
      var o = obstacles[i]; o.x -= speed * dt;
      if (o.kind === 'knife') { o.bob += dt * 6; o.y += Math.sin(o.bob) * 0.6; }
      if (!o.passed && o.x + o.w < turkey.x) { o.passed = true; score += 10; }
      if (hit(tb, { x: o.x + 8, y: o.y + 6, w: o.w - 16, h: o.h - 10 })) {
        obstacles.splice(i, 1); lives -= 1; farmerGap -= 70; sfx('hit');
        if (lives <= 0 || farmerGap <= 0) { endGame(false); return; }
        continue;
      }
      if (o.x < -160) obstacles.splice(i, 1);
    }
    for (var j = corns.length - 1; j >= 0; j--) {
      var c = corns[j]; c.x -= speed * dt;
      var dx = (turkey.x - c.x), dy = (turkey.y - 44 - c.y);
      if (dx * dx + dy * dy < 62 * 62) { corns.splice(j, 1); corn += 1; sfx('corn'); continue; }
      if (c.x < -60) corns.splice(j, 1);
    }
    leaves.forEach(function (l) { l.x -= (speed * 0.25 + l.v) * dt; l.y += Math.sin(time * 2 + l.ph) * 12 * dt; if (l.x < -12) { l.x = W + 10; l.y = rand(0, 380); } });
    clouds.forEach(function (c) { c.x -= c.v * dt; if (c.x < -180) { c.x = W + 40; c.y = rand(40, 160); } });

    if (distance >= GOAL_M) { endGame(true); }
  }

  // ---------- drawing (all original vector art) ----------
  function drawBackground() {
    var sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#ffcf6e'); sky.addColorStop(0.55, '#ffd98f'); sky.addColorStop(1, '#f7b95c');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    // sun
    ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.arc(1120, 110, 52, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd94d'; ctx.beginPath(); ctx.arc(1120, 110, 40, 0, Math.PI * 2); ctx.fill();
    clouds.forEach(function (c) {
      ctx.fillStyle = 'rgba(255,255,255,.85)';
      ctx.beginPath(); ctx.ellipse(c.x, c.y, 70 * c.s, 22 * c.s, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(c.x + 40 * c.s, c.y + 8, 50 * c.s, 18 * c.s, 0, 0, Math.PI * 2); ctx.fill();
    });
    // distant barn + trees
    ctx.fillStyle = '#b3402e'; ctx.fillRect(60, 430, 190, 130);
    ctx.fillStyle = '#7e2a1e'; ctx.beginPath(); ctx.moveTo(50, 432); ctx.lineTo(155, 360); ctx.lineTo(260, 432); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillRect(140, 470, 30, 90);
    ctx.fillStyle = '#5d3a1a'; ctx.fillRect(95, 490, 34, 34); ctx.fillRect(185, 490, 34, 34);
    drawTree(980, 470, 1); drawTree(1060, 490, 0.8); drawTree(320, 500, 0.7);
    // field
    ctx.fillStyle = '#8fae4e'; ctx.fillRect(0, 520, W, 80);
    ctx.fillStyle = '#7a9a3e'; ctx.fillRect(0, 560, W, 40);
    ctx.fillStyle = '#c98f4e'; ctx.fillRect(0, GROUND, W, H - GROUND);
    ctx.fillStyle = '#a86f36';
    for (var x = -40; x < W; x += 90) { ctx.fillRect(x + ((time * speed * 0.2) % 90), GROUND + 34, 44, 5); }
    // fence
    ctx.fillStyle = '#8a5a2b';
    for (var fx = 10; fx < W; fx += 110) ctx.fillRect(fx, 540, 10, 62);
    ctx.fillRect(0, 548, W, 8); ctx.fillRect(0, 578, W, 8);
    // leaves
    leaves.forEach(function (l) {
      ctx.save(); ctx.translate(l.x, l.y); ctx.rotate(Math.sin(time + l.ph) * 0.6);
      ctx.fillStyle = ['#d94f2b', '#e8a020', '#a8542e'][Math.floor(l.ph) % 3];
      ctx.beginPath(); ctx.ellipse(0, 0, l.s, l.s * 0.55, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    });
  }
  function drawTree(x, y, s) {
    ctx.fillStyle = '#6b4423'; ctx.fillRect(x - 8 * s, y - 60 * s, 16 * s, 60 * s);
    ctx.fillStyle = '#c96a1e'; ctx.beginPath(); ctx.arc(x, y - 80 * s, 42 * s, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e07f22'; ctx.beginPath(); ctx.arc(x - 26 * s, y - 60 * s, 26 * s, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x + 26 * s, y - 60 * s, 26 * s, 0, Math.PI * 2); ctx.fill();
  }
  function drawTurkey(x, y, ducking, run, scale) {
    scale = scale || 1; ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale);
    var bob = ducking ? 0 : Math.sin(run) * 3;
    // tail feathers
    var cols = ['#c96a1e', '#a8542e', '#e8a020', '#7a4a21', '#d94f2b'];
    for (var i = -2; i <= 2; i++) {
      ctx.save(); ctx.translate(-34, -34 + bob); ctx.rotate(i * 0.42);
      ctx.fillStyle = cols[i + 2];
      ctx.beginPath(); ctx.ellipse(0, -26, 13, 30, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#5d3a1a'; ctx.beginPath(); ctx.arc(0, -48, 6, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    }
    // body
    ctx.fillStyle = '#8a5a2b'; ctx.beginPath(); ctx.ellipse(0, -30 + bob, 42, 34, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#a86f36'; ctx.beginPath(); ctx.ellipse(6, -24 + bob, 30, 22, 0, 0, Math.PI * 2); ctx.fill();
    // wing
    ctx.fillStyle = '#6b4423'; ctx.beginPath(); ctx.ellipse(-6, -28 + bob + Math.sin(run * 1.4) * 3, 22, 15, -0.4, 0, Math.PI * 2); ctx.fill();
    // head + neck
    ctx.fillStyle = '#c98f4e'; ctx.fillRect(24, -72 + bob, 16, 44);
    ctx.fillStyle = '#e8b06a'; ctx.beginPath(); ctx.arc(34, -76 + bob, 20, 0, Math.PI * 2); ctx.fill();
    // wattle (red, the turkey's namesake)
    ctx.fillStyle = '#d92b2b'; ctx.beginPath(); ctx.ellipse(42, -62 + bob, 6, 11, 0.3, 0, Math.PI * 2); ctx.fill();
    // beak + eye
    ctx.fillStyle = '#f5a623'; ctx.beginPath(); ctx.moveTo(50, -80 + bob); ctx.lineTo(68, -74 + bob); ctx.lineTo(50, -68 + bob); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#222'; ctx.beginPath(); ctx.arc(40, -80 + bob, 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(41, -81 + bob, 1.5, 0, Math.PI * 2); ctx.fill();
    // legs
    var lp = Math.sin(run) * 10;
    ctx.strokeStyle = '#f5a623'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-12, 2); ctx.lineTo(-12 + lp, 22); ctx.moveTo(12, 2); ctx.lineTo(12 - lp, 22); ctx.stroke();
    ctx.restore();
  }
  function drawFarmer(x, y, run) {
    ctx.save(); ctx.translate(x, y);
    var lp = Math.sin(run * 1.2) * 9;
    ctx.strokeStyle = '#3a2a18'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-10, -46); ctx.lineTo(-10 + lp, 0); ctx.moveTo(10, -46); ctx.lineTo(10 - lp, 0); ctx.stroke();
    ctx.fillStyle = '#2f6db3'; ctx.fillRect(-24, -108, 48, 66); // overalls
    ctx.fillStyle = '#d94f2b'; ctx.fillRect(-24, -108, 48, 14); // shirt
    ctx.fillStyle = '#f2c48d'; ctx.beginPath(); ctx.arc(0, -128, 20, 0, Math.PI * 2); ctx.fill(); // head
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-7, -130, 3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(7, -130, 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#7a4a21'; ctx.beginPath(); ctx.arc(0, -118, 10, 0, Math.PI); ctx.fill(); // beard
    // straw hat
    ctx.fillStyle = '#e8c96a'; ctx.beginPath(); ctx.ellipse(0, -142, 34, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(-18, -162, 36, 22);
    // arm reaching forward, holding a (dropped) pie dish
    ctx.strokeStyle = '#f2c48d'; ctx.lineWidth = 9;
    ctx.beginPath(); ctx.moveTo(18, -96); ctx.lineTo(44, -80 + Math.sin(run) * 4); ctx.stroke();
    ctx.restore();
  }
  function drawOven(o) {
    ctx.fillStyle = '#5a5f6a'; ctx.fillRect(o.x, o.y, o.w, o.h);
    ctx.fillStyle = '#3a3e48'; ctx.fillRect(o.x, o.y, o.w, 18);
    ctx.fillStyle = '#ff7a1a'; ctx.fillRect(o.x + 14, o.y + 34, o.w - 28, 40);
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath(); ctx.moveTo(o.x + 24, o.y + 70); ctx.lineTo(o.x + 38, o.y + 40); ctx.lineTo(o.x + 52, o.y + 70); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(o.x + 52, o.y + 70); ctx.lineTo(o.x + 66, o.y + 44); ctx.lineTo(o.x + 78, o.y + 70); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 15px Georgia'; ctx.textAlign = 'center'; ctx.fillText('OVEN', o.x + o.w / 2, o.y + o.h - 10);
    ctx.fillStyle = '#222'; for (var i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(o.x + 22 + i * 26, o.y + 10, 3, 0, Math.PI * 2); ctx.fill(); }
  }
  function drawKnife(o) {
    ctx.save(); ctx.translate(o.x + o.w / 2, o.y + o.h / 2); ctx.rotate(-0.25);
    ctx.fillStyle = '#c8ccd4';
    ctx.beginPath(); ctx.moveTo(-55, -8); ctx.lineTo(30, -14); ctx.lineTo(55, 0); ctx.lineTo(30, 14); ctx.lineTo(-55, 8); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#5d3a1a'; ctx.fillRect(-58, -10, 22, 20);
    ctx.fillStyle = '#fff'; ctx.fillRect(-20, -6, 40, 3);
    ctx.restore();
    ctx.fillStyle = '#d92b2b'; ctx.font = 'bold 13px Georgia'; ctx.textAlign = 'center'; ctx.fillText('!', o.x + o.w / 2, o.y - 8);
  }
  function drawFence(o) {
    ctx.fillStyle = '#8a5a2b';
    ctx.fillRect(o.x, o.y + 10, o.w, 10); ctx.fillRect(o.x, o.y + 40, o.w, 10);
    ctx.fillRect(o.x + 6, o.y, 10, o.h); ctx.fillRect(o.x + o.w - 16, o.y, 10, o.h);
  }
  function drawHay(o) {
    ctx.fillStyle = '#e8c96a'; ctx.beginPath(); ctx.ellipse(o.x + o.w / 2, o.y + o.h - 8, o.w / 2, o.h / 2 + 6, 0, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = '#b98a2e'; ctx.lineWidth = 3;
    for (var i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(o.x + o.w / 2 + i * 18, o.y + 6); ctx.lineTo(o.x + o.w / 2 + i * 22, o.y + o.h - 14); ctx.stroke(); }
  }
  function drawCorn(c) {
    ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(Math.sin(time * 3 + c.x * 0.01) * 0.2);
    ctx.fillStyle = '#ffd94d'; ctx.beginPath(); ctx.ellipse(0, 0, 12, 18, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e8a020'; ctx.fillRect(-8, -10, 16, 4); ctx.fillRect(-8, 0, 16, 4); ctx.fillRect(-8, 10, 16, 4);
    ctx.fillStyle = '#5da83a'; ctx.beginPath(); ctx.moveTo(-6, 16); ctx.lineTo(0, 28); ctx.lineTo(6, 16); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  function panel(x, y, w, h) {
    ctx.fillStyle = 'rgba(43,29,18,.88)'; ctx.beginPath(); ctx.roundRect(x, y, w, h, 18); ctx.fill();
    ctx.strokeStyle = '#f5c542'; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect(x, y, w, h, 18); ctx.stroke();
  }
  function button(label, x, y, w, h) {
    ctx.fillStyle = '#f5a623'; ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.fill();
    ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.stroke();
    ctx.fillStyle = '#3a2410'; ctx.font = 'bold 26px Georgia'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(label, x + w / 2, y + h / 2 + 1);
    return { x: x, y: y, w: w, h: h };
  }
  var buttons = {};
  function drawHUD() {
    ctx.fillStyle = 'rgba(43,29,18,.82)'; ctx.beginPath(); ctx.roundRect(16, 14, 560, 54, 12); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 24px Georgia'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText('SCORE ' + score, 32, 42);
    ctx.fillText('DIST ' + Math.floor(distance) + ' m / ' + GOAL_M + ' m', 220, 42);
    ctx.fillStyle = '#ffd94d'; ctx.fillText('🌽 ' + corn, 470, 42);
    // lives
    for (var i = 0; i < 3; i++) {
      ctx.font = '26px serif'; ctx.textAlign = 'center';
      ctx.fillStyle = i < lives ? '#ff5a5a' : 'rgba(255,255,255,.25)';
      ctx.fillText('♥', 1180 + i * 32, 42);
    }
    // progress bar to the pardon gate
    ctx.fillStyle = 'rgba(43,29,18,.6)'; ctx.fillRect(16, 78, 400, 12);
    ctx.fillStyle = '#7ed957'; ctx.fillRect(16, 78, 400 * Math.min(1, distance / GOAL_M), 12);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 15px Georgia'; ctx.textAlign = 'left'; ctx.fillText('→ PARDON GATE', 426, 86);
    // farmer warning
    if (farmerGap < 80) { ctx.fillStyle = '#ff5a5a'; ctx.font = 'bold 22px Georgia'; ctx.textAlign = 'right'; ctx.fillText('THE FARMER IS CLOSE!', W - 16, 110); }
  }
  function drawTitle() {
    drawBackground(); drawTurkey(640, GROUND, false, 1.2, 1.4);
    drawFarmer(420, GROUND, 1.2);
    panel(240, 90, 800, 300);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f5c542'; ctx.font = 'bold 64px Georgia'; ctx.fillText('PARDON RUN', 640, 150);
    ctx.fillStyle = '#fff'; ctx.font = 'italic 28px Georgia'; ctx.fillText("Wattle the Turkey's Great Escape", 640, 200);
    ctx.font = '20px Georgia';
    ctx.fillText('Thanksgiving dinner is at 6. The farmer, the oven', 640, 248);
    ctx.fillText('and the carving knife are all waiting. Run, Wattle, run!', 640, 276);
    ctx.fillStyle = '#ffd94d'; ctx.font = 'bold 20px Georgia';
    ctx.fillText('Jump the oven & fences · Duck the knives · Grab the corn', 640, 330);
    ctx.fillText('Reach the Pardon Gate at 1500 m to be pardoned!', 640, 358);
    buttons.start = button('▶  START THE ESCAPE', 440, 420, 400, 64);
    ctx.fillStyle = 'rgba(43,29,18,.75)'; ctx.beginPath(); ctx.roundRect(340, 502, 600, 56, 10); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = '17px Georgia';
    ctx.fillText('Space / ↑ to jump · ↓ to duck · P to pause · M for sound', 640, 520);
    ctx.fillText('Best score: ' + best, 640, 544);
  }
  function drawEnd(escaped) {
    drawBackground();
    panel(290, 130, 700, 420);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (escaped) {
      ctx.fillStyle = '#7ed957'; ctx.font = 'bold 56px Georgia'; ctx.fillText('PARDONED!', 640, 185);
      ctx.fillStyle = '#fff'; ctx.font = '22px Georgia';
      ctx.fillText('Wattle reached the gate — no Thanksgiving dinner today!', 640, 235);
      drawTurkey(640, 350, false, 0, 0.9);
    } else {
      ctx.fillStyle = '#ff5a5a'; ctx.font = 'bold 56px Georgia'; ctx.fillText('CAUGHT!', 640, 185);
      ctx.fillStyle = '#fff'; ctx.font = '22px Georgia';
      ctx.fillText('The farmer got Wattle... better luck next run.', 640, 235);
      drawFarmer(640, 350, 0);
    }
    ctx.fillStyle = '#ffd94d'; ctx.font = 'bold 26px Georgia';
    ctx.fillText('Score ' + score + '   ·   Distance ' + Math.floor(distance) + ' m   ·   Corn ' + corn, 640, 425);
    ctx.fillStyle = '#fff'; ctx.font = '18px Georgia'; ctx.fillText('Best score: ' + best, 640, 458);
    buttons.restart = button('↻  RUN AGAIN', 460, 482, 360, 56);
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    if (state === 'title') { drawTitle(); return; }
    if (state === 'caught' || state === 'escaped') { drawEnd(state === 'escaped'); return; }
    drawBackground();
    corns.forEach(drawCorn);
    obstacles.forEach(function (o) {
      if (o.kind === 'oven') drawOven(o);
      else if (o.kind === 'knife') drawKnife(o);
      else if (o.kind === 'fence') drawFence(o);
      else drawHay(o);
    });
    drawFarmer(turkey.x - 46 - farmerGap, GROUND, turkey.run);
    drawTurkey(turkey.x, turkey.y, turkey.ducking, turkey.run, 1);
    drawHUD();
    if (state === 'paused') {
      panel(440, 280, 400, 120);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 36px Georgia'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('PAUSED', 640, 340);
    }
  }

  var last = performance.now();
  function loop(now) {
    var dt = Math.min(0.05, (now - last) / 1000); last = now;
    update(dt); draw();
    requestAnimationFrame(loop);
  }

  function jump() { if (state === 'playing' && !turkey.jumping) { turkey.jumping = true; turkey.vy = -760; sfx('jump'); } }
  function duck(on) { if (state === 'playing') turkey.ducking = on; }

  function inBtn(b, x, y) { return b && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h; }
  function canvasPos(e) {
    var r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height };
  }
  canvas.addEventListener('click', function (e) {
    var p = canvasPos(e);
    if (state === 'title' && inBtn(buttons.start, p.x, p.y)) startGame();
    else if ((state === 'caught' || state === 'escaped') && inBtn(buttons.restart, p.x, p.y)) startGame();
    else if (state === 'playing') jump();
  });
  window.addEventListener('keydown', function (e) {
    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
      e.preventDefault();
      if (state === 'title' || state === 'caught' || state === 'escaped') startGame(); else jump();
    } else if (e.code === 'ArrowDown' || e.code === 'KeyS') { e.preventDefault(); duck(true); }
    else if (e.code === 'KeyP') { if (state === 'playing') state = 'paused'; else if (state === 'paused') state = 'playing'; }
    else if (e.code === 'Enter') { if (state !== 'playing') startGame(); }
    else if (e.code === 'KeyM') { muted = !muted; }
  });
  window.addEventListener('keyup', function (e) {
    if (e.code === 'ArrowDown' || e.code === 'KeyS') duck(false);
  });

  // Deterministic scenes for screenshots: ?shot=title|play|play2|caught|escaped
  // (query param, not hash, so each screenshot load is a real reload)
  function applyShot() {
    var m = (location.search + location.hash).match(/shot=(title|play2|play|caught|escaped)/);
    if (!m) return;
    resetWorld();
    if (m[1] === 'title') { state = 'title'; }
    else if (m[1] === 'play') {
      state = 'playing'; distance = 320; score = 320; corn = 3;
      obstacles = [{ kind: 'oven', x: 900, y: GROUND - 110, w: 96, h: 110, passed: false }];
      corns = [{ x: 620, y: GROUND - 170, r: 16, got: false }, { x: 700, y: GROUND - 170, r: 16, got: false }];
    } else if (m[1] === 'play2') {
      state = 'playing'; distance = 840; score = 990; corn = 7; lives = 2; farmerGap = 60;
      obstacles = [{ kind: 'knife', x: 760, y: GROUND - 150, w: 110, h: 34, passed: false, bob: 0 }, { kind: 'fence', x: 1020, y: GROUND - 72, w: 70, h: 72, passed: false }];
      corns = [{ x: 560, y: GROUND - 70, r: 16, got: false }];
    } else if (m[1] === 'caught') { state = 'caught'; score = 640; distance = 640; corn = 4; lives = 0; }
    else if (m[1] === 'escaped') { state = 'escaped'; score = 1850; distance = 1500; corn = 12; lives = 2; }
    // freeze the loop's motion for a clean still: keep update() from moving things
    if (m[1] !== 'play' && m[1] !== 'play2') { /* title/end draw statically */ }
  }
  resetWorld();
  applyShot();
  // For screenshot scenes, pause updates so the frame stays as staged
  if ((location.search + location.hash).indexOf('shot=') >= 0) {
    var staged = state;
    // keep drawing the staged frame; block update() by holding state for play scenes too
    var _update = update;
    update = function () {};
    state = staged;
  }
  window.__game = { get state() { return state; }, get score() { return score; }, get distance() { return distance; }, get lives() { return lives; }, start: startGame };
  requestAnimationFrame(loop);
})();
