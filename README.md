# Room Planner

A 3D planning tool for my home. I capture each room with iPad Pro LiDAR, then plan DIY projects, lighting and staging inside an accurate model of the space. It also checks each idea against the space available, the tools I own and my 3D printer.

> Status: a prototype works (single HTML file, three.js). This repo turns it into a real app: a static site (PWA) that can be hosted for free.

## Run it

```bash
npm install
npm run dev        # local dev server
npm test           # unit tests (Vitest)
npm run build      # static site in dist/
npm run preview    # serve dist/ locally
```

The build is plain static files with a relative base path, so `dist/` works on any static host (GitHub Pages, Cloudflare Pages, Netlify) and from any sub-folder. The original prototype ships alongside it at `prototype/`.

### Hosting on GitHub Pages (free)

`.github/workflows/deploy.yml` builds, tests and publishes `dist/` on every push to `main`. One-time setup: in the repo's **Settings → Pages**, set **Source** to **GitHub Actions**. The site then lives at `https://<owner>.github.io/<repo>/`.

---

## Goals

1. **Capture the whole home in 3D**, room by room, from LiDAR scans.
2. **Plan lighting and staging.** Place lamps, set brightness and warmth, simulate daylight by time of day, and save "looks" to compare.
3. **Plan DIY projects within real limits.** Each idea has a size, a place in the room, required tools and materials. The app flags what won't fit, what tools I'm missing, and what's too big to 3D print in one piece.
4. **Hold 500+ ideas** without the app becoming a mess: searchable, taggable and linked to rooms.

### Non-goals (for now)
- Building my own scanner or photogrammetry pipeline. Use existing scanning apps.
- Physically accurate light simulation (lux and photometric data). Lighting is for mood and staging.
- Multi-user collaboration or cloud sync. The app is local-first.

---

## Capture workflow

| Step | Detail |
|---|---|
| App | **3d Scanner App** (Laan Labs): free, no account, processes on the device, exports GLB. Skipped Scaniverse (don't trust Niantic) and Polycam (free tier exports GLTF only, cloud-leaning). Voxelio is a newer no-account option to watch. |
| Mode | **LiDAR** for textured room meshes. **LiDAR Advanced** if detail or range needs tuning (keep detail moderate; very fine settings on big spaces can crash). **RoomPlan** later, for clean walls, doors and windows. Skip Point Cloud, Photos and TrueDepth for rooms. |
| Scan | Room lights on. Move slowly, sweep up and down, cover corners, floor and the area near the ceiling. |
| Split big spaces | Full-room scans get huge, so scan in **several overlapping parts** (about 1 m of overlap that includes something distinct, like a doorway or furniture) and stitch them in the app. |
| Export | **GLB**, uncompressed, in metres. |
| Accuracy | LiDAR is within a few cm. Tape-measure anything that needs a tight fit and store the measurement as an override. |
| Lighting caveat | Scan textures keep the lighting at capture time. Virtual lamps add to it; they don't relight it. |

---

## Prototype: what already works

The single-file prototype (`prototype/room-planner.html`) has:

- **Scans:** load several GLBs at once. Each is centred with its floor at y=0 and placed beside the others. Show or hide, rename, delete (two-tap confirm) and an "Upright" fix (90° steps around X) for scans that load on their side. All saved in IndexedDB. The sample room shows when there are no scans.
- **Stitching scans together:**
  - **3-point match.** Tap 3 spots on the scan you're moving (only that scan is shown), then the same 3 spots in the same order on the other scans (only those are shown). Markers are colour-coded red, green and blue.
  - **Solver:** LiDAR scans are already level, so the solver finds only a **turn around the vertical axis plus a move** (2D Procrustes/Kabsch on x and z using the point centroids; height from the centroid difference). That's more robust to slightly-off taps than a full 3D fit.
  - **Fit report:** after aligning it shows the average mismatch in cm (tight under 3 cm, loose over 8 cm) with Keep, Undo and Try again.
  - **Fine-tune pad:** moves relative to the camera (↑ always means "away from me"), Up and Down, rotate left and right; steps of 1 cm / 0.5°, 5 cm / 2° or 20 cm / 10°.
  - The alignment (x, y, z, yaw) is saved per scan, so the original files are never changed.
  - Tested with synthetic overlapping scans (35° turn plus offset): aligned to about 1 cm.
- **Cutaway slider:** a clipping plane hides the ceiling and upper walls.
- **Lighting:**
  - Sun from time of day (0 to 24 h) and compass direction, with soft shadows and sky colour.
  - Point-light lamps: add, remove, select, brightness, colour temperature (2200 to 6500 K).
  - Tap a surface to move the selected lamp (offset along the surface normal).
  - Save and recall lighting "looks".
- **Projects:**
  - Name, W × D × H (cm), tools needed.
  - "Place in room": tap to drop a translucent box with outlines at the right size.
  - Missing tools checked against my tool list.
  - Printer fit check against build volume (W, D, H).
- **Storage:** localStorage for settings, projects and scan alignment; IndexedDB for scan files (keys `scan:<id>`; the first version's single `scan` key is migrated automatically).

### Prototype limitations to fix
- Everything is in one file, with no types or tests.
- Scans aren't grouped into rooms or floors yet; it's one shared space.
- `window.createImageBitmap = undefined` was a workaround for the artifact sandbox; it isn't needed in a normal app.
- Meshopt-compressed GLBs load; Draco ones don't (the decoder needs a network fetch the sandbox blocks).
- Tapping on very large meshes may lag: raycasting is brute force. Use `three-mesh-bvh` in the real app.
- Stitching is manual only: no automatic refinement (ICP) and no export of the merged model as one GLB.
- Projects are boxes only. You can't rotate them, use custom shapes or import STL.
- Lamps are point lights only (no spot, strip or pendant). Only the first 3 cast shadows.
- Local storage only, with no export or backup.
- Not yet tested with a real 3d Scanner App scan.

---

## Stitching and floor plans (in the app)

**Auto-stitch** lines up all shown scans with no tapping. The selected scan stays put.
1. Each scan is reduced to a top-down map of its walls (with the side they face) and of the floor it saw as open.
2. Rooms are mostly square, so the main wall direction of each scan gives 4 candidate turns. When walls aren't square, all turns are tried.
3. Every offset is scored by how well walls overlap, minus a penalty where a wall would land on floor the other scan saw as open.
4. The best few placements are fine-searched on a 5 cm grid, then refined so the wall surfaces meet (point-to-wall ICP).
5. Each placement is graded:
   - ✓ **good:** tight fit, enough shared wall, no contradictions.
   - ? **check:** another spot fit almost as well, or the shared walls all run one way so the scan could slide along them.
   - ✕ **not moved:** nothing fit, or every fit put a wall across open floor.
6. With 3 or more scans, each round places whichever scan fits best against everything placed so far. A scan that only overlaps a later one still finds its place.
7. **Storeys:** scans can stand on different floors (a loft scan and a downstairs scan). Every plausible height is tried: one scan's floor on one of the other's floors, or the two ceilings meeting (from downstairs you never see the top of the loft floor, but both scans see the roof). Only the slice of the other scan at that height is matched. When walls fit equally well at several heights, the height backed by the most shared floor or ceiling wins.

If a scan isn't placed, add a scan that overlaps it and the others. **Undo** restores the poses from before the last stitch.

**Floor plan** builds clean walls from the shown (stitched) scans, one plan per floor:
1. It finds the floor levels (big level surfaces at least 1.6 m apart: ground floor, loft…) and the main wall direction.
2. Per level, it starts from floor you could walk on: floor the scans saw, not crossing anything standing on it. The biggest such area is the room. **Mirror reflections and things seen through windows are never reached**, because a wall stands between them and this floor. Areas whose edges are mostly open (the street below a window) are dropped.
3. It grows from that floor up to a metre over whatever the scans saw (furniture, the wall surface), stopping at walls taller than furniture (over 2.1 m), and fills gaps under furniture. Gaps walled above furniture height are kept, so interior walls and columns stay.
4. It traces each room, removes notches and spikes from patchy data, squares walls that are within 12° of square, and fits each wall onto the measured wall surface.
5. It measures each wall's height, so a loft railing shows as a low wall and the walls of a double-height space reach the roof.

The result shows in 3D as plain walls and floor slabs for every level (switch between **Scans**, **Clean** and **Both**), and as a 2D plan per floor with wall lengths and room areas, downloadable as SVG. **Hide scan outside the plan** trims the raw scans to the plan (with 30 cm to spare), so reflections and the view out of the window disappear. Furniture can be placed later.

**Plan editor** (View → Plan) fixes what the scans got wrong or missed, full screen, with what the scans saw shaded underneath (light = wall, dark grey = floor, mid grey = furniture) so the gaps show:
- drag a corner (it lines up with its neighbours), or drag a wall sideways (its ends slide along the walls next to it);
- double-tap a wall to add a corner there; select a corner to delete it;
- select a wall to type its exact length (the next wall moves with its end) or height, or turn it into an opening;
- **Add room** for parts the scans missed, **Add column**, delete a room (a phantom area), **+ Floor** for a level the scans didn't reach;
- **Add tag**: tap a wall to put a window, door, sliding glass door, barn door, mirror, railing or plain opening there, or tap a floor to put a straight flight of stairs. Drag a tag along its wall; type its width, height, sill and position; **Use as default size** makes new ones of that kind match;
- select a room to name it or mark it as a balcony (outdoor: no ceiling, railing walls);
- pinch or scroll to zoom, drag the background to pan, undo/redo (Ctrl+Z / Ctrl+Shift+Z).

**Doors, windows and the rest are found in the scans** where possible:
- a wall with scan points beyond it where the wall should be: a **window** (with a sill), a **door** (reaching the floor) or a **sliding glass door** (a door 1.4 m or wider);
- a "window" that looks onto a floor at your own level, in a room nobody can reach, is a **mirror** (its reflection);
- a wall 0.6–1.3 m high is a **railing**;
- an evenly spaced run of at least 4 steps (13–23 cm up, 20–40 cm deep, one direction) is a **stair**;
- open floor with no roof, reached through a door or sliding door, is a **balcony**.

Barn doors can't be told from ordinary doorways in a scan: tag them by hand. All of these can be fixed or added on the plan (View → Plan).

## Rebuilding the house without the scans

**Clean** shows a model built only from the plan: walls cut round every door and window, glass, frames, door leaves, the barn door's rail, mirrors, railings, stairs, floor slabs between storeys, and ceilings. **Start blank** (Settings) draws a house from scratch with no scans at all.

**Furniture**: pick a piece from the catalogue (stairs, sofas, beds, tables, chairs, storage, counters, a rug, plants…) and tap the floor to place it. Drag to move it. Select it to rename, resize, recolour, give it a finish (ebony, walnut, oak, maple, birch, glass, marble, steel or brass), turn, duplicate or delete; plants can change kind and pot colour. **Save to catalogue** keeps your own pieces. Stairs straight or with a corner landing are moved and turned the same way, and stay inside rooms; their rails take their own colour (set apart from the treads), and a short flight of under 3 steps below a landing has no rails. Every tread, the landing and pie-slice steps included, has softened edges. Room name tags are hidden while a floor or solid ceiling is between them and you, so from above you see only the storey on top.

**Presets** save the whole house (plan, tags, stairs, furniture, lamps, materials, time of day) on the device. Load one to start from it instead of from scratch, update it, or export it as a `.json` file to keep or move to another device, and import it again.

## Tools

The rail on the left picks a tab, and with it what a one-finger drag (or left-drag) does, so the view doesn't always move:
- **View**: under **Scans**, add scans (GLB/OBJ) and stitch them; **Plan** (the floor plan from above: drag rooms, furniture, corners and walls; add rooms, columns, floors, doors, windows, mirrors, railings and stairs), or **3D** (drag to orbit; Scans / Clean / Both, the cutaway height, solid or see-through walls, the grid, and the time of day and the sun for your home's location). Drag a piece of furniture to move it;
- **Walls**: tap a wall, door, window or opening in 3D to change it there: a wall's length, height, paint or surface (concrete, tile in five shapes, your own wallpaper, or wood; one wall or the whole room), or a new door, window, opening, mirror or railing where you tapped; a door or window's size, place, panes, swing, how far a door stands open, what it's made of (painted, wood, glass or metal) and its colour. Arrow keys slide a picked door or window along its wall. Under **Walls & paint**: pick a paint or a material (concrete, tile, wallpaper or wood), then tap to cover walls (materials also go on ceilings) or to paint walls one at a time or room by room, furniture, ceilings, trim, frames, doors, railings and stairs (switch **A tap in 3D** back to **Picks** to pick walls again);
- **Floors**: concrete, wood, deck tiles (basketweave), carpet, tile (square, long, hexagon or penny round) or vinyl, at any angle, room by room;
- **Furniture**: place, drag, turn (all the way round, with snapping), colour, finish and size pieces, hang wall-mounted ones (shelves, cabinets, mirrors, pictures with your own image, a TV), set one on top of another (tap a desk with a monitor picked), choose how many seats a sofa has, dress a bed (duvet and pillows each in their own colour, pattern or uploaded picture), add throw pillows (plush, with a piped seam), lay rugs (rectangle, round, runner, or cut to the shape in an uploaded picture; flat, low or high pile, with a picture woven through), a teak bath mat, a breaker box, glass panels and bath screens (clear or frosted, framed or frameless), put a wood or stone top on a standing desk over a frame in any colour, sinks (drawn without a tap, so you can add your own), knobs, pulls or no handles on anything with doors, what hangs on a wall rail, switch a humidifier's mist on, pick a screen's size from the common ones (TVs 32–85″, monitors including wide ones, laptops 13–16″), turn screens on (TVs, monitors including Apple's Studio Display, laptops light up and can play an uploaded GIF), add stairs, add one from a product link, or upload your own 3D model (.glb). Pieces only go inside rooms and can't pass through walls. A picked piece glows, with a card beside it (size, height off the floor, distance to the nearest wall; Edit opens every setting); arrow keys move it (Shift for 10× steps);
- **Lights** (in Furniture): lights are in the same list as furniture (bulb, table, desk, floor, hanging, paper lantern, light strip, LED puck, wall sconce, pot light, track light, candle, salt lamp): pick one and tap where it goes. Tap a light to pick it: it glows, arrow keys slide it, holding it a moment then dragging moves it, and its card has Move, every setting (kind, brightness, size, white or colour) and Delete. Lights are saved with the house and undone with the furniture;
- **Settings**: house or condo, make the floor plan from the scans or start blank, download SVGs, and saved houses (presets).

In every tab, dragging the house turns and tilts the view, dragging outside it pans, and two fingers or the right mouse button still move the view. A tap does the tab's job; a tap on empty space lets go of what's picked. With see-through walls, taps reach what's behind them. In View and Settings a tap picks a piece, stairs, or a door or window, and shows its card.

**Sharing your house**: in **Settings → Share this house**, **Publish this house** saves the house as it is now into the repository (`public/house.json`, with your GitHub token: it needs **Contents: Read and write**), and the site is built again with it. Anyone opening the app's address with `?house` at the end sees it read-only: the View tab only, nothing they do saved. The file is public; scans aren't in it, and where the house is on the map only if you tick the box. Your own 3D models placed in the house are published with it (`public/models/`) unless you untick **Include my own 3D models that are in the house**; then the shared house shows a plain box the size of each.

**Your model library (private)**: with your GitHub token saved in a browser, the .glb models you upload go into a private repository of yours, `<owner>/homebase-library` (the Furniture tab can make it, or make it on GitHub and give the token **Contents: Read and write** on it). It holds `library.json` (each model's name, size, picture and light) and `models/<id>.glb`. Every browser with your token shows them in the Furniture catalogue, can add and remove them, and downloads each model the first time it's needed (then keeps it in IndexedDB). A browser without the token reads nothing from it. The token stays in the browser (localStorage) and is sent only to api.github.com.

**Version**: the version (from `package.json`) and the build's commit are shown under the view pad; tapping them opens `CHANGELOG.md`, loaded only when opened. Bump `package.json` and head the release in the changelog with the same number.

Lengths show in metres, centimetres, inches or feet and inches (Settings → Units). In any number box, the up and down arrow keys step the value (Shift for 10×), and dragging the box's label sideways scrubs it. You can type any unit: `90cm`, `35in`, `6'2"`.

Edits are saved on the device. **Remake from shown scans** asks first, because it replaces them.

**Editing keys** (Cmd on a Mac, Ctrl elsewhere): Cmd+Z undoes and Shift+Cmd+Z (or Ctrl+Y) redoes, in 3D and on the plan, back through the last 30 changes. Cmd+C copies the picked piece and Cmd+V pastes a copy beside it, in the same room. Hold Option (Alt) while dragging a piece to drag a copy away instead. The furniture catalogue has a search box and every list is A–Z.

### Furniture from a product link

In Furniture, paste a product page's link and press **Get size**. Claude reads the page (searching for the product's specifications if the page doesn't show them) and gives its overall size, shape and colour. You can check and correct them before **Add & place**. This needs your own Claude API key: create one in the Claude Console (console.anthropic.com → API keys). Each look-up costs a few cents. The key is kept in this browser only and is sent only to api.anthropic.com. If Claude declines a request, it's retried automatically on another model. No key? Copy the dimensions from the page (for example `84" W x 38" D x 33" H` or `Width: 213 cm`) and paste them in instead.

### Doors, windows and walls

On the plan or in the Walls tab, a door can be hinged on the other side, swing in or out, stand open at any angle from shut to 110°, and be painted, wood, glass or metal. A barn door can slide either way or hang on either face of the wall, and a sliding door can swap its moving panel. Windows can have one, two or three panes, a grid, or a transom. Railings can be glass, frosted glass or bars, and glass ones can be split into any number of panes. A window put on a door goes above it as its transom: as wide as the door, in the door's frame, and it follows the door when the door moves. Walls have skirting, casings and sills. They overlap at the corners and the floors and ceilings run in under them, so no light leaks through the seams.

### Mezzanines

An upper-floor room can be a mezzanine: open to the space below, behind railings. Its edges over nothing become railings, and edges over a wall stay walls.

See [CHANGELOG.md](CHANGELOG.md) for everything that has changed.

Tested on synthetic scans with 2 cm noise, 35% of points missing and stray points: stitching is accurate to under 1 cm and 0.1°, and plan corners land within 1 cm. Also tested: a mirror (a phantom room behind it), a window over a courtyard and a neighbouring roof, and a two-storey loft scanned from downstairs and from the loft. Not yet tried on a real 3d Scanner App scan.

Known limits:
- Doors and windows are only found where the scan saw through them (open doors, glass). A closed door looks like wall: tag it by hand.
- Interior walls thinner than about 7 cm may merge.
- Two scans whose overlap is only a bare corner are flagged **check**, because the geometry can't tell where they go.
- A loft scan placed against a downstairs scan is often flagged **check**: a plain box of walls above the loft fits about as well turned round. Look at it, and Undo if it's wrong.
- Only straight flights are detected; tag L-shaped or spiral stairs as one or more straight flights.

---

## Proposed stack

| Layer | Choice | Why |
|---|---|---|
| Build | **Vite + TypeScript** | Fast, simple, good for learning |
| 3D | **three.js** via **React Three Fiber** + **drei** | Declarative scene; drei offers controls, transform gizmos and helpers |
| UI | React; Tailwind or CSS modules | Side panels, forms, lists |
| State | **Zustand** | Small, works well with R3F |
| Storage | **IndexedDB via Dexie** | Large binary scans and structured data, local-first |
| Packaging | **PWA** (installable on iPad, works offline) | Scan on iPad, plan on iPad, no app store |
| Tests | Vitest (logic), Playwright (smoke render) | |

Later, optionally: a sync backend on the home server (self-hosted, e.g. PocketBase) so the iPad and desktop share data.

---

## Data model (draft)

```ts
type Id = string;

interface Home    { id: Id; name: string; rooms: Id[] }
interface Room    {
  id: Id; name: string; floor?: string;
  scans: Id[];                    // one room can be stitched from several scans
  measurements: Measurement[];    // tape-measured overrides
}
interface Scan    {
  id: Id; name: string; roomId?: Id;
  blobId: Id;                     // original GLB in IndexedDB, never modified
  visible: boolean;
  tilt: 0 | 1 | 2 | 3;            // 90° steps around X, for scans that load sideways
  align: { x: number; y: number; z: number; yaw: number };  // metres, radians
  anchor?: boolean;               // the scan others are aligned to
  fitErrorCm?: number;            // average mismatch from the last alignment
}
interface Measurement { label: string; valueCm: number; from: Vec3; to: Vec3 }

interface Lamp {
  id: Id; roomId: Id; name: string;
  kind: 'point' | 'spot' | 'strip' | 'area';
  position: Vec3; target?: Vec3;
  lumens?: number; intensity: number; kelvin: number;
  castShadow: boolean;
}
interface LightingLook {
  id: Id; roomId: Id; name: string;
  timeOfDay: number; sunAzimuth: number;
  lamps: Pick<Lamp, 'id' | 'intensity' | 'kelvin'>[];  // on/off and settings per look
}

interface Project {
  id: Id; name: string; notes?: string; tags: string[];
  status: 'idea' | 'planned' | 'in-progress' | 'done';
  roomId?: Id; placement?: { position: Vec3; rotationY: number };
  size: { w: number; d: number; h: number };      // cm
  geometry?: { kind: 'box' } | { kind: 'stl' | 'glb'; blobId: Id };
  tools: Id[]; materials: MaterialLine[];
  printParts?: { name: string; size: Size3 }[];   // checked against the printer
}
interface Tool    { id: Id; name: string; owned: boolean; category?: string }
interface Printer { name: string; buildVolume: { w: number; d: number; h: number } } // cm
interface MaterialLine { name: string; qty: number; unit: string; cost?: number }
```

---

## Roadmap

### v0.1: port the prototype
- [x] Vite + TS + R3F scaffold, PWA manifest, GitHub Pages deploy
- [x] GLB loader with Draco and meshopt support; centre, floor and orientation fix (rotate 90° buttons)
- [x] Multi-scan stitching: automatic (no tapping), with fit report and Undo. The manual 3-point match is not ported (solver is in `src/lib/align.ts`).
- [x] Faster tapping on big meshes with `three-mesh-bvh`
- [x] Orbit controls, cutaway plane
- [x] Sun and lamps, saved looks
- [ ] Box projects with placement; tools and printer checks
- [ ] Dexie storage, plus JSON export and import for backup (scans in Dexie; lighting in localStorage for now; export to do)
- [ ] Test with real 3d Scanner App scans (3 overlapping parts of the first room)

### v0.2: whole home
- [x] Clean floor plan from the scans: straight walls, interior walls kept, 3D clean model, SVG export
- [x] Floor plan per storey (lofts), per-wall heights, mirror and window clean-up, stitching across storeys
- [x] Plan editor: drag corners and walls, typed lengths and heights, add rooms, columns and floors, undo; scans trimmed to the plan
- [ ] Stairs in the plan
- [ ] Doors and windows in the floor plan
- [ ] Multiple rooms; room switcher; group scans into rooms
- [x] Automatic refinement (ICP on wall surfaces, yaw-only to stay level)
- [ ] Export stitched rooms as one GLB (GLTFExporter), with optional mesh simplification to shrink files
- [ ] Load scans on demand (only the current room) to keep big homes fast on the iPad
- [ ] Measure tool (tap two points to get the distance); save measurements
- [ ] Rotate and drag placed projects with a transform gizmo; collision and clearance warnings
- [ ] First-person "walk" camera at eye height

### v0.3: better lighting
- [ ] Spot, strip (LED) and pendant lamp types
- [ ] Lumens-based presets (e.g. "60 W equivalent, 800 lm")
- [ ] Before and after comparison of looks; screenshot export for staging

### v0.4: project library
- [ ] Idea inbox for fast capture (name plus photo plus tags), then refine later
- [ ] Search, filter by room, status, tag and "can do now" (all tools owned and fits)
- [ ] Materials list and cost roll-up; shopping list across projects
- [ ] Tool wishlist ranked by how many projects each tool unlocks

### v0.5: 3D printing
- [ ] Import STL and preview it in the room at true scale
- [ ] Per-part fit check, with a "split needed" warning
- [ ] Link to the slicer file and notes

### Later
- [ ] Sync with the home server
- [ ] AR preview on iPad (USDZ / WebXR)
- [ ] Apple RoomPlan import for clean walls, doors and windows as separate objects

---

## Suggested repo layout

```
room-planner/
├─ prototype/room-planner.html   # original single-file prototype
├─ src/
│  ├─ app/            # layout, routing, panels
│  ├─ scene/          # R3F canvas, RoomModel, Lamps, Sun, Cutaway, Placement
│  ├─ features/
│  │  ├─ rooms/
│  │  ├─ lighting/
│  │  ├─ projects/
│  │  └─ tools/
│  ├─ lib/            # kelvinToRGB, fit checks, units
│  ├─ db/             # Dexie schema, export and import
│  └─ store/          # Zustand stores
├─ public/            # manifest, icons
└─ tests/
```

---

## Useful snippets from the prototype

**Colour temperature to RGB** (Tanner Helland approximation, valid for about 1000 to 40000 K):

```ts
export function kelvinToRGB(k: number): [number, number, number] {
  const t = k / 100, c = (v: number) => Math.min(255, Math.max(0, v)) / 255;
  const r = 1;                                       // for t <= 66
  const g = c(99.47 * Math.log(t) - 161.12);
  const b = t >= 66 ? 1 : t <= 19 ? 0 : c(138.52 * Math.log(t - 10) - 305.04);
  return [r, g, b];                                  // sRGB, 0 to 1
}
```

**Printer fit check** (allows a 90° turn on the bed):

```ts
const fits = (p: Size3, bed: Size3) =>
  p.h <= bed.h &&
  Math.min(p.w, p.d) <= Math.min(bed.w, bed.d) &&
  Math.max(p.w, p.d) <= Math.max(bed.w, bed.d);
```

**Stitching: level 3-point alignment** (yaw plus translation from matched point pairs):

```ts
// a = points tapped on the moving scan, b = same spots on the reference (world space)
function alignYaw(a: Vector3[], b: Vector3[]) {
  const mean = (p: Vector3[]) => p.reduce((m, v) => m.add(v), new Vector3()).divideScalar(p.length);
  const ca = mean(a), cb = mean(b);
  let num = 0, den = 0;
  a.forEach((p, i) => {
    const ax = p.x - ca.x, az = p.z - ca.z, bx = b[i].x - cb.x, bz = b[i].z - cb.z;
    num += ax * bz - az * bx;
    den += ax * bx + az * bz;
  });
  const turn = -Math.atan2(num, den);            // three.js rotation.y convention
  const R = new Matrix4().makeRotationY(turn);
  // new scan position = R·(oldPosition − ca) + cb ; new yaw = oldYaw + turn
  return { turn, apply: (pos: Vector3) => pos.clone().sub(ca).applyMatrix4(R).add(cb) };
}
```

**Sun position from time of day:**

```ts
const elevation = Math.max(0, Math.sin(((hour - 6) / 12) * Math.PI)); // 0 at night
sun.position.set(Math.cos(azimuth) * 6, 1 + elevation * 7, Math.sin(azimuth) * 6);
sun.intensity = elevation * 2.5;
```

---

## Open questions
- Which printer? Its build volume becomes the default.
- How many overlapping scans per room before the iPad slows down? (Decides when on-demand loading and simplification are needed.)
- Should the main device be the iPad only, or iPad plus desktop? This decides when sync matters.

## Dev mode

Open the app with `?dev` at the end of the address (for example https://ota-q.github.io/homebase/?dev). Without it the app opens as usual; **Settings → Developer → Turn off dev mode** removes it. Press **Tag**, tap any spot in the app and write what should change there. Notes stay in this browser as numbered pins and in the **Notes** list. To send notes without copying anything, save a GitHub token once in the Notes list: a fine-grained personal access token for this repository only, with **Issues: Read and write** (github.com → Settings → Developer settings → Fine-grained tokens). It stays in this browser and is sent only to api.github.com. Each note is then filed as its own `dev-note` issue as soon as you save it (issues here are public), and is marked done when its issue is closed. Without a token, **Send open notes as an issue** opens a filled-in issue for you to submit, and **Copy open notes** copies them to paste into a chat. Claude reads open `dev-note` issues before the next round of changes (see `CLAUDE.md`).
