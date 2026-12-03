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
    goalTop = H / 2 - H * 0.17;
    goalBottom = H / 2 + H * 0.17;
  }

  function resetPositions(kickoffToYou) {
    ball.x = W / 2;
    ball.y = H / 2;
    const a = (Math.random() - 0.5) * 0.9 + (kickoffToYou ? Math.PI : 0);
    ball.vx = Math.cos(a) * 1.4;
    ball.vy = Math.sin(a) * 1.4;
    you.x = W * 0.22;
    you.y = H / 2;
    you.vx = you.vy = 0;
    cpu.x = W * 0.78;
    cpu.y = H / 2;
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
    p.y = clamp(p.y + p.vy * dt, p.r, H - p.r);
    p.moving = Math.hypot(p.vx, p.vy) > 0.4;
    p.anim += dt * (p.moving ? 1 : 0.25);
  }

  function collideBall(p) {
    const dx = ball.x - p.x;
    const dy = ball.y - p.y;
    const d = Math.hypot(dx, dy) || 0.001;
    const minD = ball.r + p.r;
    if (d >= minD) return;
    const nx = dx / d;
    const ny = dy / d;
    ball.x = p.x + nx * minD;
    ball.y = p.y + ny * minD;
    const pSpeed = Math.hypot(p.vx, p.vy);
    const kick = 2.2 + pSpeed * 1.25;
    ball.vx = nx * kick + p.vx * 0.55;
    ball.vy = ny * kick + p.vy * 0.55;
    const s = Math.hypot(ball.vx, ball.vy);
    const max = 9.5;
    if (s > max) {
      ball.vx = (ball.vx / s) * max;
      ball.vy = (ball.vy / s) * max;
    }
  }

  function aiFor(p, defendsLeft, dt) {
    // Always press. Stand on the goal side of the ball so contact knocks it
    // toward the other end; the speed gap vs the player keeps it beatable.
    steer(p, ball.x + (defendsLeft ? -4 : 4), ball.y, dt);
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

      collideBall(you);
      collideBall(cpu);

      // Move ball.
      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;
      ball.vx *= Math.pow(0.992, dt);
      ball.vy *= Math.pow(0.992, dt);

      // Top / bottom walls.
      if (ball.y < ball.r) {
        ball.y = ball.r;
        ball.vy = Math.abs(ball.vy) * 0.72;
      }
      if (ball.y > H - ball.r) {
        ball.y = H - ball.r;
        ball.vy = -Math.abs(ball.vy) * 0.72;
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
      if (state === 'attract' && Math.hypot(ball.vx, ball.vy) < 0.25) {
        ball.vx = (Math.random() - 0.5) * 2;
        ball.vy = (Math.random() - 0.5) * 2;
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
  function drawPitch() {
    // Grass with mown stripes.
    ctx.fillStyle = '#2e8b46';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#2a8040';
    const stripe = Math.max(12, Math.round(W / 14));
    for (let x = 0; x < W; x += stripe * 2) ctx.fillRect(x, 0, stripe, H);

    // Lines.
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.fillRect(Math.round(W / 2) - 1, 4, 2, H - 8);
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(W / 2, H / 2, H * 0.18, 0, Math.PI * 2);
    ctx.stroke();

    // Goals.
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fillRect(0, goalTop, 3, goalBottom - goalTop);
    ctx.fillRect(W - 3, goalTop, 3, goalBottom - goalTop);
  }

  function drawPlayer(p, shirt, skin) {
    const x = Math.round(p.x);
    const y = Math.round(p.y);
    const stepFrame = Math.floor(p.anim * 6) % 2;
    // Legs.
    ctx.fillStyle = '#26221c';
    ctx.fillRect(x - 3, y + 2, 2, 3 + stepFrame);
    ctx.fillRect(x + 1, y + 2, 2, 4 - stepFrame);
    // Shirt.
    ctx.fillStyle = shirt;
    ctx.fillRect(x - 4, y - 3, 8, 6);
    // Head.
    ctx.fillStyle = skin;
    ctx.fillRect(x - 2, y - 7, 4, 4);
  }

  function draw() {
    drawPitch();
    drawPlayer(you, '#c65d3f', '#e8b48a');
    drawPlayer(cpu, '#3d4f7c', '#d9a06b');
    // Ball.
    ctx.fillStyle = '#f5f2e8';
    ctx.fillRect(Math.round(ball.x) - 2, Math.round(ball.y) - 2, 4, 4);
    ctx.fillStyle = '#26221c';
    ctx.fillRect(Math.round(ball.x) - 1, Math.round(ball.y) - 1, 2, 2);

    // HUD.
    if (state === 'playing' || state === 'countdown' || state === 'over') {
      const score = `${scoreYou}:${scoreCpu}`;
      const sw = textWidth(score, 2) + 10;
      ctx.fillStyle = 'rgba(20,18,14,0.72)';
      ctx.fillRect(Math.round(W / 2 - sw / 2), 5, sw, 13);
      drawPixelText(ctx, score, W / 2, 8, '#f5f2e8', 2);

      const t = String(Math.max(0, Math.ceil(timeLeft)));
      const tw = textWidth(t, 2) + 10;
      ctx.fillStyle = 'rgba(20,18,14,0.72)';
      ctx.fillRect(W - tw - 6, 5, tw, 13);
      drawPixelText(ctx, t, W - tw / 2 - 6, 8, '#f5f2e8', 2);
    }
    if (state === 'countdown') {
      const n = Math.max(1, Math.ceil(countdownT));
      drawPixelText(ctx, String(n), W / 2, H / 2 - 16, '#f5f2e8', 7);
    }
  }

  // Main loop --------------------------------------------------------------
  function frame(t) {
    if (destroyed) return;
    rafId = requestAnimationFrame(frame);
    if (!running) return;
    const dt = clamp((t - lastT) / 16.667, 0.25, 3);
    lastT = t;
    step(dt);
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
    if (!pointer.active) return;
    Object.assign(pointer, toWorld(e));
  }
  function onPointerUp() {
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
