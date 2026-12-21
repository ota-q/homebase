import { useFrame } from '@react-three/fiber';
import { useProgress } from '@react-three/drei';
import { useEffect, useRef } from 'react';
import { create } from 'zustand';
import { usePlan } from '../store/usePlan';
import { useScans } from '../store/useScans';

/** Opening the app: what's ready so far, for the rendering screen shown until the house is drawn. */
export const useBoot = create<{ step: number; drawn: boolean }>(() => ({ step: 0, drawn: false }));
/** The steps the rendering screen names, in order. */
export const BOOT_STEPS = ['Opening your plan', 'Building walls and floors', 'Placing furniture', 'Lighting the rooms'];
/** Longest the rendering screen waits for models and pictures still loading, ms. */
const MAX_WAIT = 15000;

/**
 * Inside the 3D view: once the saved plan and scans are read and the models and pictures they need are in, waits
 * a few frames (the first ones build every shader, which takes a moment) and then says the house is drawn.
 */
export function FirstDraw() {
  const planReady = usePlan((s) => s.ready), plan = usePlan((s) => s.plan), scansLoaded = useScans((s) => s.loaded);
  const active = useProgress((s) => s.active);
  const frames = useRef(0), start = useRef(performance.now());
  useEffect(() => {
    // a plan that never answers (or scans that fail to load) shouldn't keep the screen up for ever
    const t = setTimeout(() => useBoot.setState({ drawn: true }), MAX_WAIT + 5000);
    return () => clearTimeout(t);
  }, []);
  useFrame(() => {
    const boot = useBoot.getState();
    if (boot.drawn) return;
    const waited = performance.now() - start.current;
    const read = planReady && (scansLoaded || waited > 4000);
    const step = !read ? 0 : !plan ? 3 : frames.current < 2 ? 1 : active && waited < MAX_WAIT ? 2 : 3;
    if (step !== boot.step) useBoot.setState({ step });
    if (!read || (active && waited < MAX_WAIT)) { frames.current = Math.min(frames.current + 1, 2); return; }
    if (++frames.current > 8) useBoot.setState({ drawn: true, step: BOOT_STEPS.length });
  });
  return null;
}
