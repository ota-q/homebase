import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { Tip } from './Tips';
import { ikeaName, ikeaSize, ikeaUrl, searchIkea, topCategories } from '../lib/ikea';
import { useIkea } from '../store/useIkea';
import { useTool } from '../store/useTool';

const kb = (b: number) => (b >= 1e6 ? `${(b / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1e3))} KB`);

/**
 * The IKEA catalogue: search IKEA's products (or browse a category), pick one, then tap where it goes. Its
 * model downloads when it's picked, and is drawn as IKEA made it.
 */
export function IkeaCatalog({ disabled }: { disabled: boolean }) {
  const { status, done, of, items, categories, error, fetching, load, pick } = useIkea();
  const armed = useTool((s) => s.armed);
  const [query, setQuery] = useState('');
  const [cat, setCat] = useState('');
  const [limit, setLimit] = useState(48);
  const q = useDeferredValue(query);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => setLimit(48), [q, cat]);
  const tops = useMemo(() => topCategories(categories), [categories]);
  const found = useMemo(() => searchIkea(items, q, cat, limit), [items, q, cat, limit]);

  return (
    <>
      <Tip>IKEA's own models and photos, from a public dataset on Hugging Face. A model downloads when you pick it, then stays in your browser for next time.</Tip>
      {status === 'loading' && <p className="note">Loading the IKEA list… {done} of {of || '…'}</p>}
      {status === 'error' && (
        <p className="note">Couldn't load the IKEA list ({error}). <button className="pill" onClick={() => { useIkea.setState({ status: 'idle' }); void load(); }}>Try again</button></p>
      )}
      <input className="search" type="search" placeholder="Search IKEA (BILLY, sofa, oak…)" aria-label="Search IKEA" value={query}
        onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape') setQuery(''); e.stopPropagation(); }} />
      <select aria-label="IKEA category" value={cat} onChange={(e) => setCat(e.target.value)} style={{ width: '100%', marginBottom: 6 }}>
        <option value="">All categories</option>
        {tops.map((c) => <option key={c.path[0]} value={c.path[0]}>{c.name} ({c.count})</option>)}
      </select>
      {status === 'ready' && error && <p className="note">{error}</p>}
      {status === 'ready' && !q.trim() && !cat && <p className="note">Type a product name or what it is, or pick a category.</p>}
      {status === 'ready' && (q.trim() || cat) && !found.list.length && <p className="note">No IKEA product matches “{q}”.</p>}
      {found.list.length > 0 && (
        <div className="catalog ikea" role="listbox" aria-label="IKEA products to place">
          {found.list.map((it) => {
            const id = `ikea:${it.id}`, size = ikeaSize(it), busy = fetching === it.id;
            return (
              <button key={it.hash} role="option" aria-selected={armed === id} className={'tile' + (armed === id ? ' active' : '') + (busy ? ' busy' : '')}
                disabled={disabled || (!!fetching && !busy)} onClick={() => void pick(it)} title={ikeaName(it)}>
                {it.image ? <img className="thumb" src={ikeaUrl(it.image)} alt="" loading="lazy" draggable={false} onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} /> : <span className="thumb" />}
                <span><b>{it.name}</b> {it.type}</span>
                <small>{busy ? 'Loading model…' : [it.variant, size && size.map((v) => Math.round(v * 100)).join(' × ') + ' cm', kb(it.bytes)].filter(Boolean).join(' · ')}</small>
                {it.productUrl && <a className="src" href={it.productUrl} target="_blank" rel="noreferrer noopener" onClick={(e) => e.stopPropagation()} aria-label={`Open the ${it.name} product page`}>↗</a>}
              </button>
            );
          })}
        </div>
      )}
      {found.more && <button className="pill" style={{ marginTop: 8 }} onClick={() => setLimit((n) => n + 48)}>Show more</button>}
    </>
  );
}
