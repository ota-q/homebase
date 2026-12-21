import { describe, expect, it } from 'vitest';
import type { Plan } from '../src/db/schema';
import { usePlan } from '../src/store/usePlan';
import { useView } from '../src/store/useView';
import { useTool } from '../src/store/useTool';

const plan = (): Plan => ({ id: 'p', createdAt: 0, scanIds: [], angle: 0, levels: [{ y: 0, height: 2.6, rooms: [] }], furniture: [], lamps: [] });

describe('lights are part of the house', () => {
  it('writes a new light into the plan, and one undo takes it back', () => {
    usePlan.setState({ plan: plan(), past: [], future: [] });
    useView.getState().addLamp([1, 1.5, 1]);
    const lamps = usePlan.getState().plan!.lamps!;
    expect(lamps).toHaveLength(1);
    expect(useView.getState().lamps).toBe(lamps);
    usePlan.getState().undo();
    expect(usePlan.getState().plan!.lamps).toHaveLength(0);
    expect(useView.getState().lamps).toHaveLength(0);
  });
  it('picking a piece of furniture lets go of the light', () => {
    useView.setState({ selectedLamp: 'x' });
    useTool.getState().set({ selected: 'sofa' });
    expect(useView.getState().selectedLamp).toBeUndefined();
  });
});
