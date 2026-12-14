import { useState } from 'react';
import { rot } from '../lib/floorplan';
import { compassName, sunAt, today, type Site } from '../lib/site';
import { usePlan } from '../store/usePlan';
import { useView } from '../store/useView';

type Place = { name: string; latitude: number; longitude: number; timezone?: string; country?: string; admin1?: string };

/** Where the home is and which way it faces, so the sun is the real one. */
export function SiteControls() {
  const site = useView((s) => s.site), date = useView((s) => s.date), hour = useView((s) => s.timeOfDay), set = useView((s) => s.set);
  const plan = usePlan((s) => s.plan);
  const [q, setQ] = useState('');
  const [found, setFound] = useState<Place[] | null>(null);
  const [msg, setMsg] = useState('');
  const put = (patch: Partial<Site>) => set({ site: { lat: 0, lon: 0, north: 0, ...site, ...patch } });

  const search = async () => {
    if (!q.trim()) return;
    setMsg('Searching…');
    try {
      const r = await fetch(`https://geocoding-api.open-meteo.com/v1/search?count=5&language=en&format=json&name=${encodeURIComponent(q.trim())}`);
      const j = (await r.json()) as { results?: Place[] };
      setFound(j.results ?? []);
      setMsg(j.results?.length ? '' : 'Nothing found. Try the city name only, or type the latitude and longitude.');
    } catch {
      setMsg("Couldn't search (offline?). Use your location, or type the latitude and longitude.");
    }
  };
  const locate = () => {
    if (!navigator.geolocation) return setMsg('This browser can’t share its location.');
    setMsg('Finding you…');
    navigator.geolocation.getCurrentPosition(
      (p) => {
        put({ lat: +p.coords.latitude.toFixed(4), lon: +p.coords.longitude.toFixed(4), tz: Intl.DateTimeFormat().resolvedOptions().timeZone, name: 'My location' });
        setMsg('');
      },
      () => setMsg('Location was refused or unavailable. Search for your city instead.'),
      { timeout: 15000 },
    );
  };

  const sun = site ? sunAt(site, date ?? today(), hour, plan?.angle ?? 0) : null;
  return (
    <div className="site">
      <div className="seglabel">Location</div>
      {site ? (
        <p className="note" style={{ marginTop: 0 }}>
          <b style={{ color: 'var(--ink)' }}>{site.name ?? 'Home'}</b> · {site.lat.toFixed(3)}, {site.lon.toFixed(3)}{site.tz ? ` · ${site.tz}` : ''}{' '}
          <button className="link" onClick={() => set({ site: undefined })}>Clear</button>
        </p>
      ) : (
        <p className="note" style={{ marginTop: 0 }}>Set where your home is and the sun comes in at the real angle for the date and time.</p>
      )}
      <div className="pillrow">
        <input type="text" placeholder="City or address" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && void search()} aria-label="City" />
        <button className="pill mini" onClick={() => void search()}>Search</button>
      </div>
      {found && found.length > 0 && (
        <ul className="list">
          {found.map((p, i) => (
            <li key={i}>
              <button className="link" style={{ textDecoration: 'none', color: 'var(--ink)', fontSize: 13 }} onClick={() => {
                put({ lat: p.latitude, lon: p.longitude, tz: p.timezone, name: [p.name, p.admin1, p.country].filter(Boolean).join(', ') });
                setFound(null);
              }}>
                {[p.name, p.admin1, p.country].filter(Boolean).join(', ')}
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="btnrow">
        <button className="pill mini" onClick={locate}>Use my location</button>
        <label className="num">Lat<input type="text" inputMode="decimal" value={site?.lat ?? ''} onChange={(e) => Number.isFinite(+e.target.value) && put({ lat: +e.target.value, name: undefined })} /></label>
        <label className="num">Lon<input type="text" inputMode="decimal" value={site?.lon ?? ''} onChange={(e) => Number.isFinite(+e.target.value) && put({ lon: +e.target.value, name: undefined })} /></label>
      </div>
      {msg && <p className="note">{msg}</p>}
      {site && (
        <>
          <div className="seglabel">Which way the home faces</div>
          <div className="northrow">
            <Compass north={site.north} />
            <div style={{ flex: 1 }}>
              <div className="row">
                <label htmlFor="north">Top faces</label>
                <input id="north" type="range" min={0} max={359} value={site.north} onChange={(e) => put({ north: +e.target.value })} />
                <output>{compassName(site.north)} {site.north}°</output>
              </div>
              <p className="note" style={{ margin: 0 }}>Turn the arrow until it points north on your floor plan. A phone compass held along a wall helps.</p>
            </div>
          </div>
          <div className="row" style={{ marginTop: 6 }}>
            <label htmlFor="date">Date</label>
            <input id="date" type="date" value={date ?? today()} onChange={(e) => set({ date: e.target.value || undefined })} />
            {date && <button className="link" onClick={() => set({ date: undefined })}>Today</button>}
          </div>
          {sun && (
            <p className="note">
              {sun.altitude > 0 ? `Sun ${Math.round(sun.altitude)}° up, from the ${compassName(sun.azimuth)} (${Math.round(sun.azimuth)}°).` : 'The sun is down.'}
            </p>
          )}
        </>
      )}
    </div>
  );
}

/** The plan's outline as the editor shows it, with north marked. */
function Compass({ north }: { north: number }) {
  const plan = usePlan((s) => s.plan), level = usePlan((s) => s.level);
  const rooms = plan?.levels[level]?.rooms ?? [];
  const pts = rooms.map((r) => r.outline.map(([x, z]) => rot(x, z, -(plan?.angle ?? 0))));
  const all = pts.flat();
  const S = 96;
  let path = '';
  if (all.length) {
    const xs = all.map((p) => p[0]), zs = all.map((p) => p[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
    const k = (S - 28) / Math.max(x1 - x0, z1 - z0, 0.1), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    path = pts.map((l) => 'M' + l.map(([x, z]) => `${(S / 2 + (x - cx) * k).toFixed(1)},${(S / 2 + (z - cz) * k).toFixed(1)}`).join('L') + 'Z').join('');
  }
  const a = (-north * Math.PI) / 180, r = S / 2 - 6, tip = [S / 2 + Math.sin(a) * r, S / 2 - Math.cos(a) * r];
  return (
    <svg className="compass" viewBox={`0 0 ${S} ${S}`} width={S} height={S} aria-label={`North is ${north}° from the top of the plan`}>
      <circle cx={S / 2} cy={S / 2} r={S / 2 - 1} />
      {path && <path d={path} className="cplan" />}
      <line x1={S / 2} y1={S / 2} x2={tip[0]} y2={tip[1]} className="cneedle" />
      <text x={S / 2 + Math.sin(a) * (r - 12)} y={S / 2 - Math.cos(a) * (r - 12)}>N</text>
    </svg>
  );
}
