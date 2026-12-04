'use client';

import { useEffect, useRef, useState } from 'react';
import { createFootballGame } from './football-engine';

const MESSAGES = {
  win: 'You win!',
  lose: 'CPU takes it.',
  draw: 'Dead level.',
};

// Pop-up match view: title bar with sound + close, the pitch, a KICK OFF start
// screen, an on-screen joystick and JUMP / KICK buttons.
function FootballModal({ onClose }) {
  const canvasRef = useRef(null);
  const gameRef = useRef(null);
  const knobRef = useRef(null);
  const ringRef = useRef(null);
  const stickId = useRef(null);
  const [ui, setUi] = useState({ state: 'ready', result: null, scoreYou: 0, scoreCpu: 0 });
  const [sound, setSound] = useState(true);

  useEffect(() => {
    if (!canvasRef.current) return undefined;
    const game = createFootballGame(canvasRef.current, { onStateChange: setUi, startReady: true });
    gameRef.current = game;
    return () => game.destroy();
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  useEffect(() => {
    if (gameRef.current) gameRef.current.setSound(sound);
  }, [sound]);

  const playing = ui.state === 'playing' || ui.state === 'countdown';

  const stick = (e) => {
    const ring = ringRef.current;
    if (!ring || !gameRef.current) return;
    const rect = ring.getBoundingClientRect();
    const max = rect.width * 0.3;
    let dx = e.clientX - (rect.left + rect.width / 2);
    let dy = e.clientY - (rect.top + rect.height / 2);
    const d = Math.hypot(dx, dy);
    if (d > max) {
      dx = (dx / d) * max;
      dy = (dy / d) * max;
    }
    if (knobRef.current) knobRef.current.style.transform = `translate(${dx}px, ${dy}px)`;
    gameRef.current.setMove(dx / max, dy / max);
  };
  const stickEnd = () => {
    stickId.current = null;
    if (knobRef.current) knobRef.current.style.transform = 'translate(0, 0)';
    if (gameRef.current) gameRef.current.setMove(0, 0);
  };

  return (
    <div className="fb-backdrop" role="dialog" aria-modal="true" aria-label="Football game"
      onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="fb-modal">
        <div className="fb-head">
          <span className="fb-title">Football · First to 3 wins</span>
          <button type="button" className="fb-icon" aria-label={sound ? 'Mute sound' : 'Turn sound on'}
            onClick={() => setSound((v) => !v)}>
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M4 9v6h4l5 4V5L8 9H4z" />
              {sound ? <path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11" /> : <path d="M17 9l5 6M22 9l-5 6" />}
            </svg>
          </button>
          <button type="button" className="fb-icon" aria-label="Close game" onClick={onClose}>
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>

        <div className="fb-stage">
          <canvas ref={canvasRef} className="fb-canvas" />
          {!playing && (
            <div className="fb-start">
              {ui.state === 'over' ? (
                <>
                  <p className="fb-sub">Full time {ui.scoreYou}:{ui.scoreCpu}</p>
                  <p className="fb-big">{MESSAGES[ui.result] || 'Full time.'}</p>
                </>
              ) : (
                <>
                  <p className="fb-sub">You vs <span>CPU</span></p>
                  <p className="fb-big">First to 3 goals wins</p>
                </>
              )}
              <button type="button" className="fb-kickoff"
                onClick={() => gameRef.current && gameRef.current.start()}>
                {ui.state === 'over' ? 'Play again' : 'Kick off'}
              </button>
            </div>
          )}
        </div>

        <div className="fb-controls">
          <div ref={ringRef} className="fb-stick" aria-label="Move joystick"
            onPointerDown={(e) => {
              stickId.current = e.pointerId;
              e.currentTarget.setPointerCapture(e.pointerId);
              stick(e);
            }}
            onPointerMove={(e) => stickId.current === e.pointerId && stick(e)}
            onPointerUp={stickEnd}
            onPointerCancel={stickEnd}>
            <div ref={knobRef} className="fb-knob" />
          </div>
          <div className="fb-buttons">
            <button type="button" className="fb-btn fb-jump"
              onPointerDown={(e) => { e.preventDefault(); gameRef.current && gameRef.current.jump(); }}>
              Jump
            </button>
            <button type="button" className="fb-btn fb-kick"
              onPointerDown={(e) => { e.preventDefault(); gameRef.current && gameRef.current.kick(); }}>
              Kick
            </button>
          </div>
        </div>
        <p className="fb-keys">Keys: arrows / WASD move · Space kick · J jump</p>
      </div>
    </div>
  );
}

export default function FootballBanner() {
  const canvasRef = useRef(null);
  const gameRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [clock, setClock] = useState('');

  useEffect(() => {
    if (!canvasRef.current) return undefined;
    const game = createFootballGame(canvasRef.current, { startReady: true });
    gameRef.current = game;
    return () => game.destroy();
  }, []);

  useEffect(() => {
    const g = gameRef.current;
    if (!g) return;
    if (open) g.pause();
    else g.resume();
  }, [open]);

  useEffect(() => {
    const tick = () => setClock(new Date().toLocaleTimeString('en-GB'));
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, []);

  return (
    <>
      <div
        className="hero-banner football-banner"
        role="img"
        aria-label="Pixel football banner - press play to open a game against the computer"
      >
        <canvas ref={canvasRef} className="football-canvas" />
        <span className="football-tag">
          <span className="football-tag-dot" aria-hidden="true" />
          {clock}
        </span>
        <div className="football-overlay" onClick={() => setOpen(true)}>
          <button type="button" className="football-play" onClick={() => setOpen(true)}
            aria-label="Open the football game">
            Play
          </button>
        </div>
      </div>
      {open && <FootballModal onClose={() => setOpen(false)} />}
    </>
  );
}
