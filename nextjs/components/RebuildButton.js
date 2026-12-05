'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

const SELECTOR = 'header, section, h1, h2, h3, p, a, button, img, canvas, li';
const MAX_LAYERS = 400;
const NOTES = [
  ['.hero-banner', 'Hero banner (game)', 'down'],
  ['.hero-head .avatar-button', 'Profile photo', 'left'],
  ['h1.name', 'Name + verified badge', 'up'],
  ['.statement', 'Headline', 'left'],
  ['.primary-action', 'Main button', 'up'],
  ['.social-rail', 'Social links', 'down'],
];

export default function RebuildButton() {
  const [on, setOn] = useState(false);
  const [boxes, setBoxes] = useState([]);
  const [tour, setTour] = useState(-1);
  const [notes, setNotes] = useState([]);
  const [muted, setMuted] = useState(false);
  const [secs, setSecs] = useState(0);
  const sections = useRef([]);
  const audio = useRef(null);
  const mutedRef = useRef(false);

  const blip = useCallback((freq, dur = 0.09) => {
    const ctx = audio.current;
    if (!ctx || mutedRef.current) return;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.04, ctx.currentTime + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    o.connect(g).connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + dur + 0.02);
  }, []);

  function open() {
    // Audio starts only here, after the user clicked.
    if (!audio.current && typeof window !== 'undefined') {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audio.current = new AC();
    }
    if (audio.current && audio.current.state === 'suspended') audio.current.resume();
    setOn(true);
    setTimeout(() => blip(520), 0);
    setTimeout(() => blip(780), 90);
  }

  function toggleMute() {
    mutedRef.current = !mutedRef.current;
    setMuted(mutedRef.current);
  }

  const measure = useCallback(() => {
    const list = [];
    document.querySelectorAll(`main ${SELECTOR}, header`).forEach((el) => {
      if (el.closest('.rebuild-ui')) return;
      const r = el.getBoundingClientRect();
      if (r.width < 8 || r.height < 8) return;
      if (r.bottom < 0 || r.top > window.innerHeight) return;
      list.push({
        x: r.left,
        y: r.top,
        w: Math.round(r.width),
        h: Math.round(r.height),
        tag: el.tagName.toLowerCase(),
      });
    });
    setBoxes(list.slice(0, MAX_LAYERS));
    const n = [];
    NOTES.forEach(([sel, label, dir]) => {
      const el = document.querySelector(sel);
      if (!el) return;
      if (window.innerWidth < 640 && !['Profile photo', 'Headline'].includes(label)) return;
      const r = el.getBoundingClientRect();
      if (r.width < 8 || r.bottom < 40 || r.top > window.innerHeight - 40) return;
      n.push({ label, dir, x: r.left, y: r.top, w: r.width, h: r.height });
    });
    setNotes(n);
  }, []);

  useEffect(() => {
    if (!on) return undefined;
    sections.current = Array.from(document.querySelectorAll('main section'));
    measure();
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setOn(false);
        setTour(-1);
      }
    };
    window.addEventListener('scroll', measure, { passive: true });
    window.addEventListener('resize', measure);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('scroll', measure);
      window.removeEventListener('resize', measure);
      window.removeEventListener('keydown', onKey);
    };
  }, [on, measure]);

  useEffect(() => {
    if (!on) return undefined;
    setSecs(0);
    const id = setInterval(() => setSecs((n) => n + 1), 1000);
    return () => clearInterval(id);
  }, [on]);

  useEffect(() => {
    if (tour < 0) return undefined;
    const el = sections.current[tour];
    if (!el) {
      setTour(-1);
      return undefined;
    }
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    blip(440 + tour * 90, 0.12);
    const t = setTimeout(() => setTour((n) => (n + 1 < sections.current.length ? n + 1 : -1)), 2200);
    return () => clearTimeout(t);
  }, [tour, blip]);

  function close() {
    blip(600, 0.08);
    setTimeout(() => blip(400, 0.1), 80);
    setOn(false);
    setTour(-1);
  }

  return (
    <div className="rebuild-ui">
      {!on && (
        <button type="button" className="rebuild-fab" onClick={open}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M4 2l16 9-7 2-3 7z" />
          </svg>
          Rebuild this page
        </button>
      )}
      {on && (
        <>
          <div className="rebuild-overlay" aria-hidden="true">
            {boxes.map((b, i) => (
              <div
                key={i}
                className={`rebuild-box rebuild-${b.tag}`}
                style={{ left: b.x, top: b.y, width: b.w, height: b.h, animationDelay: `${(i % 20) * 40}ms` }}
              >
                {b.w > 70 && b.h > 22 && <span className="rebuild-dim">{b.w} × {b.h}</span>}
              </div>
            ))}
          </div>
          <svg className="rebuild-arrows" aria-hidden="true">
            <defs>
              <marker id="rb-arrow" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto">
                <path d="M0 0L8 4L0 8z" fill="#ff6a3d" />
              </marker>
            </defs>
            {notes.map((n, i) => {
              const cx = n.x + n.w / 2;
              const cy = n.y + n.h / 2;
              let tx = cx;
              let ty = cy;
              let lx = cx;
              let ly = cy;
              if (n.dir === 'left') { tx = n.x; lx = Math.max(8, n.x - 90); ly = cy - 40; }
              if (n.dir === 'up') { ty = n.y; ly = n.y - 44; lx = cx + 60; }
              if (n.dir === 'down') { ty = n.y + n.h; ly = n.y + n.h + 44; lx = cx - 60; }
              lx = Math.min(Math.max(lx, 70), window.innerWidth - 70);
              ly = Math.min(Math.max(ly, 20), window.innerHeight - 70);
              const mx = (lx + tx) / 2;
              const my = (ly + ty) / 2 - 18;
              return (
                <g key={i}>
                  <path d={`M${lx} ${ly} Q${mx} ${my} ${tx} ${ty}`} fill="none" stroke="#ff6a3d" strokeWidth="2" markerEnd="url(#rb-arrow)" />
                  <rect x={lx - 62} y={ly - 11} width="124" height="22" rx="6" fill="#ff6a3d" />
                  <text x={lx} y={ly + 4} textAnchor="middle" fontSize="11" fontWeight="600" fill="#fff">{n.label}</text>
                </g>
              );
            })}
          </svg>
          <button type="button" className="rebuild-undo" onClick={close}>
            &#8630; Undo
          </button>
          <div className="rebuild-bar" role="toolbar" aria-label="Rebuild view">
            <span className="rebuild-count">{boxes.length} layers</span>
            <span className="rebuild-timer" aria-label="Time in rebuild view">
              {Math.floor(secs / 60)}:{String(secs % 60).padStart(2, '0')}
            </span>
            <button type="button" onClick={() => setTour(tour < 0 ? 0 : -1)}>
              {tour < 0 ? 'Tour' : 'Stop'}
            </button>
            <button type="button" onClick={toggleMute} aria-pressed={muted} aria-label={muted ? 'Unmute sound' : 'Mute sound'}>
              {muted ? 'Sound off' : 'Sound on'}
            </button>
            <button type="button" className="rebuild-close" onClick={close} aria-label="Close rebuild view">
              &times;
            </button>
          </div>
        </>
      )}
    </div>
  );
}
