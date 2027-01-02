import { useState, type ReactNode } from 'react';

/**
 * A section that folds away to its heading, to keep a panel short. Remembers whether it was open (in this
 * browser), by `id`; `force` opens it while something in it needs to be seen.
 */
export function Fold({ id, title, force, children }: { id: string; title: ReactNode; force?: boolean; children: ReactNode }) {
  const key = 'rp-fold-' + id;
  const [open, setOpen] = useState(() => typeof localStorage !== 'undefined' && localStorage.getItem(key) === '1');
  return (
    <details className="fold sectfold" open={open || force} onToggle={(e) => {
      const now = (e.currentTarget as HTMLDetailsElement).open;
      if (force && !now) return;
      setOpen(now);
      localStorage.setItem(key, now ? '1' : '0');
    }}>
      <summary className="seglabel">{title}</summary>
      {open || force ? children : null}
    </details>
  );
}
