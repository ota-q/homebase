import { useEffect, useState } from 'react';
import { Viewport } from '../scene/Viewport';
import { useScans } from '../store/useScans';
import { usePlan } from '../store/usePlan';
import { usePresets } from '../store/usePresets';
import { useTool } from '../store/useTool';
import { LightingPanel } from './LightingPanel';
import { ScansPanel } from './ScansPanel';
import { FloorplanPanel } from './FloorplanPanel';
import { PlanEditor } from './PlanEditor';
import { Rail } from './Rail';
import { LabelMenu } from './LabelMenu';
import { ViewPanel } from './panels/ViewPanel';
import { LabelPanel } from './panels/LabelPanel';
import { FurniturePanel } from './panels/FurniturePanel';
import { PresetsPanel } from './panels/PresetsPanel';
import { FloorsPanel } from './panels/FloorsPanel';
import { StylePanel } from './panels/StylePanel';

export function App() {
  const [message, setMessage] = useState('Sample room. Add your scans with Upload, or start a blank plan under Plan.');
  const load = useScans((s) => s.load);
  const loadPlan = usePlan((s) => s.load);
  const loadPresets = usePresets((s) => s.load);
  const editing = usePlan((s) => s.editing);
  const { tool, panel, pick } = useTool();
  useEffect(() => {
    loadPlan().catch(console.error);
    loadPresets().catch(console.error);
    load().catch((e) => {
      console.error(e);
      setMessage('Could not load saved scans.');
    });
  }, [load, loadPlan, loadPresets]);
  // the first message fades once something else happens
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => setMessage(''), 9000);
    return () => clearTimeout(t);
  }, [message]);

  return (
    <>
      <main id="view">
        <Viewport onMessage={setMessage} />
        {message && <div id="status" role="status"><span>{message}</span></div>}
      </main>
      <Rail />
      {panel && (
        <aside id="side" aria-label={`${tool} panel`}>
          <button className="xclose" aria-label="Hide panel" onClick={() => pick(tool)}>×</button>
          {tool === 'move' && <ViewPanel />}
          {tool === 'label' && <LabelPanel />}
          {tool === 'upload' && <ScansPanel onMessage={setMessage} />}
          {tool === 'furniture' && <FurniturePanel />}
          {tool === 'floors' && <FloorsPanel />}
          {tool === 'style' && <StylePanel />}
          {tool === 'lighting' && <LightingPanel />}
          {tool === 'plan' && <FloorplanPanel />}
          {tool === 'presets' && <PresetsPanel />}
        </aside>
      )}
      <LabelMenu />
      {editing && <PlanEditor />}
    </>
  );
}
