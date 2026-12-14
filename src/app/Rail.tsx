import type { ReactNode } from 'react';
import { useTool, type Tool } from '../store/useTool';

const I = (d: ReactNode) => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>
);

const TOOLS: { id: Tool; label: string; icon: ReactNode; hint: string }[] = [
  { id: 'move', label: 'Move', hint: 'Move: drag to look around', icon: I(<><path d="M12 3v18M3 12h18" /><path d="M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3" /></>) },
  { id: 'label', label: 'Label', hint: 'Label: tap walls and floors to tag them', icon: I(<><path d="M3 12V4h8l10 10-8 8L3 12z" /><circle cx="7.5" cy="8.5" r="1.3" /></>) },
  { id: 'upload', label: 'Upload', hint: 'Upload and stitch scans', icon: I(<><path d="M12 16V4M7 9l5-5 5 5" /><path d="M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4" /></>) },
  { id: 'furniture', label: 'Furniture', hint: 'Furniture: place and drag pieces', icon: I(<><path d="M5 11V8a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v3" /><path d="M3 12a2 2 0 0 1 4 0v2h10v-2a2 2 0 0 1 4 0v5H3z" /><path d="M5 17v2M19 17v2" /></>) },
  { id: 'floors', label: 'Floors', hint: 'Floors: tap a room to set its floor', icon: I(<><path d="M3 9l9-5 9 5-9 5z" /><path d="M3 9v6l9 5 9-5V9" /><path d="M7.5 11.5l9-5M12 14v6" /></>) },
  { id: 'style', label: 'Paint', hint: 'Paint & style: colours for walls, trim, doors, furniture…', icon: I(<><rect x="4" y="3" width="13" height="6" rx="1" /><path d="M17 6h3v5h-8v3" /><rect x="10.5" y="14" width="3" height="7" rx="1" /></>) },
  { id: 'lighting', label: 'Lighting', hint: 'Lighting: sun and lamps', icon: I(<><path d="M9 18h6M10 21h4" /><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z" /></>) },
  { id: 'plan', label: 'Plan', hint: 'Floor plan and editor', icon: I(<><rect x="3" y="3" width="18" height="18" rx="1" /><path d="M3 10h8v11M11 14h10M15 3v6" /></>) },
  { id: 'presets', label: 'Presets', hint: 'Saved houses', icon: I(<><path d="M6 3h12v18l-6-4-6 4z" /></>) },
];

/** The tool rail down the left edge of the page. */
export function Rail() {
  const { tool, panel, pick } = useTool();
  return (
    <nav className="rail" aria-label="Tools">
      <div className="brand" aria-hidden="true">RP</div>
      {TOOLS.map((t) => (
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
