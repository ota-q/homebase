// Data model from the README. Units: metres and radians in the scene, centimetres for project sizes.
import type { Site } from '../lib/site';
import type { Size3, Vec3 } from '../lib/types';
import type { Pose } from '../lib/align';
import type { Floorplan } from '../lib/floorplan';
import type { Furniture, FurnitureType } from '../lib/furniture';

export type Id = string;

export interface Room { id: Id; name: string; floor?: string; measurements: Measurement[] }
export interface Measurement { label: string; valueCm: number; from: Vec3; to: Vec3 }

export interface Scan {
  id: Id;
  name: string;
  roomId?: Id;
  /** Original GLB in the blobs table, never modified. */
  blobId: Id;
  visible: boolean;
  /** 90° steps around X, for scans that load on their side. */
  tilt: 0 | 1 | 2 | 3;
  align: Pose;
  anchor?: boolean;
  fitErrorCm?: number;
  createdAt: number;
}

export interface StoredBlob { id: Id; data: ArrayBuffer }

/** A light on a track: a spot, or a pendant on its cord; `at` is along the rail from its middle (m). */
export interface TrackHead {
  kind: 'spot' | 'concrete' | 'pendant' | 'paper';
  at: number;
  /** pendants: cord length below the rail (m) */
  drop?: number;
  /** spots: how far it's aimed off straight down, degrees (+ to one side of the rail, − the other) */
  aim?: number;
}

export interface Lamp {
  id: Id;
  roomId?: Id;
  name: string;
  /** The light group it belongs to (a smart-home room or scene, say "Living room ceiling"); none when unset. */
  group?: string;
  kind: 'point' | 'spot' | 'strip' | 'area';
  position: [number, number, number];
  target?: [number, number, number];
  lumens?: number;
  intensity: number;
  kelvin: number;
  castShadow: boolean;
  /** What it looks like and how it throws light; a bare bulb when unset. */
  fixture?: LampFixture;
  /** How big the fixture is drawn, times its usual size (1 when unset); it grows from where it's fixed. */
  scale?: number;
  /** A coloured light (#rrggbb) instead of white at `kelvin`. */
  color?: string;
  /** Where it's fixed: the floor or table it stands on, or the ceiling it hangs from (y, m). */
  mount?: number;
  /** Which way it faces (sconces) or runs (light strips), radians. */
  yaw?: number;
  /** Light strips and track lights: length, m. */
  length?: number;
  /** Track lights: how many spot heads along it (when `track` isn't set). */
  heads?: number;
  /** Track lights: what hangs on the rail, each where it is along it; `heads` spots, evenly, when unset. */
  track?: TrackHead[];
  /** Sunset lamps: the three colours of the circle it throws, centre to edge (#rrggbb). */
  gradient?: [string, string, string];
  /** Sunset lamps on a stand: how far the head tips from straight up towards the way it faces, degrees. */
  tilt?: number;
  /** Sunset lamps: fixed to a wall, shining straight out of it, instead of standing on a floor or table. */
  sideways?: boolean;
  /** LIFX Luna: what its face shows: one colour, a gradient of `gradient`, drifting clouds of them, or fire. */
  lunaMode?: LunaMode;
  /** LIFX Luna: hung across (long side level) instead of upright. */
  across?: boolean;
  /** Galaxy projector: stars twinkling over its nebula (unset: on). */
  stars?: boolean;
  /** Galaxy projector: how fast its nebula drifts, 0–1 (unset: half). */
  flow?: number;
  /** Candles and salt lamps: put out / switched off (unset: lit). */
  off?: boolean;
  /** Locked in place: it can't be dragged, nudged, turned or moved until it's unlocked. */
  locked?: boolean;
  /** On the wishlist: not bought yet. Drawn see-through with sparkles round it and a tag over it. */
  wish?: boolean;
  /** Colour-changing lights: fading slowly round every colour, rather than one. */
  fade?: boolean;
  /** Candles: a pillar, a taper in a holder, or a tea light. */
  candle?: CandleStyle;
  /** String lights: where the cable is fixed, from `position` (the first anchor, [0, 0, 0]), m. */
  points?: [number, number, number][];
  /** String lights: how much each span droops at its middle, as a share of its length. */
  sag?: number;
  /** String lights: how far apart the bulbs are, m. */
  spacing?: number;
  /** String lights: big clear globe bulbs, or small frosted ones. */
  bulb?: 'globe' | 'frosted';
  /** String lights: the cable's colour. */
  cable?: string;
}

export type CandleStyle = 'pillar' | 'taper' | 'tea';

export type LunaMode = 'colour' | 'gradient' | 'cloud' | 'fire';

export type LampFixture = 'bulb' | 'table' | 'floor' | 'pendant' | 'paper' | 'strip' | 'puck' | 'sconce' | 'pot' | 'track' | 'desk' | 'sunset' | 'luna' | 'concrete' | 'galaxy' | 'candle' | 'salt' | 'string' | 'mushroom' | 'updown' | 'blob' | 'stake' | 'flood' | 'lantern' | 'dome';

export interface LightingLook {
  id: Id;
  roomId?: Id;
  name: string;
  timeOfDay: number;
  sunAzimuth: number;
  lamps: Lamp[];
}

export interface MaterialLine { name: string; qty: number; unit: string; cost?: number }

export interface Project {
  id: Id;
  name: string;
  notes?: string;
  tags: string[];
  status: 'idea' | 'planned' | 'in-progress' | 'done';
  roomId?: Id;
  placement?: { position: [number, number, number]; rotationY: number };
  size: Size3;
  geometry?: { kind: 'box' } | { kind: 'stl' | 'glb'; blobId: Id };
  tools: string[];
  materials: MaterialLine[];
  printParts?: { name: string; size: Size3 }[];
}

/** A clean floor plan made from the scans that were visible at the time. */
export interface Plan extends Floorplan {
  id: Id;
  createdAt: number;
  scanIds: Id[];
  /** Set once the plan has been changed by hand, so remaking it from the scans asks first. */
  editedAt?: number;
  /** Furniture placed in the house. */
  furniture?: Furniture[];
  /** The lamps in the house (saved with it, undone with it). Plans from before lamps were kept here have none. */
  lamps?: Lamp[];
}

/** A whole house saved to start from again: plan, furniture and lighting. */
export interface HousePreset {
  id: Id;
  name: string;
  createdAt: number;
  plan: Floorplan & { furniture?: Furniture[] };
  lamps: Lamp[];
  looks: LightingLook[];
  timeOfDay: number;
  sunAzimuth: number;
  site?: Site;
}

/**
 * A sticky note left somewhere in the house (a home project, something to fix or buy). Kept only in this
 * browser: never part of a preset, an export or the published house.
 */
export interface HomeNote {
  id: Id;
  text: string;
  /** where it's stuck, in the scene (metres), and which way the surface there faced */
  at: [number, number, number];
  normal?: [number, number, number];
  level: number;
  /** the note's paper colour */
  color: string;
  /** stuck to a thing (from its card): a piece or a light it moves with, or a door or stairs */
  on?: { kind: 'piece' | 'lamp' | 'item' | 'stair'; id: string };
  done?: boolean;
  createdAt: number;
  updatedAt: number;
}

/** A furniture piece saved to the catalogue by the user. */
export type CatalogEntry = FurnitureType;

export interface Tool { id: Id; name: string; owned: boolean; category?: string }
export interface Printer { name: string; buildVolume: Size3 }

export const newId = (): Id =>
  crypto.randomUUID?.() ?? Date.now().toString(36) + Math.random().toString(36).slice(2);
