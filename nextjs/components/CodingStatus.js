'use client';

import { useEffect, useState } from 'react';

// "Cooking in VS Code • 54 mins active today" - a live coding status.
// Data comes from /api/coding-status (WakaTime). Without a key it shows idle.
export default function CodingStatus() {
  const [s, setS] = useState(null);

  useEffect(() => {
    let alive = true;
    const load = () =>
      fetch('/api/coding-status', { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => alive && d && setS(d))
        .catch(() => {});
    load();
    const t = setInterval(load, 60000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);

  const active = !!(s && s.active);
  const today = s && s.today && s.today !== '0 mins' ? s.today : null;

  return (
    <p className="coding-status">
      <span className={`coding-dot${active ? ' on' : ''}`} aria-hidden="true" />
      {!s ? (
        <span>Syncing activity…</span>
      ) : active ? (
        <span>
          Cooking in <strong>{s.editor || 'your IDE'}</strong>
          {today ? ` • ${today} active today` : ''}
        </span>
      ) : (
        <span>
          Idle{today ? ` · ${today} active today` : ' · Learning'}
        </span>
      )}
      {s && (s.github || s.leetcode) && (
        <span className="coding-chips">
          {s.github && <span>GitHub {s.github.commitsToday} commits today</span>}
          {s.leetcode && (
            <span>
              LeetCode {s.leetcode.solvedToday} today{s.leetcode.solved != null ? ` · ${s.leetcode.solved} solved` : ''}
            </span>
          )}
        </span>
      )}
    </p>
  );
}
