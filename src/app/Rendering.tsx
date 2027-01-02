import { useEffect, useState } from 'react';
import { useProgress } from '@react-three/drei';
import { BOOT_STEPS, useBoot } from '../scene/FirstDraw';
import { BUILD, VERSION } from './VersionTag';

/**
 * The screen shown while the house is first drawn: a house drawing itself in lines, and what's being done. It
 * fades once the whole house is on screen.
 */
export function Rendering() {
  const drawn = useBoot((s) => s.drawn), step = useBoot((s) => s.step);
  const progress = useProgress((s) => s.progress), active = useProgress((s) => s.active);
  const [gone, setGone] = useState(false);
  useEffect(() => {
    if (!drawn) return;
    const t = setTimeout(() => setGone(true), 700);
    return () => clearTimeout(t);
  }, [drawn]);
  if (gone) return null;
  // the bar: a share for each step done, and the loading within the furniture step
  const share = Math.min(1, (Math.min(step, BOOT_STEPS.length) + (step === 2 && active ? progress / 100 : 0)) / BOOT_STEPS.length);
  return (
    <div id="rendering" className={drawn ? 'out' : undefined} role="status" aria-live="polite" aria-label="Rendering your home">
      <svg viewBox="0 0 200 160" width="200" height="160" aria-hidden="true">
        {/* an isometric house: floor, walls, roof, a door and a window, each line drawing itself in turn */}
        <g className="lines">
          <path style={{ ['--i' as string]: 0 }} d="M100 140 L170 105 L100 70 L30 105 Z" />
          <path style={{ ['--i' as string]: 1 }} d="M30 105 L30 60 M170 105 L170 60 M100 140 L100 95" />
          <path style={{ ['--i' as string]: 2 }} d="M30 60 L100 95 L170 60" />
          <path style={{ ['--i' as string]: 3 }} d="M30 60 L100 20 L170 60 M100 20 L100 95" />
          <path style={{ ['--i' as string]: 4 }} d="M52 116 L52 88 L66 95 L66 123" />
          <path style={{ ['--i' as string]: 5 }} d="M120 112 L150 97 L150 80 L120 95 Z M135 104.5 L135 87.5" />
        </g>
        <line className="scan" x1="20" x2="180" y1="0" y2="0" />
      </svg>
      <div className="title">Rendering your home</div>
      <div className="step">{BOOT_STEPS[Math.min(step, BOOT_STEPS.length - 1)]}…</div>
      <div className="bar"><i style={{ width: `${Math.round(8 + share * 92)}%` }} /></div>
      {/* which version is loading, to see straight away it's the right one */}
      <div className="ver">v{VERSION}{BUILD ? ` · ${BUILD}` : ''}</div>
    </div>
  );
}
