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
    case 'luna':
      // a pill-shaped panel on the wall, glowing round itself, its cord hanging down
      body = <><rect x={6} y={6} width={88} height={88} fill="#8d8a84" opacity={0.35} /><ellipse cx={50} cy={44} rx={34} ry={40} fill="url(#lgLuna)" opacity={0.55} />
        <line x1={50} y1={76} x2={50} y2={96} stroke="#efefec" strokeWidth={1.2} />
        <rect x={33} y={12} width={34} height={64} rx={17} fill="#f3f2ee" stroke="#cfcac0" strokeWidth={1} /><rect x={36} y={15} width={28} height={58} rx={14} fill="url(#lgLunaFace)" /></>;
      break;
    case 'pot':
      body = <><rect x={12} y={18} width={76} height={6} fill="#d8d6d1" /><ellipse cx={50} cy={24} rx={11} ry={3} fill="#fff6dc" /><path d="M40 25 L22 86 L78 86 L60 25 Z" fill="url(#lgDown)" /></>;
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
        <radialGradient id="lgLuna"><stop offset="0" stopColor="#d58cff" /><stop offset="1" stopColor="#d58cff" stopOpacity="0" /></radialGradient>
        <linearGradient id="lgLunaFace" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffe1f1" /><stop offset="0.5" stopColor="#d77cf0" /><stop offset="1" stopColor="#efe9ff" /></linearGradient>
        <linearGradient id="lgDown" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffe2a0" stopOpacity="0.7" /><stop offset="1" stopColor="#ffe2a0" stopOpacity="0" /></linearGradient>
      </defs>
      {body}
    </svg>
  );
}
