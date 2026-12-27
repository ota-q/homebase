import { useEffect, useRef, type ReactNode } from 'react';
import { cameraRef, controlsRef } from '../scene/cameraRef';
import { orbit, slide, zoom, type V3 } from '../lib/viewMove';

/** What a held button does each second: slide (share of the view's distance), turn and tilt (radians), zoom (factor). */
type Move = { slide?: [number, number]; turn?: number; tilt?: number; zoom?: number };

/** Applies a move for `dt` seconds to the 3D view. */
function apply(m: Move, dt: number) {
  const cam = cameraRef.current, ctl = controlsRef.current;
  if (!cam || !ctl) return;
  const c: V3 = [cam.position.x, cam.position.y, cam.position.z], t: V3 = [ctl.target.x, ctl.target.y, ctl.target.z];
  let nc = c, nt = t;
  if (m.slide) ({ cam: nc, target: nt } = slide(c, t, m.slide[0] * dt, m.slide[1] * dt));
  if (m.turn || m.tilt) nc = orbit(nc, nt, (m.turn ?? 0) * dt, (m.tilt ?? 0) * dt);
  if (m.zoom) nc = zoom(nc, nt, Math.pow(m.zoom, dt));
  cam.position.set(...nc);
  ctl.target.set(...nt);
  ctl.update();
}

/** A pad button: moves the view while it's held (a tap gives a short step). */
function Hold({ move, label, children, className }: { move: Move; label: string; children: ReactNode; className?: string }) {
  const raf = useRef(0);
  const stop = () => { cancelAnimationFrame(raf.current); raf.current = 0; };
  useEffect(() => stop, []);
  const start = (e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    (e.target as Element).setPointerCapture?.(e.pointerId);
    stop();
    // a first small step at once, so a tap does something; then smoothly while held
    apply(move, 0.12);
    let last = performance.now();
    const tick = (now: number) => {
      apply(move, Math.min(0.05, (now - last) / 1000));
      last = now;
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
  };
  return (
    <button className={className} aria-label={label} title={label} onPointerDown={start} onPointerUp={stop} onPointerCancel={stop} onLostPointerCapture={stop} onContextMenu={(e) => e.preventDefault()}>
      {children}
    </button>
  );
}

const S = 0.7, T = 1.2, Z = 0.45;
const icon = (d: string) => <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d={d} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>;

/**
 * On-screen view controls over the 3D view: slide it up, down, left and right; turn it round; tilt it; zoom in and
 * out. They work whatever is on screen, when walls and furniture leave no empty space to drag.
 */
export function ViewPad() {
  return (
    <div className="viewpad" role="group" aria-label="Move the view" onPointerDown={(e) => e.stopPropagation()}>
      <div className="dpad">
        <Hold className="up" label="Move the view up" move={{ slide: [0, S] }}>{icon('M4 10l4-4 4 4')}</Hold>
        <Hold className="left" label="Move the view left" move={{ slide: [-S, 0] }}>{icon('M10 4L6 8l4 4')}</Hold>
        <Hold className="right" label="Move the view right" move={{ slide: [S, 0] }}>{icon('M6 4l4 4-4 4')}</Hold>
        <Hold className="down" label="Move the view down" move={{ slide: [0, -S] }}>{icon('M4 6l4 4 4-4')}</Hold>
      </div>
      <div className="pairs">
        <Hold label="Turn the view left" move={{ turn: -T }}>{icon('M3 8a5 5 0 1 0 1.5-3.5M3 2.5v3h3')}</Hold>
        <Hold label="Turn the view right" move={{ turn: T }}>{icon('M13 8a5 5 0 1 1-1.5-3.5M13 2.5v3h-3')}</Hold>
        <Hold label="Tilt to look down more" move={{ tilt: 0.8 }}>{icon('M8 2v9M4.5 7.5L8 11l3.5-3.5M3 14h10')}</Hold>
        <Hold label="Tilt to look across more" move={{ tilt: -0.8 }}>{icon('M8 14V5M4.5 8.5L8 5l3.5 3.5M3 2h10')}</Hold>
        <Hold label="Zoom in" move={{ zoom: Z }}>{icon('M8 3v10M3 8h10')}</Hold>
        <Hold label="Zoom out" move={{ zoom: 1 / Z }}>{icon('M3 8h10')}</Hold>
      </div>
    </div>
  );
}
