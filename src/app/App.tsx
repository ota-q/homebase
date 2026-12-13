import { useEffect, useState } from 'react';
import { Viewport } from '../scene/Viewport';
import { useScans } from '../store/useScans';
import { LightingPanel } from './LightingPanel';
import { ScansPanel } from './ScansPanel';

export function App() {
  const [message, setMessage] = useState('Sample room. Add your scans to replace it.');
  const load = useScans((s) => s.load);
  useEffect(() => {
    load().catch((e) => {
      console.error(e);
      setMessage('Could not load saved scans.');
    });
  }, [load]);

  return (
    <>
      <main id="view">
        <Viewport onMessage={setMessage} />
        <div id="status"><span>{message}</span></div>
      </main>
      <aside id="side">
        <ScansPanel onMessage={setMessage} />
        <LightingPanel />
        <section>
          <h2>Coming next</h2>
          <small>
            Stitching (3-point match), projects, tools and printer checks are still in the{' '}
            <a href="./prototype/">original prototype</a> while they're ported.
          </small>
        </section>
      </aside>
    </>
  );
}
