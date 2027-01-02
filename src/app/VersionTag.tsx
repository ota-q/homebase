import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

declare const __BUILD__: string;
declare const __VERSION__: string;

/** The release this page is running (package.json), and the commit it was built from. */
export const VERSION = typeof __VERSION__ === 'string' ? __VERSION__ : 'dev';
export const BUILD = typeof __BUILD__ === 'string' ? __BUILD__ : 'dev';

/** **bold** and `code` in a changelog line, as elements. */
function inline(text: string) {
  return text.split(/(\*\*[^*]+\*\*|`[^`]+`)/).map((t, i) =>
    t.startsWith('**') ? <b key={i}>{t.slice(2, -2)}</b> : t.startsWith('`') ? <code key={i}>{t.slice(1, -1)}</code> : t,
  );
}

/** The changelog's releases: each a heading, its sections and their points. */
export function releases(md: string): { title: string; version: string; body: { head?: string; points: string[] }[] }[] {
  const out: ReturnType<typeof releases> = [];
  for (const line of md.split('\n')) {
    if (line.startsWith('## ')) out.push({ title: line.slice(3), version: line.slice(3).split(' ')[0], body: [] });
    else if (!out.length) continue;
    else if (line.startsWith('### ')) out[out.length - 1].body.push({ head: line.slice(4), points: [] });
    else if (line.startsWith('- ')) {
      const r = out[out.length - 1];
      if (!r.body.length) r.body.push({ points: [] });
      r.body[r.body.length - 1].points.push(line.slice(2));
    } else if (line.startsWith('  ') && line.trim()) {
      // a point carried on to the next line
      const b = out[out.length - 1].body.at(-1);
      if (b?.points.length) b.points[b.points.length - 1] += ' ' + line.trim();
    }
  }
  return out;
}

/** What changed, release by release, this one first and marked; loaded only when opened. */
function Changelog({ onClose }: { onClose: () => void }) {
  const [md, setMd] = useState<string>();
  useEffect(() => {
    import('../../CHANGELOG.md?raw').then((m) => setMd(m.default), () => setMd(''));
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onClose]);
  const list = md ? releases(md).filter((r) => r.body.some((b) => b.points.length)) : [];
  return createPortal(
    <div className="changelog-back" onPointerDown={onClose}>
      <div className="changelog" role="dialog" aria-label="What's new" onPointerDown={(e) => e.stopPropagation()}>
        <div className="row"><b>What's new</b><span className="mute">You're on v{VERSION} · {BUILD}</span><button className="x" aria-label="Close" onClick={onClose}>×</button></div>
        <div className="changelog-body">
          {md === undefined ? <p className="note">Loading…</p> : !list.length ? <p className="note">The changelog isn't available.</p> : list.map((r) => (
            <section key={r.title} className={r.version === VERSION ? 'current' : undefined}>
              <h3>{r.title}{r.version === VERSION && <span className="youare">this version</span>}</h3>
              {r.body.filter((b) => b.points.length).map((b, i) => (
                <div key={i}>
                  {b.head && <h4>{b.head}</h4>}
                  <ul>{b.points.map((p, k) => <li key={k}>{inline(p)}</li>)}</ul>
                </div>
              ))}
            </section>
          ))}
        </div>
      </div>
    </div>,
    document.body,
  );
}

/** Under the view pad, always: the version this page is on. Tap it for what's changed. */
export function VersionTag() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="versiontag" title="What's new in this version" onClick={() => setOpen(true)}>v{VERSION} · {BUILD}</button>
      {open && <Changelog onClose={() => setOpen(false)} />}
    </>
  );
}
