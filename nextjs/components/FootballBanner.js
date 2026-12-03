'use client';

import { useEffect, useRef, useState } from 'react';
import { createFootballGame } from './football-engine';

const MESSAGES = {
  win: 'You win. Rematch?',
  lose: 'CPU takes it. Again?',
  draw: 'Dead level. Tiebreak?',
};

export default function FootballBanner() {
  const canvasRef = useRef(null);
  const gameRef = useRef(null);
  const [ui, setUi] = useState({ state: 'attract', result: null });

  useEffect(() => {
    if (!canvasRef.current) return undefined;
    const game = createFootballGame(canvasRef.current, { onStateChange: setUi });
    gameRef.current = game;
    return () => game.destroy();
  }, []);

  const playing = ui.state === 'playing' || ui.state === 'countdown';

  return (
    <div
      className={`hero-banner football-banner${playing ? ' football-live' : ''}`}
      role="img"
      aria-label="Pixel football match banner - press play for a game against the computer"
    >
      <canvas ref={canvasRef} className="football-canvas" />
      <span className="football-tag">
        <span className="football-tag-dot" aria-hidden="true" />
        {playing ? 'You vs CPU' : 'Pixel football'}
      </span>
      {!playing && (
        <div
          className="football-overlay"
          onClick={() => gameRef.current && gameRef.current.start()}
        >
          {ui.state === 'over' && (
            <p className="football-result">{MESSAGES[ui.result] || 'Full time.'}</p>
          )}
          <button
            type="button"
            className="football-play"
            onClick={() => gameRef.current && gameRef.current.start()}
            aria-label="Play football against the computer"
          >
            {ui.state === 'over' ? 'Play again' : 'Play'}
          </button>
        </div>
      )}
      {ui.state === 'playing' && (
        <span className="football-hint">Arrows / WASD or drag to move</span>
      )}
    </div>
  );
}
