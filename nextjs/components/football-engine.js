// Pixel football mini-game for the hero banner.
// Original engine written for this portfolio - no external assets, no dependencies.
// The canvas renders at a low internal resolution and CSS scales it up, which
// gives the chunky pixel look.

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// 3x5 pixel font, one string per row. Used for the score, clock and countdown.
const GLYPHS = {
  '0': ['111', '101', '101', '101', '111'],
  '1': ['010', '110', '010', '010', '111'],
  '2': ['111', '001', '111', '100', '111'],
  '3': ['111', '001', '111', '001', '111'],
  '4': ['101', '101', '111', '001', '001'],
  '5': ['111', '100', '111', '001', '111'],
  '6': ['111', '100', '111', '101', '111'],
  '7': ['111', '001', '010', '010', '010'],
  '8': ['111', '101', '111', '101', '111'],
  '9': ['111', '101', '111', '001', '111'],
  ':': ['000', '010', '000', '010', '000'],
  'A': ['010', '101', '111', '101', '101'],
  'B': ['110', '101', '110', '101', '110'],
  'C': ['011', '100', '100', '100', '011'],
  'D': ['110', '101', '101', '101', '110'],
  'E': ['111', '100', '110', '100', '111'],
  'F': ['111', '100', '110', '100', '100'],
  'G': ['011', '100', '101', '101', '011'],
  'H': ['101', '101', '111', '101', '101'],
  'I': ['111', '010', '010', '010', '111'],
  'J': ['001', '001', '001', '101', '010'],
  'K': ['101', '101', '110', '101', '101'],
  'L': ['100', '100', '100', '100', '111'],
  'M': ['101', '111', '111', '101', '101'],
  'N': ['110', '101', '101', '101', '101'],
  'O': ['010', '101', '101', '101', '010'],
  'P': ['110', '101', '110', '100', '100'],
  'Q': ['010', '101', '101', '110', '011'],
  'R': ['110', '101', '110', '101', '101'],
  'S': ['011', '100', '010', '001', '110'],
  'T': ['111', '010', '010', '010', '010'],
  'U': ['101', '101', '101', '101', '111'],
  'V': ['101', '101', '101', '101', '010'],
  'W': ['101', '101', '111', '111', '101'],
  'X': ['101', '101', '010', '101', '101'],
  'Y': ['101', '101', '010', '010', '010'],
  'Z': ['111', '001', '010', '100', '111'],
  '+': ['000', '010', '111', '010', '000'],
  '-': ['000', '000', '111', '000', '000'],
};

function textWidth(str, scale) {
  let w = 0;
  for (const ch of str) w += ((GLYPHS[ch] ? 3 : 2) + 1) * scale;
  return w - scale;
}

function drawPixelText(ctx, str, cx, y, color, scale = 2) {
  let x = Math.round(cx - textWidth(str, scale) / 2);
  ctx.fillStyle = color;
  for (const ch of str) {
    const g = GLYPHS[ch];
    if (!g) {
      x += 3 * scale;
      continue;
    }
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 3; c++) {
        if (g[r][c] === '1') ctx.fillRect(x + c * scale, y + r * scale, scale, scale);
      }
    }
    x += 4 * scale;
  }
}

export function createFootballGame(canvas, hooks = {}) {
  const ctx = canvas.getContext('2d');
  const reducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // World state ------------------------------------------------------------
  let W = 480;
  let H = 160;
  let goalTop = 0;
  let goalBottom = 0;
  let FT = 0; // top edge of the playable grass strip
  let crowd = null;
  let tick = 0;

  const MATCH_SECONDS = 60;
  const SCORE_LIMIT = 3;

  const ball = { x: 0, y: 0, vx: 0, vy: 0, r: 3 };
  const you = { x: 0, y: 0, vx: 0, vy: 0, r: 5.5, speed: 2.7, anim: 0, moving: false, z: 0, vz: 0, kickReq: false, kickAnim: 0, wait: 0 };
  const cpu = { x: 0, y: 0, vx: 0, vy: 0, r: 5.5, speed: 2.35, anim: 0, moving: false, z: 0, vz: 0, kickReq: false, kickAnim: 0, wait: 0 };

  let state = hooks.startReady ? 'ready' : 'attract'; // ready | attract | countdown | playing | over
  let paused = false;
  let soundOn = true;
  let audio = null;
  const move = { x: 0, y: 0 };
  let scoreYou = 0;
  let scoreCpu = 0;
  let timeLeft = MATCH_SECONDS;
  let countdownT = 0;
  let result = null; // 'win' | 'lose' | 'draw'
  let rafId = 0;
  let lastT = 0;
  let running = false;
  let destroyed = false;
  let inView = true;

  let cpuLaneErr = 0;
  const keys = new Set();

  // Small synthesized sound effects (no audio files).
  function beep(freq, dur, type = 'square', vol = 0.05) {
    if (!soundOn || typeof window === 'undefined') return;
    try {
      if (!audio) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        audio = new AC();
      }
      if (audio.state === 'suspended') audio.resume();
      const o = audio.createOscillator();
      const g = audio.createGain();
      o.type = type;
      o.frequency.value = freq;
      g.gain.setValueAtTime(vol, audio.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + dur);
      o.connect(g);
      g.connect(audio.destination);
      o.start();
      o.stop(audio.currentTime + dur);
    } catch (e) {
      /* sound is optional */
    }
  }

  const emit = () => {
    if (hooks.onStateChange) hooks.onStateChange({ state, result, scoreYou, scoreCpu });
  };

  function layout() {
    const rect = canvas.getBoundingClientRect();
    const cssW = Math.max(1, rect.width);
    const cssH = Math.max(1, rect.height);
    W = 480;
    H = Math.max(120, Math.round((W * cssH) / cssW));
    if (canvas.width !== W || canvas.height !== H) {
      canvas.width = W;
      canvas.height = H;
    }
    FT = Math.round(H * 0.56);
    goalTop = FT + 2;
    goalBottom = H - 3;
    crowd = null;
  }

  function resetPositions(kickoffToYou) {
    ball.x = W / 2;
    ball.y = (FT + H) / 2;
    const a = (Math.random() - 0.5) * 0.9 + (kickoffToYou ? Math.PI : 0);
    // Straight line only: the ball travels along the x axis.
    ball.vx = (Math.cos(a) >= 0 ? 1 : -1) * 1.4;
    ball.vy = 0;
    you.x = W * 0.22;
    you.y = (FT + H) / 2;
    you.vx = you.vy = 0;
    you.z = you.vz = 0;
    cpu.x = W * 0.78;
    cpu.y = (FT + H) / 2;
    cpu.vx = cpu.vy = 0;
  }

  // Physics ----------------------------------------------------------------
  function steer(p, tx, ty, dt) {
    const dx = tx - p.x;
    const dy = ty - p.y;
    const d = Math.hypot(dx, dy);
    if (d > 2) {
      const s = p.speed * Math.min(1, d / 30);
      p.vx = (dx / d) * s;
      p.vy = (dy / d) * s;
    } else {
      p.vx *= 0.8;
      p.vy *= 0.8;
    }
    p.x = clamp(p.x + p.vx * dt, p.r, W - p.r);
    p.y = clamp(p.y + p.vy * dt, FT + 8, H - 3);
    p.moving = Math.hypot(p.vx, p.vy) > 0.4;
    p.anim += dt * (p.moving ? 1 : 0.25);
  }

  // The ball only ever travels along the x axis, in a level line between the
  // two goals. A player touching it blocks it (it stops dead). Pressing KICK
  // near it sends it straight at the other goal, along the kicker's own lane.
  function touchBall(p) {
    const dx = ball.x - p.x;
    const dy = ball.y - p.y;
    const reachY = p.z > 2 ? 16 : 9;
    // Kick.
    if (p.kickReq) {
      p.kickReq = false;
      if (Math.abs(dx) < 17 && Math.abs(dy) < reachY && !(p.cool > 0)) {
        const dir = p === you ? 1 : -1;
        ball.y = clamp(p.y, FT + 8, H - 6);
        const sp = p === you ? (p.z > 2 ? 8.5 : 7) : 4.6;
        ball.vx = dir * sp;
        ball.vy = 0;
        p.cool = 10;
        p.kickAnim = 10;
        cpuLaneErr = (Math.random() - 0.5) * 22;
        beep(p === you ? 520 : 420, 0.09);
        return;
      }
    }
    // Block: stop the ball against the player's body, no sideways push.
    if (Math.abs(dx) < ball.r + p.r && Math.abs(dy) < 6) {
      const side = ball.vx !== 0 ? -Math.sign(ball.vx) : Math.sign(dx) || 1;
      ball.x = p.x + side * (ball.r + p.r);
      if (Math.abs(ball.vx) > 0.5) beep(180, 0.06, 'triangle');
      ball.vx = 0;
    }
  }

  // Computer player. If the ball is coming at it, it slides sideways toward the
  // ball's lane, but slowly and with a small aiming error, so a shot from a
  // different lane gets through. If the ball is loose near it, it goes and
  // kicks it. Otherwise it drifts back to the middle of its half.
  function aiFor(p, defendsLeft, dt) {
    const toward = defendsLeft ? ball.vx < -2 : ball.vx > 2;
    const home = (FT + H) / 2;
    const homeX = defendsLeft ? W * 0.22 : W * 0.78;
    const quick = state !== 'playing';
    // Kick the ball once it has been in reach for a short moment.
    const nearBall = Math.abs(ball.x - p.x) < 15 && Math.abs(ball.y - p.y) < 8 && Math.abs(ball.vx) < 1;
    if (nearBall) {
      p.wait += dt;
      if (p.wait > (quick ? 6 : 24)) {
        p.kickReq = true;
        p.wait = 0;
      }
    } else p.wait = 0;
    if (toward) {
      const ty = ball.y + (quick ? 0 : cpuLaneErr);
      const vy = clamp(ty - p.y, -1, 1) * (quick ? 1.8 : 0.4);
      p.vx = 0;
      p.vy = vy;
      p.y = clamp(p.y + vy * dt, FT + 8, H - 6);
      p.x += (homeX - p.x) * 0.1 * dt;
    } else if (Math.abs(ball.vx) <= 2 || (defendsLeft ? ball.x < W * 0.4 : ball.x > W * 0.6)) {
      steer(p, ball.x + (defendsLeft ? -4 : 4), ball.y, dt);
      return;
    } else {
      steer(p, homeX, home, dt);
      return;
    }
    p.moving = Math.abs(p.vy) > 0.3;
    p.anim += dt * (p.moving ? 1 : 0.25);
  }

  function step(dt) {
    if (state === 'playing' || state === 'attract') {
      // Move players.
      if (state === 'playing') {
        let ix = 0;
        let iy = 0;
        if (keys.has('arrowleft') || keys.has('a')) ix -= 1;
        if (keys.has('arrowright') || keys.has('d')) ix += 1;
        if (keys.has('arrowup') || keys.has('w')) iy -= 1;
        if (keys.has('arrowdown') || keys.has('s')) iy += 1;
        if (Math.hypot(move.x, move.y) > 0.15) {
          steer(you, you.x + move.x * 30, you.y + move.y * 30, dt);
        } else if (ix || iy) {
          const n = Math.hypot(ix, iy);
          steer(you, you.x + (ix / n) * 30, you.y + (iy / n) * 30, dt);
        } else {
          steer(you, you.x, you.y, dt);
        }
        aiFor(cpu, false, dt);
      } else {
        aiFor(you, true, dt);
        aiFor(cpu, false, dt);
      }

      you.cool = Math.max(0, (you.cool || 0) - dt);
      cpu.cool = Math.max(0, (cpu.cool || 0) - dt);
      // Jump physics (visual hop; also widens the kick reach while airborne).
      if (you.z > 0 || you.vz > 0) {
        you.vz -= 0.55 * dt;
        you.z = Math.max(0, you.z + you.vz * dt);
        if (you.z === 0) you.vz = 0;
      }
      you.kickAnim = Math.max(0, you.kickAnim - dt);
      cpu.kickAnim = Math.max(0, cpu.kickAnim - dt);
      touchBall(you);
      touchBall(cpu);
      you.kickReq = false;
      cpu.kickReq = false;
      // Keep the two players from stacking on the same spot.
      const px = cpu.x - you.x;
      const py = cpu.y - you.y;
      const pd = Math.hypot(px, py) || 0.001;
      if (pd < you.r + cpu.r) {
        const push = (you.r + cpu.r - pd) / 2;
        you.x -= (px / pd) * push;
        you.y -= (py / pd) * push;
        cpu.x += (px / pd) * push;
        cpu.y += (py / pd) * push;
      }

      // Move ball.
      ball.x += ball.vx * dt;
      // The ball never leaves its lane: y stays fixed.

      // Top / bottom walls.
      if (ball.y < FT + ball.r) {
        ball.y = FT + ball.r;
        ball.vy = 0;
      }
      if (ball.y > H - ball.r) {
        ball.y = H - ball.r;
        ball.vy = 0;
      }

      // Left / right: a ball inside the goal mouth crosses the line and
      // scores; outside the mouth the side walls bounce it back.
      const inMouth = ball.y > goalTop && ball.y < goalBottom;
      if (ball.x < -2 && inMouth) return goal('cpu');
      if (ball.x > W + 2 && inMouth) return goal('you');
      if (!inMouth) {
        if (ball.x < ball.r) {
          ball.x = ball.r;
          ball.vx = Math.abs(ball.vx) * 0.72;
        }
        if (ball.x > W - ball.r) {
          ball.x = W - ball.r;
          ball.vx = -Math.abs(ball.vx) * 0.72;
        }
      }

      // Keep the attract demo lively if the ball stalls.
      if (state === 'attract' && Math.abs(ball.vx) < 0.25) {
        ball.vx = (Math.random() < 0.5 ? -1 : 1) * 1.5;
        ball.vy = 0;
      }
    }

    if (state === 'countdown') {
      countdownT -= dt / 60;
      if (countdownT <= 0) {
        state = 'playing';
        emit();
      }
    }
  }

  function goal(who) {
    if (state === 'attract') {
      resetPositions(who === 'you');
      return;
    }
    if (who === 'you') scoreYou += 1;
    else scoreCpu += 1;
    beep(who === 'you' ? 740 : 220, 0.35, 'sawtooth');
    emit();
    if (scoreYou >= SCORE_LIMIT || scoreCpu >= SCORE_LIMIT) return finish();
    resetPositions(who === 'cpu');
    state = 'countdown';
    countdownT = 1.2;
    emit();
  }

  function finish() {
    state = 'over';
    beep(330, 0.5, 'triangle');
    result = scoreYou > scoreCpu ? 'win' : scoreYou < scoreCpu ? 'lose' : 'draw';
    emit();
  }

  // Rendering --------------------------------------------------------------
  // Crowd: a mosaic of dark purple blocks with bright "faces", built once per
  // layout and shimmered a little each frame.
  function buildCrowd() {
    const c = document.createElement('canvas');
    c.width = W;
    c.height = FT;
    const g = c.getContext('2d');
    let seed = 7;
    const rnd = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    const base = ['#3a1840', '#4a1d4a', '#2c1236', '#5a2150'];
    const pops = ['#e0a030', '#2fa58a', '#d8d0c0', '#c4513a', '#e8c24a'];
    for (let y = 0; y < FT; y += 4) {
      for (let x = 0; x < W; x += 4) {
        g.fillStyle = base[Math.floor(rnd() * base.length)];
        g.fillRect(x, y, 4, 4);
        if (y > 14 && rnd() < 0.2) {
          g.fillStyle = pops[Math.floor(rnd() * pops.length)];
          g.fillRect(x + 1, y + 1, 2, 2);
        }
      }
    }
    crowd = c;
  }

  const SLOGAN = 'LEARN + BUILD + SHIP + REPEAT + ';

  function drawPitch() {
    if (!crowd) buildCrowd();
    ctx.drawImage(crowd, 0, 0);
    // Shimmer: a few random crowd pixels flicker.
    for (let i = 0; i < 10; i++) {
      const x = Math.floor(Math.random() * (W / 4)) * 4 + 1;
      const y = 16 + Math.floor(Math.random() * Math.max(1, (FT - 22) / 4)) * 4 + 1;
      ctx.fillStyle = Math.random() < 0.5 ? '#e8c24a' : '#d8d0c0';
      ctx.fillRect(x, y, 2, 2);
    }
    // Floodlights.
    ctx.fillStyle = '#f5ecd0';
    ctx.fillRect(Math.round(W * 0.2), 2, 14, 4);
    ctx.fillRect(Math.round(W * 0.8) - 14, 2, 14, 4);

    // Ad board with scrolling slogan.
    const bh = 14;
    const by = FT - bh;
    ctx.fillStyle = '#1b1a1c';
    ctx.fillRect(0, by, W, bh);
    ctx.fillStyle = '#d4602a';
    ctx.fillRect(0, by, W, 1);
    const tw = textWidth(SLOGAN, 2) + 6;
    const off = (tick * 0.5) % tw;
    for (let x = -off; x < W; x += tw) {
      drawPixelText(ctx, SLOGAN, x + tw / 2, by + 3, '#e8b238', 2);
    }

    // Grass with checker mowing.
    const gh = H - FT;
    ctx.fillStyle = '#2f7a3f';
    ctx.fillRect(0, FT, W, gh);
    ctx.fillStyle = '#286b36';
    const sq = 12;
    for (let x = 0, i = 0; x < W; x += sq, i++) {
      for (let y = FT, j = 0; y < H; y += sq, j++) {
        if ((i + j) % 2 === 0) ctx.fillRect(x, y, sq, Math.min(sq, H - y));
      }
    }

    // Lines.
    ctx.strokeStyle = 'rgba(235,235,215,0.8)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(Math.round(W / 2) + 0.5, FT);
    ctx.lineTo(Math.round(W / 2) + 0.5, H);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(W / 2, FT + gh / 2, 22, gh * 0.4, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeRect(0.5, FT + gh * 0.25, 22, gh * 0.55);
    ctx.strokeRect(W - 22.5, FT + gh * 0.25, 22, gh * 0.55);

    // Goals with nets.
    for (const gx of [0, W - 10]) {
      ctx.fillStyle = '#22252a';
      ctx.fillRect(gx, FT - 8, 10, H - FT + 8);
      ctx.fillStyle = 'rgba(235,235,225,0.35)';
      for (let y = FT - 6; y < H; y += 3) ctx.fillRect(gx, y, 10, 1);
      for (let x = gx; x < gx + 10; x += 3) ctx.fillRect(x, FT - 6, 1, H - FT + 6);
      ctx.fillStyle = '#efe8d4';
      ctx.fillRect(gx === 0 ? 9 : W - 11, FT - 8, 2, H - FT + 8);
    }

    // Scoreboard.
    const label = `YOU ${scoreYou}:${scoreCpu} CPU`;
    const lw = textWidth(label, 2) + 14;
    const lx = Math.round(W / 2 - lw / 2);
    ctx.fillStyle = '#d4602a';
    ctx.fillRect(lx - 2, 2, lw + 4, 17);
    ctx.fillStyle = '#14120f';
    ctx.fillRect(lx, 4, lw, 13);
    drawPixelText(ctx, label, W / 2, 7, '#5fe3a1', 2);
  }

  function drawPlayer(p, shirt, skin, hair) {
    const x = Math.round(p.x);
    const y = Math.round(p.y) - Math.round(p.z || 0);
    const f = Math.floor(p.anim * 6) % 2;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(x - 4, Math.round(p.y) + 1, 9, 2);
    ctx.fillStyle = skin; // legs
    ctx.fillRect(x - 3, y - 4, 2, 4 + f);
    ctx.fillRect(x + 1, y - 4, 2, 5 - f);
    if (p.kickAnim > 0) ctx.fillRect(x + (p === you ? 3 : -5), y - 3, 3, 2);
    ctx.fillStyle = '#f2f0e6'; // shorts
    ctx.fillRect(x - 3, y - 7, 6, 3);
    ctx.fillStyle = shirt; // shirt
    ctx.fillRect(x - 3, y - 13, 6, 6);
    ctx.fillRect(x - 5, y - 12, 2, 4);
    ctx.fillRect(x + 3, y - 12, 2, 4);
    ctx.fillStyle = skin; // head
    ctx.fillRect(x - 2, y - 18, 4, 5);
    ctx.fillStyle = hair;
    ctx.fillRect(x - 2, y - 19, 4, 2);
  }

  function draw() {
    drawPitch();
    const order = you.y < cpu.y ? [[you, '#e8742a', '#c98a5e', '#1c1612'], [cpu, '#1f9d6b', '#e0b08a', '#3a2a1c']] : [[cpu, '#1f9d6b', '#e0b08a', '#3a2a1c'], [you, '#e8742a', '#c98a5e', '#1c1612']];
    // Ball drawn between players by depth.
    const bx = Math.round(ball.x);
    const by = Math.round(ball.y);
    for (const [p, a, b, c] of order) {
      if (p.y > ball.y || p === order[0][0]) drawPlayer(p, a, b, c);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fillRect(bx - 2, by, 5, 2);
    ctx.fillStyle = '#f5f2e8';
    ctx.fillRect(bx - 3, by - 6, 6, 6);
    ctx.fillStyle = '#26221c';
    ctx.fillRect(bx - 1, by - 4, 2, 2);
    for (const [p, a, b, c] of order) {
      if (!(p.y > ball.y || p === order[0][0])) drawPlayer(p, a, b, c);
    }

    if (state === 'playing') {
      const t = String(Math.max(0, Math.ceil(timeLeft)));
      drawPixelText(ctx, t, W / 2, 22, '#f5f2e8', 2);
    }
    if (state === 'countdown') {
      const n = Math.max(1, Math.ceil(countdownT));
      drawPixelText(ctx, String(n), W / 2, FT - 32, '#f5f2e8', 6);
    }
    if (state === 'attract' && (Math.floor(tick / 30) % 2 === 0)) {
      drawPixelText(ctx, 'GO!', W / 2, 24, '#e8c24a', 3);
    }
  }

  // Main loop --------------------------------------------------------------
  function frame(t) {
    if (destroyed || !running) return;
    rafId = requestAnimationFrame(frame);
    if (state === 'ready') {
      draw();
      return;
    }
    const dt = clamp((t - lastT) / 16.667, 0.25, 3);
    lastT = t;
    tick += dt;
    const n = Math.max(1, Math.ceil(dt));
    for (let k = 0; k < n; k++) step(dt / n);
    if (state === 'playing') {
      timeLeft -= dt / 60;
      if (timeLeft <= 0) finish();
    }
    draw();
  }

  function kick() {
    if (state === 'playing') you.kickReq = true;
  }
  function jump() {
    if (state === 'playing' && you.z === 0) {
      you.vz = 4.2;
      you.z = 0.01;
      beep(300, 0.07, 'triangle');
    }
  }

  function startLoop() {
    // Idle ('ready') screens are drawn once and never animate: the loop only
    // runs while a match is actually being played.
    if (paused || running || state === 'ready') return;
    running = true;
    lastT = performance.now();
    cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(frame);
  }

  function stopLoop() {
    running = false;
    cancelAnimationFrame(rafId);
  }

  // Events -----------------------------------------------------------------
  function onKeyDown(e) {
    const k = e.key.toLowerCase();
    if (state !== 'playing') return;
    if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', 'w', 'a', 's', 'd'].includes(k)) {
      e.preventDefault();
      keys.add(k);
    } else if (k === ' ' || k === 'k') {
      e.preventDefault();
      kick();
    } else if (k === 'j' || k === 'shift') {
      e.preventDefault();
      jump();
    }
  }
  function onKeyUp(e) {
    keys.delete(e.key.toLowerCase());
  }
  function onResize() {
    layout();
    // Nothing is animating in the idle state, so repaint the cleared canvas.
    if (!running) draw();
  }
  function onVisibility() {
    if (document.hidden) stopLoop();
    else if (inView && !reducedMotionGate()) startLoop();
  }

  let observer = null;
  let sizeObserver = null;
  function reducedMotionGate() {
    // Reduced motion: no ambient animation, but a user-started game still runs.
    return reducedMotion && state === 'attract';
  }

  // Public API ---------------------------------------------------------------
  function start() {
    scoreYou = 0;
    scoreCpu = 0;
    timeLeft = MATCH_SECONDS;
    result = null;
    keys.clear();
    move.x = move.y = 0;
    you.kickReq = cpu.kickReq = false;
    resetPositions(true);
    state = 'countdown';
    countdownT = 3;
    beep(660, 0.12);
    emit();
    startLoop();
  }

  layout();
  resetPositions(true);
  draw();

  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('resize', onResize);
    document.addEventListener('visibilitychange', onVisibility);
    if ('IntersectionObserver' in window) {
      observer = new IntersectionObserver((entries) => {
        inView = entries[0].isIntersecting;
        if (inView) {
          onResize();
          if (!reducedMotionGate()) startLoop();
        } else stopLoop();
      });
      if (canvas.parentElement) observer.observe(canvas.parentElement);
    }
    if ('ResizeObserver' in window) {
      sizeObserver = new ResizeObserver(() => onResize());
      sizeObserver.observe(canvas);
    }
  }

  if (!reducedMotionGate()) startLoop();
  emit();

  return {
    start,
    kick,
    jump,
    setMove(x, y) {
      move.x = clamp(x, -1, 1);
      move.y = clamp(y, -1, 1);
    },
    setSound(v) {
      soundOn = !!v;
    },
    pause() {
      paused = true;
      stopLoop();
    },
    resume() {
      paused = false;
      if (inView && !reducedMotionGate()) startLoop();
    },
    getState: () => ({ state, result, scoreYou, scoreCpu }),
    destroy() {
      destroyed = true;
      running = false;
      cancelAnimationFrame(rafId);
      keys.clear();
      if (audio) {
        try { audio.close(); } catch (e) { /* ignore */ }
        audio = null;
      }
      soundOn = false;
      if (typeof window !== 'undefined') {
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);
        window.removeEventListener('resize', onResize);
        document.removeEventListener('visibilitychange', onVisibility);
      }
      if (observer) observer.disconnect();
      if (sizeObserver) sizeObserver.disconnect();
    },
  };
}
