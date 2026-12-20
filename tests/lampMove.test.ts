import { describe, expect, it, beforeEach } from 'vitest';
import type { Floorplan } from '../src/lib/floorplan';
import type { Lamp } from '../src/db/schema';
import { lampLift, liftLamp, onWallLamp, slideLamp } from '../src/lib/lamps';
import { LAMP_HISTORY, useView } from '../src/store/useView';

const plan: Floorplan = { angle: 0, levels: [{ y: 0, height: 2.6, rooms: [{ outline: [[0, 0], [4, 0], [4, 3], [0, 3]], holes: [], heights: [2.6, 2.6, 2.6, 2.6], holeHeights: [], area: 12, perimeter: 14 }] }] };
const lamp = (p: Partial<Lamp>): Lamp => ({ id: 'l', name: 'L', kind: 'point', position: [2, 1.5, 1.5], intensity: 4, kelvin: 2700, castShadow: false, ...p });

describe('dragging lamps', () => {
  it('moves a standing lamp across its room at the same height, aimed light and all', () => {
    const l = lamp({ fixture: 'floor', mount: 0, target: [2, 0, 1] });
    const r = slideLamp(plan, l, [3, 2])!;
    expect(r.position).toEqual([3, 1.5, 2]);
    expect(r.target).toEqual([3, 0, 1.5]);
  });
  it('keeps it in its room', () => {
    expect(slideLamp(plan, lamp({ fixture: 'floor', mount: 0 }), [6, 2])).toBeUndefined();
  });
  it('slides a wall lamp along the nearest wall, facing out of it', () => {
    const l = lamp({ fixture: 'sconce', position: [2, 1.6, 0.12], yaw: 0 });
    expect(onWallLamp(plan, l)).toBe(true);
    // dragged towards the right-hand wall: it goes onto that wall, 12 cm off it, facing into the room (−x)
    const r = slideLamp(plan, l, [3.9, 1.5])!;
    expect(r.position[0]).toBeCloseTo(3.88); expect(r.position[2]).toBeCloseTo(1.5); expect(r.position[1]).toBe(1.6);
    expect(r.yaw).toBeCloseTo(-Math.PI / 2);
  });
});

describe('height off the floor', () => {
  it('measures a standing lamp from its base and raises it whole', () => {
    const l = lamp({ fixture: 'table', position: [2, 1.17, 1.5], mount: 0.75 });
    expect(lampLift(plan, l)).toBe(0.75);
    const r = liftLamp(plan, l, 0.9);
    expect(r.mount).toBe(0.9); expect(r.position[1]).toBe(1.32);
  });
  it('lowers a hanging lamp on a longer cord, kept under its ceiling', () => {
    const l = lamp({ fixture: 'pendant', position: [2, 1.9, 1.5], mount: 2.6 });
    expect(lampLift(plan, l)).toBe(1.9);
    expect(liftLamp(plan, l, 1.5)).toMatchObject({ position: [2, 1.5, 1.5], mount: 2.6 });
    expect(liftLamp(plan, l, 5).position[1]).toBe(2.55);
  });
});

describe('undoing lamp changes', () => {
  beforeEach(() => useView.setState({ lamps: [], lampPast: [], lampFuture: [], selectedLamp: undefined }));
  it('undoes adding, changing and removing a lamp, and redoes', async () => {
    const v = () => useView.getState();
    v().addLamp([1, 1, 1]);
    const id = v().lamps[0].id;
    await new Promise((r) => setTimeout(r, 650));
    v().updateLamp(id, { intensity: 9 });
    await new Promise((r) => setTimeout(r, 650));
    v().removeLamp(id);
    expect(v().lamps).toHaveLength(0);
    v().undoLamps();
    expect(v().lamps[0].intensity).toBe(9);
    v().undoLamps();
    expect(v().lamps[0].intensity).toBe(4);
    v().undoLamps();
    expect(v().lamps).toHaveLength(0);
    v().redoLamps();
    expect(v().lamps).toHaveLength(1);
  });
  it('counts a slider sweep or a whole drag as one step', () => {
    const v = () => useView.getState();
    v().addLamp([1, 1, 1]);
    const id = v().lamps[0].id;
    v().holdLamps();
    for (let i = 0; i < 20; i++) v().updateLamp(id, { position: [1 + i / 10, 1, 1] });
    v().releaseLamps();
    v().undoLamps();
    expect(v().lamps[0].position).toEqual([1, 1, 1]);
    expect(LAMP_HISTORY).toBe(30);
  });
});
