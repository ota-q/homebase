import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { elevation } from '../lib/elevation';
import { usePlan } from '../store/usePlan';
import { useView } from '../store/useView';
import { fmtLen } from '../lib/units';

const SIDE_NAME = { top: 'top', right: 'right', bottom: 'bottom', left: 'left' } as const;

/** The View tab's Elevation mode: one side of the home (or of a room) drawn flat, to scale. */
export function ElevationView() {
  const plan = usePlan((s) => s.plan), level = usePlan((s) => s.level);
  const side = useView((s) => s.elevSide), room = useView((s) => s.elevRoom), units = useView((s) => s.units);
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 800, h: 600 });
  const [zoom, setZoom] = useState<{ k: number; dx: number; dy: number }>({ k: 1, dx: 0, dy: 0 });
  const drag = useRef<{ x: number; y: number; dx: number; dy: number } | null>(null);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    setSize({ w: el.clientWidth, h: el.clientHeight });
    return () => ro.disconnect();
  }, []);
  const rm = room >= 0 ? plan?.levels[level]?.rooms[room] : undefined;
  const el = useMemo(() => (plan ? elevation(plan, side, level, rm ? room : -1) : undefined), [plan, side, level, room, rm]);
  useLayoutEffect(() => setZoom({ k: 1, dx: 0, dy: 0 }), [side, room, level]);
  if (!plan || !el) return null;

  // room for the height labels on the right and the width below
  const pad = 48, right = 84, w = Math.max(1, el.x1 - el.x0), h = Math.max(1, el.y1 - el.y0);
  const base = Math.min((size.w - pad - right) / w, (size.h - 2 * pad) / h), s = base * zoom.k;
  const ox = (size.w - right + pad) / 2 - ((el.x0 + el.x1) / 2) * s + zoom.dx, oy = size.h / 2 + ((el.y0 + el.y1) / 2) * s + zoom.dy;
  const X = (x: number) => ox + x * s, Y = (y: number) => oy - y * s;
  const title = rm ? `${rm.name ?? `Room ${room + 1}`}: ${SIDE_NAME[side]} wall, from inside` : `Whole home: ${SIDE_NAME[side]} side, from outside`;
  const bar = [0.5, 1, 2, 5, 10].find((v) => v * s >= 60) ?? 10;
  const heights = rm ? [plan.levels[level]] : plan.levels;

  return (
    <div className="elev" role="img" aria-label={`Elevation. ${title}`}>
      <div className="elevtitle">{title}</div>
      <div
        className="ecanvas" ref={box}
        onWheel={(e) => { const k = Math.min(8, Math.max(0.3, zoom.k * Math.exp(-e.deltaY * 0.0015))); setZoom({ ...zoom, k }); }}
        onPointerDown={(e) => { (e.target as Element).setPointerCapture?.(e.pointerId); drag.current = { x: e.clientX, y: e.clientY, dx: zoom.dx, dy: zoom.dy }; }}
        onPointerMove={(e) => { const d = drag.current; if (d) setZoom({ ...zoom, dx: d.dx + e.clientX - d.x, dy: d.dy + e.clientY - d.y }); }}
        onPointerUp={() => { drag.current = null; }}
        onDoubleClick={() => setZoom({ k: 1, dx: 0, dy: 0 })}
      >
        <svg width={size.w} height={size.h}>
          {el.shapes.map((sh, i) => {
            if (sh.kind === 'line') return <line key={i} x1={X(sh.pts[0][0])} y1={Y(sh.pts[0][1])} x2={X(sh.pts[1][0])} y2={Y(sh.pts[1][1])} className="elground" />;
            const xs = sh.pts.map((p) => X(p[0])), ys = sh.pts.map((p) => Y(p[1]));
            const x = Math.min(...xs), y = Math.min(...ys), wd = Math.max(...xs) - x, ht = Math.max(...ys) - y;
            const cls = `el-${sh.kind}${sh.what ? ' el-' + sh.what.replace(/\s+/g, '') : ''}`;
            return sh.ellipse
              ? <ellipse key={i} cx={x + wd / 2} cy={y + ht / 2} rx={wd / 2} ry={ht / 2} fill={sh.fill} className={cls}><title>{sh.what}</title></ellipse>
              : <rect key={i} x={x} y={y} width={Math.max(0.5, wd)} height={Math.max(0.5, ht)} rx={sh.round ? Math.min(wd / 2, ht / 2, sh.round * Math.abs(X(1) - X(0))) : undefined} fill={sh.fill} className={cls}>{sh.what && sh.kind === 'part' ? <title>{sh.what}</title> : null}</rect>;
          })}
          {/* floor levels and the overall width */}
          {heights.map((l, i) => (
            <g key={i} className="eldim">
              <line x1={X(el.x1) + 14} y1={Y(l.y)} x2={X(el.x1) + 26} y2={Y(l.y)} />
              <text x={X(el.x1) + 30} y={Y(l.y)}>{fmtLen(l.y - plan.levels[0].y, units)}</text>
            </g>
          ))}
          <g className="eldim">
            <line x1={X(el.x1) + 14} y1={Y(el.y1)} x2={X(el.x1) + 26} y2={Y(el.y1)} />
            <text x={X(el.x1) + 30} y={Y(el.y1)}>{fmtLen(el.y1 - plan.levels[0].y, units)}</text>
            <path d={`M${X(el.x0)},${Y(el.y0) + 22}v-6M${X(el.x0)},${Y(el.y0) + 19}H${X(el.x1)}M${X(el.x1)},${Y(el.y0) + 22}v-6`} />
            <text x={(X(el.x0) + X(el.x1)) / 2} y={Y(el.y0) + 34} textAnchor="middle">{fmtLen(el.x1 - el.x0, units)}</text>
          </g>
          <g transform={`translate(14 ${size.h - 18})`} className="escale">
            <path d={`M0 -5V0H${bar * s}V-5`} />
            <text x={bar * s + 6} y={0}>{bar < 1 ? `${bar * 100} cm` : `${bar} m`}</text>
          </g>
        </svg>
        {el.empty && <div className="ehint">No walls face this way{rm ? ' in this room' : ''}. Try another side.</div>}
      </div>
    </div>
  );
}
