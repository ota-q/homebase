import { Tip, TipButton, Tips } from './Tips';
import { useEffect, useState, type CSSProperties } from 'react';
import { Viewport } from '../scene/Viewport';
import { useScans } from '../store/useScans';
import { usePlan } from '../store/usePlan';
import { usePresets } from '../store/usePresets';
import { useTool } from '../store/useTool';
import { useView } from '../store/useView';
import { ScansPanel } from './ScansPanel';
import { PlanEditor } from './PlanEditor';
import { ElevationView } from './ElevationView';
import { useAutoHide } from './useAutoHide';
import { Rail } from './Rail';
import { WallsPanel } from './panels/WallsPanel';
import { ViewPanel } from './panels/ViewPanel';
import { FurniturePanel } from './panels/FurniturePanel';
import { FloorsPanel } from './panels/FloorsPanel';
import { SettingsPanel } from './panels/SettingsPanel';
import { VersionTag } from './VersionTag';
import { SideGrip } from './SideGrip';
import { ProjectsPanel } from './panels/ProjectsPanel';
import { DevMode } from './DevMode';
import { useEditKeys } from './useEditKeys';
import { Rendering } from './Rendering';
import { VIEW_ONLY } from '../lib/shareHouse';
import { ViewPad } from './ViewPad';

/** Is the window wide enough for the plan and elevation to sit beside the open panel? */
function useWide() {
  const q = '(min-width: 900px)';
  const [wide, setWide] = useState(() => window.matchMedia?.(q).matches ?? true);
  useEffect(() => {
    const m = window.matchMedia?.(q);
    if (!m) return;
    const f = () => setWide(m.matches);
    m.addEventListener('change', f);
    return () => m.removeEventListener('change', f);
  }, []);
  return wide;
}

/** Across the top when looking at the shared house: whose it is, that nothing is kept, and the way to your own. */
function SharedBar() {
  const name = usePlan((s) => s.shared);
  return (
    <div id="sharedbar" role="status">
      <Tips>
        <span>{name ? <><b>{name}</b> · </> : null}View only</span>
        <TipButton label="About this page" />
        <Tip>Look around: walk through it in 3D, or see the plan and elevations. Nothing you change is saved.</Tip>
      </Tips>
      <a href="./">Plan your own</a>
    </div>
  );
}

export function App() {
  const [message, setMessage] = useState('');
  const load = useScans((s) => s.load);
  const loadPlan = usePlan((s) => s.load);
  const loadPresets = usePresets((s) => s.load);
  const plan = usePlan((s) => s.plan);
  const mode = useView((s) => s.mode);
  useEditKeys();
  const { tool, panel, pick } = useTool();
  const wide = useWide();
  const autoHide = useView((s) => s.autoHide);
  const tuck = useAutoHide(autoHide && panel && mode === '3d');
  useEffect(() => {
    if (VIEW_ONLY) {
      // the shared house only: not this browser's own scans and houses
      if (useTool.getState().tool !== 'view') useTool.setState({ tool: 'view' });
      // always the clean house in 3D: no scans to show, and no plan or elevation to work on; walls start
      // see-through (quickest to draw, and it shows every room at once); the visitor can still change them
      useView.getState().set({ mode: '3d', display: 'plan', walls: 'see', roomTags: false });
      useScans.setState({ loaded: true });
      loadPlan().then(() => { const e = usePlan.getState().error; if (e) setMessage(e); }).catch(console.error);
      return;
    }
    loadPlan().then(() => {
      // nothing saved yet: say where to start
      if (!usePlan.getState().plan && !useScans.getState().scans.length) setMessage('Add your scans with Upload, or start a blank plan in Settings.');
    }).catch(console.error);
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
  // plan and elevation need a plan; the plan editor is Plan mode
  useEffect(() => {
    if (mode !== '3d' && !plan) useView.getState().set({ mode: '3d' });
    if (usePlan.getState().editing !== (mode === 'plan' && !!plan)) usePlan.setState({ editing: mode === 'plan' && !!plan });
  }, [mode, plan]);

  // on a phone the panel would cover the plan or elevation: put it away when switching to them
  useEffect(() => {
    if (mode !== '3d' && !wide) useTool.getState().set({ panel: false });
  }, [mode, wide]);

  // the flat views sit to the right of the panel when there's room
  const stage = { '--stage-left': panel && wide ? '446px' : undefined } as CSSProperties;
  return (
    <div style={stage} className={mode === "3d" ? undefined : "flat"}>
      <main id="view">
        <Viewport onMessage={setMessage} />
        {message && mode === '3d' && <div id="status" role="status"><span>{message}</span></div>}
        {mode === '3d' && <ViewPad />}
        <VersionTag />
      </main>
      {mode === 'plan' && plan && <PlanEditor />}
      {mode === 'elevation' && plan && <ElevationView />}
      <Rail />
      {VIEW_ONLY && <SharedBar />}
      {!VIEW_ONLY && <DevMode />}
      <Rendering />
      {panel && (
        <aside id="side" aria-label={`${tool} panel`} className={tuck === 'shown' ? undefined : tuck}>
          <button className="xclose" aria-label="Hide panel" onClick={() => pick(tool)}>×</button>
          <Tips>
          {tool === 'upload' && <ScansPanel onMessage={setMessage} />}
          {tool === 'view' && <ViewPanel />}
          {tool === 'walls' && <WallsPanel />}
          {tool === 'floors' && <FloorsPanel />}
          {tool === 'furniture' && <FurniturePanel />}
          {tool === 'projects' && <ProjectsPanel />}
          {tool === 'settings' && <SettingsPanel />}
          </Tips>
        </aside>
      )}
      {panel && <SideGrip key={tool} />}
    </div>
  );
}
