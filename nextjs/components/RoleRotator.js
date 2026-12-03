'use client';

import { useEffect, useState } from 'react';

const ROLES = ['a learner', 'an engineer', 'a developer'];

// "23 • I am a learner / an engineer / a developer" - the role swaps with a soft blur fade.
export default function RoleRotator() {
  const [i, setI] = useState(0);
  const [shown, setShown] = useState(true);

  useEffect(() => {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return undefined;
    }
    let swap;
    const timer = setInterval(() => {
      setShown(false);
      swap = setTimeout(() => {
        setI((n) => (n + 1) % ROLES.length);
        setShown(true);
      }, 280);
    }, 2400);
    return () => {
      clearInterval(timer);
      clearTimeout(swap);
    };
  }, []);

  const widest = ROLES.reduce((a, b) => (b.length > a.length ? b : a), '');

  return (
    <p className="role-line">
      <span>23 • I am</span>
      <span className="role-slot">
        <span className="role-sizer" aria-hidden="true">{widest}</span>
        <span className={`role-word${shown ? ' role-in' : ''}`}>{ROLES[i]}</span>
      </span>
    </p>
  );
}
