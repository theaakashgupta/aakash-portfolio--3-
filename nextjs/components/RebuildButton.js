'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

const SELECTOR = 'header, section, h1, h2, h3, p, a, button, img, canvas, li';
const MAX_LAYERS = 400;

export default function RebuildButton() {
  const [on, setOn] = useState(false);
  const [boxes, setBoxes] = useState([]);
  const [tour, setTour] = useState(-1);
  const sections = useRef([]);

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
    if (tour < 0) return undefined;
    const el = sections.current[tour];
    if (!el) {
      setTour(-1);
      return undefined;
    }
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    const t = setTimeout(() => setTour((n) => (n + 1 < sections.current.length ? n + 1 : -1)), 2200);
    return () => clearTimeout(t);
  }, [tour]);

  function close() {
    setOn(false);
    setTour(-1);
  }

  return (
    <div className="rebuild-ui">
      {!on && (
        <button type="button" className="rebuild-fab" onClick={() => setOn(true)}>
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
          <div className="rebuild-bar" role="toolbar" aria-label="Rebuild view">
            <span className="rebuild-count">{boxes.length} layers</span>
            <button type="button" onClick={() => setTour(tour < 0 ? 0 : -1)}>
              {tour < 0 ? 'Tour' : 'Stop'}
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
