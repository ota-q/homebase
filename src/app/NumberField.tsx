import { useEffect, useRef, useState } from 'react';
import { useView } from '../store/useView';
import { parseLen, toField, unitLabel, unitStep } from '../lib/units';

interface Props {
  label: string;
  /** metres for lengths; anything else for plain numbers */
  value: number;
  onCommit: (v: number) => void;
  /** a length, shown in the units chosen in Settings (default), or a plain number with its own unit */
  kind?: 'length' | 'plain';
  unit?: string;
  min?: number;
  max?: number;
  /** plain numbers: one arrow press (Shift: ten) */
  step?: number;
  decimals?: number;
  className?: string;
}

/**
 * A number to type, or to change with ↑ ↓ (Shift for ten steps) or by dragging the label sideways. Lengths
 * show and read in the units chosen in Settings (a typed unit, like "90cm" or 6'2", wins).
 */
export function NumberField({ label, value, onCommit, kind = 'length', unit, min = -Infinity, max = Infinity, step, decimals = 2, className }: Props) {
  const units = useView((s) => s.units);
  const len = kind === 'length';
  const show = (v: number) => (len ? toField(v, units) : (+v.toFixed(decimals)).toString());
  const [text, setText] = useState(show(value));
  const [focus, setFocus] = useState(false);
  useEffect(() => { if (!focus) setText(show(value)); }, [value, units, focus]); // eslint-disable-line react-hooks/exhaustive-deps
  const clamp = (v: number) => Math.min(max, Math.max(min, v));
  const one = len ? unitStep(units) : step ?? 1;
  const commit = (v: number) => {
    const c = clamp(v);
    if (Math.abs(c - value) > 1e-6) onCommit(+c.toFixed(len ? 4 : decimals));
    setText(show(c));
  };
  const read = () => (len ? parseLen(text, units) : (() => { const v = parseFloat(text.replace(',', '.')); return Number.isFinite(v) ? v : undefined; })());
  const done = () => {
    const v = read();
    if (v === undefined) setText(show(value));
    else commit(v);
  };
  // drag the label sideways: a step every 4 px (Shift: finer)
  const drag = useRef<{ x: number; v: number } | null>(null);
  const onDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    drag.current = { x: e.clientX, v: value };
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    e.preventDefault();
  };
  const onMove = (e: React.PointerEvent) => {
    if (!drag.current) return;
    const k = Math.round((e.clientX - drag.current.x) / 4);
    const v = clamp(drag.current.v + k * (e.shiftKey ? one / 10 : one));
    setText(show(v));
    if (Math.abs(v - value) > 1e-9) onCommit(+v.toFixed(len ? 4 : decimals));
  };
  const onUp = () => { drag.current = null; };
  return (
    <label className={'num numfield' + (className ? ' ' + className : '')}>
      <span className="scrub" title="Drag sideways to change" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>{label}</span>
      <span>
        <input
          inputMode="decimal" value={text} aria-label={label}
          onFocus={(e) => { setFocus(true); e.target.select(); }}
          onChange={(e) => setText(e.target.value)}
          onBlur={() => { setFocus(false); done(); }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
            else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
              e.preventDefault();
              const base = read() ?? value;
              commit(base + (e.key === 'ArrowUp' ? 1 : -1) * one * (e.shiftKey ? 10 : 1));
            }
          }}
        />
        <em>{len ? unitLabel(units) : unit}</em>
      </span>
    </label>
  );
}
