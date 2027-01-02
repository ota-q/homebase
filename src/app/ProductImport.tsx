import { useRef, useState } from 'react';
import { Fold } from './Fold';
import { Tip } from './Tips';
import type { Shape } from '../lib/furniture';
import { SHAPES } from '../lib/furniture';
import type { ProductInfo } from '../lib/productImport';
import { getApiKey, guessShape, ImportError, importProduct, nameFromUrl, parseDimensions, setApiKey } from '../lib/productImport';
import { usePlan } from '../store/usePlan';
import { usePresets } from '../store/usePresets';
import { useTool } from '../store/useTool';
import { byName } from '../lib/catalogSearch';

/** Turns a product link (or text copied from its page) into a catalogue piece, ready to place. */
export function ProductImport() {
  const plan = usePlan((s) => s.plan);
  const addToCatalog = usePresets((s) => s.addToCatalog);
  const setTool = useTool((s) => s.set);
  const [url, setUrl] = useState('');
  const [variant, setVariant] = useState('');
  const [key, setKey] = useState(getApiKey);
  const [keyOpen, setKeyOpen] = useState(!getApiKey());
  const [paste, setPaste] = useState('');
  const [pasteOpen, setPasteOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [found, setFound] = useState<(ProductInfo & { found?: boolean }) | undefined>();
  const abort = useRef<AbortController | undefined>(undefined);

  const okUrl = /^https?:\/\/\S+\.\S+/.test(url.trim());

  const lookUp = async () => {
    if (!okUrl) return setMsg('Paste the full link, starting with https://');
    if (!key) { setKeyOpen(true); return setMsg('Add an API key to read the page, or paste the dimensions instead.'); }
    abort.current?.abort();
    const ac = (abort.current = new AbortController());
    setBusy(true); setMsg('Reading the page… this can take up to a minute.'); setFound(undefined);
    try {
      const p = await importProduct(url.trim(), key, variant.trim(), ac.signal);
      setFound(p);
      setMsg(p.found ? '' : 'Could not find exact dimensions; these are typical sizes. Check them before placing.');
    } catch (e) {
      if (ac.signal.aborted) return;
      setMsg(e instanceof ImportError ? e.message : 'Something went wrong reading the page. Try the paste option.');
      if (e instanceof ImportError && e.kind === 'key') setKeyOpen(true);
    } finally {
      if (abort.current === ac) setBusy(false);
    }
  };

  const fromPaste = () => {
    const dims = parseDimensions(paste);
    if (!dims) return setMsg('No dimensions found in that text. It needs something like 84" W x 38" D x 33" H, or Width: 213 cm.');
    const name = nameFromUrl(url) || paste.split('\n').map((l) => l.trim()).find((l) => l.length > 3 && !/\d/.test(l))?.slice(0, 60) || 'Product';
    setFound({ name, shape: guessShape(name + ' ' + paste + ' ' + url), size: dims.size, color: '#9a8f84', url: okUrl ? url.trim() : undefined, found: true });
    setMsg('');
  };

  const edit = (patch: Partial<ProductInfo>) => found && setFound({ ...found, ...patch });

  const add = async () => {
    if (!found) return;
    const id = await addToCatalog({ name: found.name, shape: found.shape, size: found.size, color: found.color, ...(found.url ? { url: found.url } : {}), ...(found.image ? { image: found.image } : {}) });
    setTool({ armed: id, selected: undefined });
    setFound(undefined); setUrl(''); setVariant(''); setPaste('');
    setMsg(plan ? `${found.name} added. Tap the floor where it goes.` : `${found.name} added to the catalogue.`);
  };

  return (
    <Fold id="product" title="Add from a product link" force={busy || !!found || !!msg}>
    <div className="prodimport">
      <div className="row">
        <input type="url" inputMode="url" placeholder="https://… product page" aria-label="Product link" value={url} onChange={(e) => setUrl(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && void lookUp()} />
        <button className="pill primary" disabled={busy || !url} onClick={() => void lookUp()}>{busy ? 'Reading…' : 'Get size'}</button>
      </div>
      <input type="text" placeholder="Size or variant, if the page offers several (optional)" aria-label="Variant" value={variant} onChange={(e) => setVariant(e.target.value)} style={{ marginTop: 6 }} />
      <div className="btnrow">
        <button className="link" onClick={() => setKeyOpen(!keyOpen)}>{key ? 'API key saved' : 'Add API key'}</button>
        <button className="link" onClick={() => setPasteOpen(!pasteOpen)}>No key? Paste the dimensions</button>
        {busy && <button className="link" onClick={() => { abort.current?.abort(); setBusy(false); setMsg(''); }}>Cancel</button>}
      </div>
      {keyOpen && (
        <div className="keybox">
          <input type="password" autoComplete="off" placeholder="sk-ant-…" aria-label="Anthropic API key" value={key} onChange={(e) => setKey(e.target.value)} onBlur={() => setApiKey(key)} />
          <Tip>Your Claude API key, from the Claude Console (console.anthropic.com, under API keys). It is kept in this browser only and sent only to api.anthropic.com. Each look-up uses a few cents of credit.</Tip>
          {key && <p className="note"><button className="link" onClick={() => { setKey(''); setApiKey(''); }}>Forget key</button></p>}
        </div>
      )}
      {pasteOpen && (
        <div className="keybox">
          <textarea rows={3} placeholder={'Copy the dimensions from the page, e.g.\nOverall: 84" W x 38" D x 33" H'} aria-label="Dimensions text" value={paste} onChange={(e) => setPaste(e.target.value)} />
          <button className="pill" disabled={!paste.trim()} onClick={fromPaste}>Read dimensions</button>
        </div>
      )}
      {msg && <p className="note" role="status">{msg}</p>}
      {found && (
        <div className="prodcard">
          {found.image && <img src={found.image} alt="" referrerPolicy="no-referrer" onError={(e) => (e.currentTarget.style.display = 'none')} />}
          <input type="text" aria-label="Name" value={found.name} onChange={(e) => edit({ name: e.target.value })} />
          <select aria-label="Shape" value={found.shape} onChange={(e) => edit({ shape: e.target.value as Shape })}>
            {(Object.keys(SHAPES) as Shape[]).sort((a, b) => byName(SHAPES[a], SHAPES[b])).map((s) => <option key={s} value={s}>{SHAPES[s]}</option>)}
          </select>
          <div className="row">
            {(['Width', 'Height', 'Depth'] as const).map((l, i) => (
              <label key={l} className="num">
                {l} (m)
                <input type="text" inputMode="decimal" defaultValue={found.size[i].toFixed(2)} key={l + found.size[i]}
                  onBlur={(e) => { const v = parseFloat(e.target.value.replace(',', '.')); if (v > 0) edit({ size: found.size.map((s, k) => (k === i ? v : s)) as ProductInfo['size'] }); }} />
              </label>
            ))}
            <label className="num">Colour<input type="color" value={found.color} onChange={(e) => edit({ color: e.target.value })} /></label>
          </div>
          {found.notes && <p className="note">{found.notes}</p>}
          <div className="btnrow">
            <button className="pill primary" onClick={() => void add()}>{plan ? 'Add & place' : 'Add to catalogue'}</button>
            <button className="pill" onClick={() => setFound(undefined)}>Discard</button>
          </div>
        </div>
      )}
    </div>
    </Fold>
  );
}
