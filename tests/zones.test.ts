import { describe, expect, it } from 'vitest';
import type { Floorplan } from '../src/lib/floorplan';
import type { Lamp } from '../src/db/schema';
import { addZone, deleteZone, inZone, moveZone, moveZoneCorner, setZone, zoneArea, zoneAt } from '../src/lib/zones';
import { addItem, moveRoom, updateItem } from '../src/lib/planEdit';
import { houseModel } from '../src/lib/houseModel';
import { facePuck, onWallLamp, puckFacing } from '../src/lib/lamps';
import { CATALOG, furnitureParts, sizedScreen } from '../src/lib/furniture';
import { DEFAULT_FLOOR } from '../src/lib/floors';
import { slideOf, stackItems } from '../src/lib/openings';

const plan = (): Floorplan => ({ angle: 0, levels: [{ y: 0, height: 2.6, rooms: [{ outline: [[0, 0], [6, 0], [6, 4], [0, 4]], holes: [], heights: [2.6, 2.6, 2.6, 2.6], holeHeights: [], area: 24, perimeter: 20 }] }] });

describe('floor zones', () => {
  it('adds a 2 × 2 m zone where tapped, square to the walls', () => {
    const r = addZone(plan(), 0, [2, 2]);
    const z = r.plan.levels[0].zones![0];
    expect(z.id).toBe(r.id);
    expect(zoneArea(z.outline)).toBeCloseTo(4);
    expect(inZone(z, [2, 2])).toBe(true);
    expect(zoneAt(r.plan, 0, [2.5, 2.5])).toBe(0);
    expect(zoneAt(r.plan, 0, [4, 2])).toBe(-1);
  });
  it('picks the zone on top where two overlap', () => {
    const a = addZone(plan(), 0, [2, 2]), b = addZone(a.plan, 0, [2.5, 2]);
    expect(zoneAt(b.plan, 0, [2.2, 2])).toBe(1);
  });
  it('names, floors, moves and deletes', () => {
    const r = addZone(plan(), 0, [2, 2]);
    let p = setZone(r.plan, 0, r.id, { name: 'Kitchen', floor: DEFAULT_FLOOR });
    expect(p.levels[0].zones![0]).toMatchObject({ name: 'Kitchen', floor: DEFAULT_FLOOR });
    p = moveZone(p, 0, r.id, [1, 0.5]);
    expect(zoneAt(p, 0, [3.8, 3.3])).toBe(0);
    expect(deleteZone(p, 0, r.id).levels[0].zones).toEqual([]);
  });
  it('resizes from a corner and stays a rectangle', () => {
    const r = addZone(plan(), 0, [2, 2]); // corners (1,1) (3,1) (3,3) (1,3)
    const p = moveZoneCorner(r.plan, 0, r.id, 2, [4, 3.5]);
    expect(p.levels[0].zones![0].outline).toEqual([[1, 1], [4, 1], [4, 3.5], [1, 3.5]]);
    expect(zoneArea(p.levels[0].zones![0].outline)).toBeCloseTo(7.5);
  });
  it('goes with its room when the room moves', () => {
    const r = addZone(plan(), 0, [2, 2]);
    const p = moveRoom(r.plan, 0, 0, [10, 0]);
    expect(p.levels[0].zones![0].outline[0]).toEqual([11, 1]);
  });
  it('lies on the floor in its own finish, and only once it has one', () => {
    const r = addZone(plan(), 0, [2, 2]);
    expect(houseModel(r.plan).surfaces.some((s) => s.kind === 'zone')).toBe(false);
    const s = houseModel(setZone(r.plan, 0, r.id, { floor: DEFAULT_FLOOR })).surfaces.find((x) => x.kind === 'zone')!;
    expect(s.finish).toEqual(DEFAULT_FLOOR);
    const floor = houseModel(r.plan).surfaces.find((x) => x.kind === 'floor')!;
    expect(s.y).toBeGreaterThan(floor.y);
    expect(s.y - floor.y).toBeLessThan(0.01);
  });
});

describe('puck lights facing', () => {
  const p = plan();
  const puck = (x: Partial<Lamp>): Lamp => ({ id: 'p', name: 'Puck', kind: 'spot', fixture: 'puck', position: [2, 0.9, 2], intensity: 2, kelvin: 2700, castShadow: false, ...x });
  it('reads which way it shines', () => {
    expect(puckFacing(puck({ mount: 0.915 }))).toBe('down');
    expect(puckFacing(puck({ mount: 0.88 }))).toBe('up');
    expect(puckFacing(puck({ sideways: true }))).toBe('wall');
  });
  it('turns up and back down', () => {
    const up = { ...puck({ mount: 0.915 }), ...facePuck(p, puck({ mount: 0.915 }), 'up') };
    expect(puckFacing(up)).toBe('up');
    expect(puckFacing({ ...up, ...facePuck(p, up, 'down') })).toBe('down');
  });
  it('goes flat onto the nearest wall, shining out of it', () => {
    const l = puck({ position: [2, 1.2, 0.3], mount: 1.215 });
    const w = { ...l, ...facePuck(p, l, 'wall') } as Lamp;
    expect(puckFacing(w)).toBe('wall');
    expect(onWallLamp(p, w)).toBe(true);
    expect(w.position[2]).toBeCloseTo(0.008);
    expect(w.position[1]).toBe(1.2);
    expect(Math.cos(w.yaw!)).toBeCloseTo(1); // facing +z, into the room
  });
  it('has no wall to go onto in the middle of nowhere', () => {
    expect(facePuck(p, puck({ position: [20, 1, 20] }), 'wall')).toBeUndefined();
  });
});

describe('TV on legs', () => {
  const t = CATALOG.find((c) => c.id === 'standtv')!;
  it('is in the catalogue and stands on its own feet', () => {
    expect(t.shape).toBe('standtv');
    const parts = furnitureParts({ shape: 'standtv', size: t.size });
    expect(parts.some((x) => x.screen)).toBe(true);
    // something reaches the floor, and the screen is held clear of it
    expect(Math.min(...parts.map((x) => x.c[1] - x.s[1] / 2))).toBeLessThan(0.01);
    const screen = parts.find((x) => x.screen)!;
    expect(screen.c[1] - screen.s[1] / 2).toBeGreaterThan(0.08);
  });
  it('resizes by screen size, legs included', () => {
    const a = sizedScreen({ shape: 'standtv', size: t.size }, '55');
    const b = sizedScreen({ shape: 'standtv', size: t.size }, '75');
    expect(b.size![0]).toBeGreaterThan(a.size![0]);
    expect(b.size![1]).toBeGreaterThan(a.size![1]);
  });
});

describe('windows over doors line up', () => {
  it('stacks a window over a door at the same place along the wall, same width', () => {
    const p = plan();
    const d = addItem(p, { level: 0, room: 0, loop: -1 }, 0, 2, 'door');
    const w = addItem(d.plan, { level: 0, room: 0, loop: -1 }, 0, 2, 'window');
    const items = stackItems(w.plan.levels[0].rooms[0].items!, () => 2.6);
    const door = items.find((x) => x.id === d.id)!, win = items.find((x) => x.id === w.id)!;
    expect(win.d).toBeCloseTo(door.d);
    expect(win.width).toBeCloseTo(door.width);
    // it sits on the door's head trim, and the door's frame runs on up round it
    expect(win.sill).toBeGreaterThan(door.sill + door.height);
    expect(win.sill - (door.sill + door.height)).toBeLessThan(0.08);
    expect(win.sill + win.height).toBeLessThanOrEqual(2.6);
    expect(door.topped).toBeCloseTo(win.sill + win.height);
  });
});

describe('a puck outside the room', () => {
  it('goes on the outer face of the wall, a wall thickness out', () => {
    const p: Floorplan = { angle: 0, levels: [{ y: 0, height: 2.6, rooms: [{ outline: [[0, 0], [6, 0], [6, 4], [0, 4]], holes: [], heights: [2.6, 2.6, 2.6, 2.6], holeHeights: [], area: 24, perimeter: 20 }] }] };
    const l: Lamp = { id: 'p', name: 'Puck', kind: 'spot', fixture: 'puck', position: [2, 1.2, -0.3], intensity: 2, kelvin: 2700, castShadow: false };
    const w = facePuck(p, l, 'wall')!;
    expect(w.position![2]).toBeCloseTo(-0.108);
    expect(Math.cos(w.yaw!)).toBeCloseTo(-1); // facing −z, away from the house
  });
});

describe('sliding and barn doors open and shut', () => {
  it('starts a sliding door shut and a barn door half open', () => {
    expect(slideOf({ kind: 'sliding' })).toBe(0);
    expect(slideOf({ kind: 'barn' })).toBe(0.45);
    expect(slideOf({ kind: 'sliding', slide: 3 })).toBe(1);
  });
  it('draws the door slid as far as it is set', () => {
    for (const kind of ['sliding', 'barn'] as const) {
      const d = addItem(plan(), { level: 0, room: 0, loop: -1 }, 0, 3, kind);
      const at = (slide: number) => JSON.stringify(houseModel(updateItem(d.plan, 0, d.id, { slide })).solids);
      expect(at(0)).not.toEqual(at(1));
      expect(at(0.5)).not.toEqual(at(1));
    }
  });
});
