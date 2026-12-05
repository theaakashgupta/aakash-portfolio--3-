'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

const SELECTOR =
  'header, section, .hero-banner, h1, h2, h3, p, a, button, img, canvas, li, nav, footer, form, input, textarea';
const NOTES = [
  ['.hero-banner', 'Hero banner (game)'],
  ['.hero-head .avatar-button', 'Profile photo'],
  ['h1.name', 'Name + verified badge'],
  ['.statement', 'Headline'],
  ['.primary-action', 'Main button'],
  ['.social-rail', 'Social links'],
];
const CURSORS = ['#ff6a3d', '#1a8cff', '#22b573', '#a855f7', '#f5b700'];
const SPEEDS = [1, 2, 4];

export default function RebuildButton() {
  const [on, setOn] = useState(false);
  const [built, setBuilt] = useState(0);
  const [total, setTotal] = useState(0);
  const [phase, setPhase] = useState('idle'); // building | waiting | done
  const [ms, setMs] = useState(0);
  const [speedIdx, setSpeedIdx] = useState(0);
  const [muted, setMuted] = useState(false);
  const [cursors, setCursors] = useState([]);
  const [current, setCurrent] = useState(null);
  const [notes, setNotes] = useState([]);

  const items = useRef([]); // { el, done }
  const audio = useRef(null);
  const mutedRef = useRef(false);
  const speedRef = useRef(1);
  const start = useRef(0);
  const finished = useRef(false);

  const blip = useCallback((freq, dur = 0.05, vol = 0.03) => {
    const ctx = audio.current;
    if (!ctx || mutedRef.current) return;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(vol, ctx.currentTime + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    o.connect(g).connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + dur + 0.02);
  }, []);

  const restore = useCallback(() => {
    items.current.forEach(({ el }) => el.classList.remove('rb-hidden', 'rb-pop'));
    items.current = [];
  }, []);

  function open() {
    // Audio is created here, after the click, never on page load.
    if (!audio.current) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audio.current = new AC();
    }
    if (audio.current && audio.current.state === 'suspended') audio.current.resume();
    const list = [];
    document.querySelectorAll('main *, header *, header').forEach((el) => {
      if (el.closest('.rebuild-ui') || !el.matches(SELECTOR)) return;
      const r = el.getBoundingClientRect();
      if (r.width < 8 || r.height < 8) return;
      list.push({ el, done: false });
    });
    items.current = list;
    list.forEach(({ el }) => el.classList.add('rb-hidden'));
    finished.current = false;
    start.current = performance.now();
    setMs(0);
    setBuilt(0);
    setTotal(list.length);
    setNotes([]);
    setCursors([]);
    setCurrent(null);
    setPhase('building');
    setOn(true);
    blip(520, 0.08, 0.04);
    setTimeout(() => blip(780, 0.1, 0.04), 90);
  }

  function close() {
    restore();
    blip(600, 0.08, 0.04);
    setTimeout(() => blip(400, 0.1, 0.04), 80);
    setOn(false);
    setPhase('idle');
    setCursors([]);
    setCurrent(null);
    setNotes([]);
  }

  // Build loop: reveal visible layers one by one, in page order.
  useEffect(() => {
    if (!on) return undefined;
    let n = 0;
    const tick = () => {
      const vh = window.innerHeight;
      const next = items.current.find((it) => {
        if (it.done) return false;
        const r = it.el.getBoundingClientRect();
        return r.bottom > 0 && r.top < vh + 120;
      });
      if (!next) {
        const remaining = items.current.some((it) => !it.done);
        setPhase(remaining ? 'waiting' : 'done');
        if (!remaining && !finished.current) {
          finished.current = true;
          setMs(Math.round(performance.now() - start.current));
          blip(660, 0.12, 0.04);
          setTimeout(() => blip(880, 0.18, 0.04), 120);
        }
        return;
      }
      setPhase('building');
      next.done = true;
      next.el.classList.remove('rb-hidden');
      next.el.classList.add('rb-pop');
      n += 1;
      const r = next.el.getBoundingClientRect();
      setBuilt(items.current.filter((it) => it.done).length);
      setCurrent({ x: r.left, y: r.top, w: Math.round(r.width), h: Math.round(r.height) });
      setCursors((prev) => {
        const c = prev.slice(-4);
        c.push({ id: n, x: r.left + Math.min(r.width, 40), y: r.top + Math.min(r.height, 20), color: CURSORS[n % CURSORS.length] });
        return c;
      });
      if (n % 2 === 0) blip(300 + (n % 7) * 60);
    };
    const id = setInterval(tick, 110);
    const clock = setInterval(() => {
      if (!finished.current) setMs(Math.round(performance.now() - start.current));
    }, 100);
    return () => {
      clearInterval(id);
      clearInterval(clock);
    };
  }, [on, blip]);

  // Speed: re-time the loop by wrapping the interval through a ref-driven factor.
  useEffect(() => {
    speedRef.current = SPEEDS[speedIdx];
  }, [speedIdx]);

  useEffect(() => {
    if (!on) return undefined;
    const burst = setInterval(() => {
      // extra reveals per 110ms tick at 2x and 4x
      for (let i = 1; i < speedRef.current; i += 1) {
        const it = items.current.find((x) => {
          if (x.done) return false;
          const r = x.el.getBoundingClientRect();
          return r.bottom > 0 && r.top < window.innerHeight + 120;
        });
        if (!it) break;
        it.done = true;
        it.el.classList.remove('rb-hidden');
        it.el.classList.add('rb-pop');
      }
      setBuilt(items.current.filter((x) => x.done).length);
    }, 110);
    return () => clearInterval(burst);
  }, [on]);

  // Annotation arrows once the visible part is built.
  useEffect(() => {
    if (!on || phase === 'building') {
      if (phase === 'building') setNotes([]);
      return undefined;
    }
    const place = () => {
      const n = [];
      NOTES.forEach(([sel, label], i) => {
        if (window.innerWidth < 640 && !['Profile photo', 'Headline'].includes(label)) return;
        const el = document.querySelector(sel);
        if (!el) return;
        const r = el.getBoundingClientRect();
        if (r.width < 8 || r.bottom < 60 || r.top > window.innerHeight - 70) return;
        n.push({ label, x: r.left, y: r.top, w: r.width, h: r.height, i });
      });
      setNotes(n);
    };
    place();
    window.addEventListener('scroll', place, { passive: true });
    window.addEventListener('resize', place);
    return () => {
      window.removeEventListener('scroll', place);
      window.removeEventListener('resize', place);
    };
  }, [on, phase]);

  useEffect(() => {
    if (!on) return undefined;
    const onKey = (e) => e.key === 'Escape' && close();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on]);

  useEffect(() => () => restore(), [restore]);

  const secs = (ms / 1000).toFixed(1);
  const pct = total ? Math.round((built / total) * 100) : 0;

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
            <div className="rebuild-guide" />
            {current && phase === 'building' && (
              <div className="rebuild-current" style={{ left: current.x, top: current.y, width: current.w, height: current.h }}>
                <span className="rebuild-dim">{current.w} × {current.h}</span>
              </div>
            )}
            {cursors.map((c, idx) => (
              <svg
                key={c.id}
                className="rebuild-cursor"
                style={{ transform: `translate(${c.x}px, ${c.y}px)`, opacity: 0.35 + idx * 0.16 }}
                width="18"
                height="18"
                viewBox="0 0 24 24"
              >
                <path d="M3 2l17 8-7 2-3 8z" fill={c.color} stroke="#fff" strokeWidth="1.5" />
              </svg>
            ))}
          </div>
          <svg className="rebuild-arrows" aria-hidden="true">
            <defs>
              <marker id="rb-arrow" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto">
                <path d="M0 0L8 4L0 8z" fill="#ff6a3d" />
              </marker>
            </defs>
            {notes.map((n) => {
              const left = n.x > 150;
              const tx = left ? n.x : n.x + n.w / 2;
              const ty = left ? n.y + n.h / 2 : n.y;
              const lx = Math.min(Math.max(left ? n.x - 90 : n.x + n.w / 2 + 40, 70), window.innerWidth - 70);
              const ly = Math.min(Math.max(left ? n.y + n.h / 2 - 36 : n.y - 40, 20), window.innerHeight - 80);
              const mx = (lx + tx) / 2;
              const my = (ly + ty) / 2 - 16;
              return (
                <g key={n.i}>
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
            <span className="rebuild-count">{built} / {total} layers</span>
            <span className="rebuild-progress" aria-hidden="true">
              <span style={{ width: `${pct}%` }} />
            </span>
            <span className="rebuild-timer" aria-label="Time taken">{secs}s</span>
            {phase === 'waiting' && <span className="rebuild-hint">scroll to keep building</span>}
            {phase === 'done' && <span className="rebuild-hint">rebuilt</span>}
            <button type="button" onClick={() => setSpeedIdx((speedIdx + 1) % SPEEDS.length)} aria-label="Change build speed">
              {SPEEDS[speedIdx]}×
            </button>
            <button
              type="button"
              onClick={() => {
                mutedRef.current = !mutedRef.current;
                setMuted(mutedRef.current);
              }}
              aria-pressed={muted}
              aria-label={muted ? 'Unmute sound' : 'Mute sound'}
            >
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
