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
  const you = { x: 0, y: 0, vx: 0, vy: 0, r: 5.5, speed: 2.7, anim: 0, moving: false };
  const cpu = { x: 0, y: 0, vx: 0, vy: 0, r: 5.5, speed: 2.35, anim: 0, moving: false };

  let state = 'attract'; // attract | countdown | playing | over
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
  const pointer = { active: false, x: 0, y: 0 };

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
    ball.laneY = null;
    const a = (Math.random() - 0.5) * 0.9 + (kickoffToYou ? Math.PI : 0);
    // Straight line only: the ball travels along the x axis.
    ball.vx = (Math.cos(a) >= 0 ? 1 : -1) * 1.4;
    ball.vy = 0;
    you.x = W * 0.22;
    you.y = (FT + H) / 2;
    you.vx = you.vy = 0;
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

  function collideBall(p) {
    const dx = ball.x - p.x;
    const dy = ball.y - p.y;
    const d = Math.hypot(dx, dy) || 0.001;
    const minD = ball.r + p.r;
    if (p.cool > 0) {
      return;
    }
    if (d >= minD) return;
    const nx = dx / d;
    const ny = dy / d;
    ball.x = p.x + nx * minD;
    ball.y = p.y + ny * minD;
    // Straight shot: the ball leaves along the player's own lane, level toward
    // the opponent's goal (you kick right, the CPU kicks left). It never
    // angles to the sides, so a shot scores unless the other player is in
    // the same lane to stop it.
    const dir = p === you ? 1 : -1;
    let lane = clamp(p.y, FT + 8, H - 6);
    const other = p === you ? cpu : you;
    if (Math.abs(other.y - lane) < 20) {
      // Shots are aimed away from the other player's lane, so nobody can
      // block every shot just by standing in the middle.
      lane = other.y > (FT + H) / 2 ? other.y - 30 : other.y + 30;
      lane = clamp(lane, FT + 8, H - 6);
    }
    ball.y = clamp(p.y, FT + 8, H - 6);
    ball.laneY = lane;
    ball.vx = dir * (p === you ? 7 : 4.4);
    ball.vy = 0;
    cpuLaneErr = (Math.random() - 0.5) * 22;
    p.cool = 14; // frames before this player can touch the ball again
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
        if (pointer.active) {
          steer(you, pointer.x, pointer.y, dt);
        } else if (ix || iy) {
          const n = Math.hypot(ix, iy);
          steer(you, you.x + (ix / n) * 20, you.y + (iy / n) * 20, dt);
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
      collideBall(you);
      collideBall(cpu);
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
      // Slide quickly into the chosen lane right after a kick; the ball
      // never moves sideways after that.
      if (ball.laneY != null) {
        const dy = ball.laneY - ball.y;
        if (Math.abs(dy) <= 3.5 * dt) {
          ball.y = ball.laneY;
          ball.laneY = null;
        } else ball.y += Math.sign(dy) * 3.5 * dt;
      }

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
    emit();
    if (scoreYou >= SCORE_LIMIT || scoreCpu >= SCORE_LIMIT) return finish();
    resetPositions(who === 'cpu');
    state = 'countdown';
    countdownT = 1.2;
    emit();
  }

  function finish() {
    state = 'over';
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
    const y = Math.round(p.y);
    const f = Math.floor(p.anim * 6) % 2;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(x - 4, y + 1, 9, 2);
    ctx.fillStyle = skin; // legs
    ctx.fillRect(x - 3, y - 4, 2, 4 + f);
    ctx.fillRect(x + 1, y - 4, 2, 5 - f);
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
    if (destroyed) return;
    rafId = requestAnimationFrame(frame);
    if (!running) return;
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

  function startLoop() {
    if (running) return;
    running = true;
    lastT = performance.now();
  }

  function stopLoop() {
    running = false;
  }

  // Events -----------------------------------------------------------------
  function onKeyDown(e) {
    const k = e.key.toLowerCase();
    if (state !== 'playing') return;
    if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', 'w', 'a', 's', 'd'].includes(k)) {
      e.preventDefault();
      keys.add(k);
    }
  }
  function onKeyUp(e) {
    keys.delete(e.key.toLowerCase());
  }
  function toWorld(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * W,
      y: ((e.clientY - rect.top) / rect.height) * H,
    };
  }
  function onPointerDown(e) {
    if (state !== 'playing') return;
    pointer.active = true;
    Object.assign(pointer, toWorld(e));
    canvas.setPointerCapture && canvas.setPointerCapture(e.pointerId);
  }
  function onPointerMove(e) {
    // A mouse steers just by moving over the pitch (no need to hold a button).
    // Touch only reports moves while a finger is down.
    if (!pointer.active) {
      if (state !== 'playing' || e.pointerType === 'touch') return;
      pointer.active = true;
    }
    Object.assign(pointer, toWorld(e));
  }
  function onPointerUp(e) {
    // Releasing a mouse button keeps steering with the cursor; lifting a finger stops.
    if (e && e.pointerType === 'mouse' && e.type === 'pointerup') return;
    pointer.active = false;
  }

  function onVisibility() {
    if (document.hidden) stopLoop();
    else if (inView && !reducedMotionGate()) startLoop();
  }

  let observer = null;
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
    pointer.active = false;
    keys.clear();
    resetPositions(true);
    state = 'countdown';
    countdownT = 3;
    emit();
    startLoop();
  }

  layout();
  resetPositions(true);
  draw();

  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('resize', layout);
    document.addEventListener('visibilitychange', onVisibility);
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);
    if ('IntersectionObserver' in window) {
      observer = new IntersectionObserver((entries) => {
        inView = entries[0].isIntersecting;
        if (inView) {
          layout();
          if (!reducedMotionGate()) startLoop();
        } else stopLoop();
      });
      if (canvas.parentElement) observer.observe(canvas.parentElement);
    }
  }

  rafId = requestAnimationFrame(frame);
  if (!reducedMotionGate()) startLoop();
  emit();

  return {
    start,
    getState: () => ({ state, result, scoreYou, scoreCpu }),
    destroy() {
      destroyed = true;
      cancelAnimationFrame(rafId);
      if (typeof window !== 'undefined') {
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);
        window.removeEventListener('resize', layout);
        document.removeEventListener('visibilitychange', onVisibility);
        canvas.removeEventListener('pointerdown', onPointerDown);
        canvas.removeEventListener('pointermove', onPointerMove);
        canvas.removeEventListener('pointerup', onPointerUp);
        canvas.removeEventListener('pointercancel', onPointerUp);
      }
      if (observer) observer.disconnect();
    },
  };
}
