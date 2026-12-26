import type { LampFixture } from '../db/schema';

/** A small drawing of each kind of lamp, lit, for the Lighting tab's grid (like the furniture catalogue's pictures). */
export function LampThumb({ kind }: { kind: LampFixture }) {
  const glow = (x: number, y: number, r = 26) => <circle cx={x} cy={y} r={r} fill="url(#lg)" />;
  const metal = { fill: '#3a3d42', stroke: '#6b7078', strokeWidth: 1 };
  const shade = { fill: '#efe6d6', stroke: '#c9bba3', strokeWidth: 1 };
  const bulb = (x: number, y: number, r = 6) => <circle cx={x} cy={y} r={r} fill="#fff6dc" />;
  let body: React.ReactNode;
  switch (kind) {
    case 'bulb':
      body = <>{glow(50, 52, 30)}<rect x={48} y={14} width={4} height={26} {...metal} />{bulb(50, 48, 9)}</>;
      break;
    case 'table':
      body = <>{glow(50, 40)}<path d="M34 46 L40 26 L60 26 L66 46 Z" {...shade} /><rect x={48.5} y={46} width={3} height={28} {...metal} /><ellipse cx={50} cy={76} rx={14} ry={4} {...metal} /><rect x={20} y={80} width={60} height={4} rx={1} fill="#8a6a4f" /></>;
      break;
    case 'desk':
      body = <>{glow(66, 52, 24)}<rect x={14} y={80} width={72} height={4} rx={1} fill="#8a6a4f" /><ellipse cx={30} cy={77} rx={11} ry={3} {...metal} />
        <line x1={30} y1={75} x2={42} y2={30} stroke="#3a3d42" strokeWidth={3} strokeLinecap="round" /><line x1={42} y1={30} x2={62} y2={40} stroke="#3a3d42" strokeWidth={3} strokeLinecap="round" />
        <circle cx={42} cy={30} r={3} {...metal} /><path d="M58 36 L72 42 L70 58 L52 50 Z" {...metal} /><ellipse cx={61} cy={54} rx={9} ry={3} transform="rotate(24 61 54)" fill="#fff6dc" /></>;
      break;
    case 'floor':
      body = <>{glow(50, 26)}<path d="M38 30 L43 12 L57 12 L62 30 Z" {...shade} /><rect x={48.8} y={30} width={2.4} height={54} {...metal} /><ellipse cx={50} cy={86} rx={12} ry={3.5} {...metal} /></>;
      break;
    case 'pendant':
      body = <>{glow(50, 62)}<rect x={20} y={8} width={60} height={3} fill="#5a5e65" /><line x1={50} y1={11} x2={50} y2={42} stroke="#9aa0a8" strokeWidth={1.2} /><path d="M36 60 Q36 42 50 42 Q64 42 64 60 Z" {...metal} />{bulb(50, 60, 5)}</>;
      break;
    case 'concrete':
      body = <>{glow(50, 64)}<rect x={20} y={8} width={60} height={3} fill="#5a5e65" /><line x1={50} y1={11} x2={50} y2={34} stroke="#1c1c1e" strokeWidth={1.6} />
        <path d="M42 34 L58 34 L58 47 L64 51 L64 66 L36 66 L36 51 L42 47 Z" fill="#9c9b97" stroke="#86857f" strokeWidth={0.8} />{bulb(50, 65, 4)}</>;
      break;
    case 'paper':
      body = <>{glow(50, 54, 34)}<rect x={20} y={8} width={60} height={3} fill="#5a5e65" /><line x1={50} y1={11} x2={50} y2={30} stroke="#9aa0a8" strokeWidth={1.2} />
        <circle cx={50} cy={54} r={22} fill="#fbf4e4" stroke="#d8cbb0" strokeWidth={1} />
        {[-14, -7, 0, 7, 14].map((d) => <ellipse key={d} cx={50} cy={54 + d} rx={Math.sqrt(22 * 22 - d * d)} ry={1.6} fill="none" stroke="#d4c4a6" strokeWidth={0.8} />)}
        <line x1={50} y1={32} x2={50} y2={76} stroke="#e2d6bd" strokeWidth={0.8} /></>;
      break;
    case 'lantern':
      // the same paper globe, sitting on the floor with no cord
      body = <>{glow(50, 58, 36)}<rect x={14} y={84} width={72} height={4} rx={1} fill="#8a6a4f" />
        <circle cx={50} cy={60} r={24} fill="#fbf4e4" stroke="#d8cbb0" strokeWidth={1} />
        {[-16, -8, 0, 8, 16].map((d) => <ellipse key={d} cx={50} cy={60 + d} rx={Math.sqrt(24 * 24 - d * d)} ry={1.6} fill="none" stroke="#d4c4a6" strokeWidth={0.8} />)}
        <line x1={50} y1={36} x2={50} y2={84} stroke="#e2d6bd" strokeWidth={0.8} /></>;
      break;
    case 'strip':
      body = <><rect x={14} y={30} width={72} height={16} fill="#7a6650" /><rect x={14} y={46} width={72} height={3} fill="#fff1c9" /><rect x={14} y={49} width={72} height={30} fill="url(#lgDown)" /></>;
      break;
    case 'puck':
      body = <><rect x={14} y={30} width={72} height={14} fill="#7a6650" /><ellipse cx={50} cy={46} rx={9} ry={2.5} {...metal} /><path d="M42 47 L30 84 L70 84 L58 47 Z" fill="url(#lgDown)" /></>;
      break;
    case 'sconce':
      body = <>{glow(54, 44)}<rect x={18} y={10} width={10} height={80} fill="#8d8a84" /><rect x={28} y={42} width={12} height={4} {...metal} /><path d="M40 30 L66 30 L62 58 L44 58 Z" {...shade} /></>;
      break;
    case 'sunset':
      body = <><circle cx={58} cy={38} r={30} fill="url(#lgSun)" /><rect x={14} y={84} width={72} height={3} rx={1} fill="#8a6a4f" /><ellipse cx={30} cy={82} rx={9} ry={2.5} {...metal} />
        <rect x={29} y={58} width={2.4} height={24} {...metal} /><g transform="rotate(40 30 56)"><rect x={23} y={51} width={14} height={9} rx={2} {...metal} /><rect x={24} y={49} width={12} height={2.5} fill="#ff7ad9" /></g></>;
      break;
    case 'galaxy':
      // a nebula on the ceiling over a dark capsule tipped up in its U-shaped stand
      body = <><rect x={4} y={6} width={92} height={4} fill="#5a5e65" /><ellipse cx={50} cy={24} rx={44} ry={16} fill="url(#lgGalaxy)" />
        {[[22, 18], [40, 28], [63, 16], [78, 27], [32, 32], [56, 30]].map(([x, y]) => <circle key={x} cx={x} cy={y} r={0.9} fill="#ffffff" />)}
        <path d="M44 62 L34 26 L66 26 L56 62 Z" fill="#bff6ea" opacity={0.12} />
        <ellipse cx={50} cy={88} rx={13} ry={3} fill="#2a2d33" /><path d="M38 70 Q38 86 50 86 Q62 86 62 70" fill="none" stroke="#3a3d42" strokeWidth={3} />
        <g transform="rotate(14 50 70)"><rect x={40} y={56} width={20} height={26} rx={7} fill="#24272c" stroke="#4a4e55" strokeWidth={0.8} /><ellipse cx={50} cy={58} rx={5} ry={2} fill="#e6fff8" /></g></>;
      break;
    case 'luna':
      // a pill-shaped panel on the wall, glowing round itself, its cord hanging down
      body = <><rect x={6} y={6} width={88} height={88} fill="#8d8a84" opacity={0.35} /><ellipse cx={50} cy={44} rx={34} ry={40} fill="url(#lgLuna)" opacity={0.55} />
        <line x1={50} y1={76} x2={50} y2={96} stroke="#efefec" strokeWidth={1.2} />
        <rect x={33} y={12} width={34} height={64} rx={17} fill="#f3f2ee" stroke="#cfcac0" strokeWidth={1} /><rect x={36} y={15} width={28} height={58} rx={14} fill="url(#lgLunaFace)" /></>;
      break;
    case 'candle':
      // three pillar candles of different heights, flames lit
      body = <>{glow(50, 40, 34)}<rect x={14} y={84} width={72} height={4} rx={1} fill="#8a6a4f" />
        {[[30, 52, 11], [50, 40, 12], [70, 60, 10]].map(([x, top, r]) => <g key={x}><rect x={x - r} y={top} width={2 * r} height={84 - top} rx={1.5} fill="#f3ece0" stroke="#d9cfbd" strokeWidth={0.8} />
          <line x1={x} y1={top} x2={x} y2={top - 4} stroke="#2a2420" strokeWidth={1} /><path d={`M${x} ${top - 16} Q${x + 4} ${top - 8} ${x} ${top - 3} Q${x - 4} ${top - 8} ${x} ${top - 16} Z`} fill="#ffb24a" /><ellipse cx={x} cy={top - 6} rx={1.5} ry={3} fill="#fff3d0" /></g>)}</>;
      break;
    case 'salt':
      body = <>{glow(50, 50, 36)}<rect x={14} y={84} width={72} height={4} rx={1} fill="#8a6a4f" /><rect x={34} y={74} width={32} height={10} rx={2} fill="#6e4b30" />
        <path d="M36 74 L32 58 L38 40 L46 26 L58 24 L66 36 L70 52 L64 74 Z" fill="#f0956a" stroke="#d9774d" strokeWidth={1} />
        <path d="M46 26 L50 44 L38 40 M50 44 L66 36 M50 44 L52 62 L32 58 M52 62 L70 52 M52 62 L50 74" fill="none" stroke="#ffc9a3" strokeWidth={0.8} opacity={0.8} /></>;
      break;
    case 'mushroom':
      // milky glass: a round base, a tapered shade glowing over it
      body = <>{glow(50, 44, 34)}<rect x={14} y={84} width={72} height={4} rx={1} fill="#8a6a4f" /><rect x={41} y={60} width={18} height={24} rx={2} fill="#f4ecdc" stroke="#e0d3bb" strokeWidth={0.8} />
        <path d="M37 22 L63 22 L69 60 Q50 63 31 60 Z" fill="#fff3d9" stroke="#f0dcb4" strokeWidth={0.8} /><ellipse cx={50} cy={22} rx={13} ry={2.2} fill="#fffaf0" /></>;
      break;
    case 'updown':
      // a wooden block on the wall, light washing up and down from it
      body = <><rect x={6} y={6} width={88} height={88} fill="#8d8a84" opacity={0.35} /><path d="M32 40 L22 8 L78 8 L68 40 Z" fill="url(#lgUp)" /><path d="M32 60 L22 92 L78 92 L68 60 Z" fill="url(#lgDown)" />
        <rect x={30} y={40} width={40} height={20} rx={1} fill="#c79f74" stroke="#a57e55" strokeWidth={0.8} /><path d="M33 46 H67 M33 51 H67 M33 55 H67" stroke="#ad875d" strokeWidth={0.6} /><rect x={33} y={39} width={34} height={1.6} fill="#fff6dc" /><rect x={33} y={59.4} width={34} height={1.6} fill="#fff6dc" /></>;
      break;
    case 'stake':
      // a black spot on a spike in the grass, its coloured beam up a wall
      body = <><path d="M54 52 L92 6 L96 30 Z" fill="#7a5cff" opacity={0.35} /><rect x={4} y={84} width={92} height={8} fill="#4f7a3a" />
        <line x1={48} y1={84} x2={48} y2={64} stroke="#1d1e21" strokeWidth={3} /><path d="M40 66 L40 58 M56 66 L56 58 M40 66 L56 66" fill="none" stroke="#1d1e21" strokeWidth={2.4} />
        <g transform="rotate(40 48 56)"><rect x={40} y={38} width={16} height={24} rx={2} fill="#1d1e21" /><rect x={41} y={36} width={14} height={3} fill="#9b84ff" /></g></>;
      break;
    case 'flood':
      // a flat panel in a U bracket on a foot, throwing a wide wash
      body = <><path d="M36 42 L4 4 L96 4 L64 42 Z" fill="#ff5fa2" opacity={0.28} /><rect x={4} y={86} width={92} height={4} fill="#6b6b66" />
        <rect x={34} y={78} width={32} height={8} rx={1} fill="#1d1e21" /><line x1={50} y1={78} x2={50} y2={66} stroke="#1d1e21" strokeWidth={3} />
        <path d="M28 52 L28 66 L72 66 L72 52" fill="none" stroke="#1d1e21" strokeWidth={3} />
        <g transform="rotate(-20 50 52)"><rect x={30} y={40} width={40} height={20} rx={2} fill="#1d1e21" /><rect x={32} y={41} width={36} height={4} fill="#ff8cc0" /></g></>;
      break;
    case 'dome':
      // a frosted dome on a dark base on a desk, glowing pink to violet
      body = <><circle cx={50} cy={58} r={40} fill="url(#lgDome)" /><rect x={10} y={80} width={80} height={4} rx={1} fill="#4a3f52" />
        <rect x={22} y={72} width={56} height={8} rx={2} fill="#34363a" /><path d="M24 72 L24 62 Q24 46 50 46 Q76 46 76 62 L76 72 Z" fill="url(#lgDomeFace)" />
        <ellipse cx={50} cy={50} rx={9} ry={2.4} fill="#ffe3fb" opacity={0.8} /></>;
      break;
    case 'blob':
      // a round red glowing blob with two little ears and a face
      body = <><circle cx={50} cy={56} r={36} fill="url(#lgRed)" /><rect x={14} y={84} width={72} height={4} rx={1} fill="#8a6a4f" />
        <path d="M30 50 Q21 44 23 38 Q30 39 35 45 Z M70 50 Q79 44 77 38 Q70 39 65 45 Z" fill="#d8352b" /><ellipse cx={50} cy={60} rx={24} ry={23} fill="#ff5a4a" />
        <ellipse cx={41} cy={54} rx={4} ry={2.4} fill="#c4231c" /><ellipse cx={59} cy={54} rx={4} ry={2.4} fill="#c4231c" /><circle cx={50} cy={60} r={1.6} fill="#c4231c" /></>;
      break;
    case 'pot':
      body = <><rect x={12} y={18} width={76} height={6} fill="#d8d6d1" /><ellipse cx={50} cy={24} rx={11} ry={3} fill="#fff6dc" /><path d="M40 25 L22 86 L78 86 L60 25 Z" fill="url(#lgDown)" /></>;
      break;
    case 'string':
      // a cable drooping between two hooks, round bulbs hanging from it
      body = <><path d="M8 24 Q50 62 92 24" fill="none" stroke="#3a3d42" strokeWidth={1.5} />
        {[18, 34, 50, 66, 82].map((x) => { const t = (x - 8) / 84, y = 24 + 38 * 2 * t * (1 - t) * 1.0; return <g key={x}>{glow(x, y + 9, 12)}<rect x={x - 1.5} y={y} width={3} height={4} fill="#3a3d42" /><circle cx={x} cy={y + 9} r={5} fill="#fff1cf" stroke="#f0d9a6" strokeWidth={0.6} /></g>; })}
        <circle cx={8} cy={24} r={2} fill="#6b7078" /><circle cx={92} cy={24} r={2} fill="#6b7078" /></>;
      break;
    case 'track':
      body = <><rect x={12} y={18} width={76} height={5} rx={1} {...metal} />
        {[26, 50, 74].map((x, i) => <g key={x}><path d={`M${x - 10 + i * 4} 76 L${x - 3} 34 L${x + 3} 34 L${x + 10 + i * 4} 76 Z`} fill="url(#lgDown)" opacity={0.8} /><rect x={x - 1} y={23} width={2} height={5} fill="#6b7078" /><rect x={x - 4} y={27} width={8} height={9} rx={2} {...metal} /></g>)}</>;
      break;
  }
  return (
    <svg className="thumb" viewBox="0 0 100 100" aria-hidden>
      <defs>
        <radialGradient id="lg"><stop offset="0" stopColor="#ffd98a" stopOpacity="0.75" /><stop offset="1" stopColor="#ffd98a" stopOpacity="0" /></radialGradient>
        <radialGradient id="lgSun"><stop offset="0" stopColor="#e6fdff" /><stop offset="0.45" stopColor="#3f6dff" /><stop offset="0.8" stopColor="#ff4fd8" /><stop offset="0.9" stopColor="#ffc89a" stopOpacity="0.8" /><stop offset="1" stopColor="#ffc89a" stopOpacity="0" /></radialGradient>
        <radialGradient id="lgGalaxy"><stop offset="0" stopColor="#d8fff2" stopOpacity="0.9" /><stop offset="0.45" stopColor="#19d6a8" stopOpacity="0.75" /><stop offset="0.8" stopColor="#1d4fff" stopOpacity="0.45" /><stop offset="1" stopColor="#1d4fff" stopOpacity="0" /></radialGradient>
        <radialGradient id="lgLuna"><stop offset="0" stopColor="#d58cff" /><stop offset="1" stopColor="#d58cff" stopOpacity="0" /></radialGradient>
        <linearGradient id="lgLunaFace" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffe1f1" /><stop offset="0.5" stopColor="#d77cf0" /><stop offset="1" stopColor="#efe9ff" /></linearGradient>
        <radialGradient id="lgDome"><stop offset="0" stopColor="#ff4fd8" stopOpacity="0.7" /><stop offset="1" stopColor="#7a4dff" stopOpacity="0" /></radialGradient>
        <linearGradient id="lgDomeFace" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ffd0f6" /><stop offset="0.55" stopColor="#ff5ad8" /><stop offset="1" stopColor="#8f5cff" /></linearGradient>
        <radialGradient id="lgRed"><stop offset="0" stopColor="#ff6a55" stopOpacity="0.8" /><stop offset="1" stopColor="#ff6a55" stopOpacity="0" /></radialGradient>
        <linearGradient id="lgUp" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor="#ffe2a0" stopOpacity="0.7" /><stop offset="1" stopColor="#ffe2a0" stopOpacity="0" /></linearGradient>
        <linearGradient id="lgDown" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffe2a0" stopOpacity="0.7" /><stop offset="1" stopColor="#ffe2a0" stopOpacity="0" /></linearGradient>
      </defs>
      {body}
    </svg>
  );
}
