import { useEffect, useState } from 'react';
import { Viewport } from '../scene/Viewport';
import { useScans } from '../store/useScans';
import { LightingPanel } from './LightingPanel';
import { ScansPanel } from './ScansPanel';
import { FloorplanPanel } from './FloorplanPanel';
import { usePlan } from '../store/usePlan';
import { PlanEditor } from './PlanEditor';

export function App() {
  const [message, setMessage] = useState('Sample room. Add your scans to replace it.');
  const load = useScans((s) => s.load);
  const loadPlan = usePlan((s) => s.load);
  const editing = usePlan((s) => s.editing);
  useEffect(() => {
    loadPlan().catch(console.error);
    load().catch((e) => {
      console.error(e);
      setMessage('Could not load saved scans.');
    });
  }, [load, loadPlan]);

  return (
    <>
      <main id="view">
        <Viewport onMessage={setMessage} />
        <div id="status"><span>{message}</span></div>
      </main>
      <aside id="side">
        <ScansPanel onMessage={setMessage} />
        <FloorplanPanel />
        <LightingPanel />
        <section>
          <h2>Coming next</h2>
          <small>
            Projects, tools and printer checks are still in the{' '}
            <a href="./prototype/">original prototype</a> while they're ported.
          </small>
        </section>
      </aside>
      {editing && <PlanEditor />}
    </>
  );
}
