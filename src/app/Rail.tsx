import type { ReactNode } from 'react';
import { useTool, type Tool } from '../store/useTool';
import { VIEW_ONLY } from '../lib/shareHouse';

const I = (d: ReactNode) => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>
);

const TOOLS: { id: Tool; label: string; icon: ReactNode; hint: string }[] = [
  { id: 'upload', label: 'Upload', hint: 'Upload and stitch scans', icon: I(<><path d="M12 16V4M7 9l5-5 5 5" /><path d="M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4" /></>) },
  { id: 'view', label: 'View', hint: 'View: plan, elevation or 3D', icon: I(<><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></>) },
  { id: 'walls', label: 'Walls', hint: 'Walls: doors, windows, openings and paint in 3D', icon: I(<><rect x="3" y="4" width="18" height="16" rx="1" /><path d="M3 10h18M3 15h18M9 4v6M15 10v5M9 15v5" /></>) },
  { id: 'floors', label: 'Floors', hint: 'Floors: finishes room by room', icon: I(<><path d="M3 9l9-5 9 5-9 5z" /><path d="M3 9v6l9 5 9-5V9" /><path d="M7.5 11.5l9-5M12 14v6" /></>) },
  { id: 'furniture', label: 'Furniture', hint: 'Furniture and lights: place, drag and colour pieces and lamps', icon: I(<><path d="M5 11V8a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v3" /><path d="M3 12a2 2 0 0 1 4 0v2h10v-2a2 2 0 0 1 4 0v5H3z" /><path d="M5 17v2M19 17v2" /></>) },
  { id: 'projects', label: 'Projects', hint: 'Projects: your wishlist, and sticky notes round the house (kept on this device)', icon: I(<><path d="M6 3h9l4 4v13a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z" /><path d="M15 3v4h4" /><path d="M8.5 12.5l2 2 4-4.5M8.5 17.5h7" /></>) },
  { id: 'settings', label: 'Settings', hint: 'Settings: home, plan, presets', icon: I(<><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></>) },
];

/** The tool rail down the left edge of the page. */
export function Rail() {
  const { tool, panel, pick } = useTool();
  return (
    <nav className="rail" aria-label="Tools">
      <div className="brand" title="Homebase" aria-hidden="true">
        {/* the app's mark: a house, drawn as a logo (no tile round it) */}
        <svg viewBox="0 0 512 512" width="34" height="34"><path d="M110 296 256 160l146 136v110H110z" fill="none" stroke="#e8ebf0" strokeWidth="22" strokeLinejoin="round" /><rect x="228" y="318" width="56" height="88" fill="#e8ebf0" /></svg>
      </div>
      {(VIEW_ONLY ? TOOLS.filter((t) => t.id === 'view') : TOOLS).map((t) => (
        <button
          key={t.id}
          className={tool === t.id ? 'active' : ''}
          aria-pressed={tool === t.id}
          aria-expanded={tool === t.id && panel}
          title={t.hint}
          onClick={() => pick(t.id)}
        >
          {t.icon}
          <span>{t.label}</span>
        </button>
      ))}
    </nav>
  );
}
