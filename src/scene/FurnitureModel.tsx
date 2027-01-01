import { memo, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Edges, RoundedBox } from '@react-three/drei';
import { extent, fabricColor, furnitureParts, layBox, lieRotation, rollBox, tiltPivot, uprightExtent, type FabricPart, type Furniture, type Part, weaveOf } from '../lib/furniture';
import { clothMaps, motifTexture, WEAVE_LOOK } from './fabricTextures';
import { ThrowModel, throwBox, useThrowDrape } from './ThrowModel';
import { FINISHES } from '../lib/finishes';
import { finishTexture, roomEnv, useArt } from './finishTextures';
import { useScreen } from './screenMedia';
import { useLedSign } from './ledSign';
import { usePixelFrame } from './pixelFrame';
import { WishMark, WISH_OPACITY, WISH_TINT } from './WishMark';
import { wallTexture } from './wallTextures';
import { drapeGeometry, latheGeometry, outlineGeometry, plateGeometry, torusGeometry } from './partGeometry';
import { Mist } from './Mist';
import { useThree } from '@react-three/fiber';
import { RugModel } from './RugModel';
import { MirrorGlass } from './MirrorGlass';
import { usePillow } from './pillowModel';
import { ProjectedPicture } from './ProjectedPicture';
import { GHOST_OPACITY, useGhost } from './ghost';
import { IkeaPiece } from './IkeaPiece';
import { PieceLightRig } from './PieceLightRig';
import { mergeParts, metreUVs, partGeometry, roundSteps, SHADOW_MIN } from './batchParts';

export function tint(color: string, tone: number) {
  const c = new THREE.Color(color);
  if (tone < 1) c.multiplyScalar(tone);
  else c.lerp(new THREE.Color('#ffffff'), Math.min(1, tone - 1));
  return c;
}

/** Which parts take the finish: the hard ones, or all of them when a piece is soft all over (a rug, a pouf). */
export function finishedParts(parts: Part[]): boolean[] {
  const own = (p: Part) => !!p.glass || p.pot || p.mirror || p.art || !!p.lit || p.dark || p.screen || p.metal || !!p.color || p.base || !!p.fabric || p.surface;
  const hard = parts.some((p) => !p.soft && !own(p));
  return parts.map((p) => !own(p) && (hard ? !p.soft : true));
}

export { plateGeometry } from './partGeometry';

const spans = new Map<string, THREE.Texture>();
/** A pattern (repeating per metre) stretched to cover `span` metres over UVs that run 0..1. */
function spanned(t: THREE.Texture, span: [number, number]): THREE.Texture {
  if (span[0] === 1 && span[1] === 1) return t;
  const key = t.uuid + '|' + span.map((v) => v.toFixed(3)).join(',');
  let c = spans.get(key);
  if (!c) { c = t.clone(); c.repeat.set(t.repeat.x * span[0], t.repeat.y * span[1]); c.needsUpdate = true; spans.set(key, c); }
  return c;
}

/** How much light and sheen a screen gives off, against how it started (it glared). */
const SCREEN_GLOW = 0.05;

/** Where a piece stands: none of it changes the piece's own shape. */
const PLACE: (keyof Furniture)[] = ['at', 'angle', 'lift', 'level'];

/** The piece as last seen, while only where it stands has changed since. */
function useSameShape(f: Furniture): Furniture {
  const last = useRef(f);
  const a = last.current as unknown as Record<string, unknown>, b = f as unknown as Record<string, unknown>;
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const k of keys) if (!PLACE.includes(k as keyof Furniture) && a[k] !== b[k]) { last.current = f; break; }
  return last.current;
}

/**
 * A cloth part's detail: the weave chosen for it (a textile's own, else the piece's), else its usual look: a fine
 * cotton weave on upholstery, folds and seams on a garment, loops on a towel. `span` stretches it over a part
 * whose UVs run 0..1 rather than in metres (a pillow).
 */
function clothFor(f: Pick<Furniture, 'fabrics' | 'textile'>, p: Part, span: [number, number] = [1, 1]) {
  if (!p.cloth && !p.fabric) return null;
  const weave = weaveOf(f, p);
  if (!weave && (p.cloth === 'garment' || p.cloth === 'towel')) {
    return { ...clothMaps(p.cloth, p.cloth === 'towel' && p.kind === 'cyl' ? [3, 1] : [1, 1]), bumpScale: 2, roughness: 0.85, opacity: 1, sheen: false };
  }
  const L = WEAVE_LOOK[weave ?? 'cotton'];
  return { ...clothMaps(L.cloth, [L.per * span[0], L.per * span[1]]), bumpScale: L.bump, roughness: weave || p.fabric ? L.roughness : 0.85, opacity: L.opacity, sheen: !!L.sheen };
}

/** One piece of furniture on its floor. */
/** `ghost`: it stands against a see-through wall, so it's faded too (unless it's the picked piece). */
export const FurniturePiece = memo(function FurniturePiece({ f, y, selected, ghost = false }: { f: Furniture; y: number; selected?: boolean; ghost?: boolean }) {
  const root = useRef<THREE.Group>(null);
  // against a see-through wall it fades with the wall; on the wishlist it's half there
  useGhost(root, (ghost && !selected) || !!f.wish, ghost && !selected ? GHOST_OPACITY : WISH_OPACITY, f.wish ? WISH_TINT : undefined);
  // where it stands doesn't change its shape: moving or turning it (a drag, every frame) keeps the parts it had
  const shape = useSameShape(f);
  // a throw blanket is drawn draped over the piece it lies on (see ThrowModel), not from parts
  const thrown = useThrowDrape(shape);
  const parts = useMemo(() => (shape.shape === 'throw' ? [] : furnitureParts(shape)), [shape]);
  const takes = useMemo(() => finishedParts(parts), [parts]);
  // the selection box hugs what's really there (a plant's leaves, not its nominal size)
  const box = useMemo(() => (thrown ? throwBox(thrown) : shape.shape === 'rug' ? { min: [-shape.size[0] / 2, 0, -shape.size[2] / 2], max: [shape.size[0] / 2, shape.size[1], shape.size[2] / 2] } : extent(shape)), [shape, thrown]);
  const lay = useMemo(() => {
    const lie = shape.shape === 'rug' ? undefined : shape.lie, laid = layBox(lie, uprightExtent(shape));
    // rolled about its front-to-back axis, after it's laid, and set back on the floor
    const roll = shape.shape === 'rug' ? rollBox(0, laid) : rollBox(shape.roll, laid);
    return { lie, offset: laid.offset, roll: roll.angle, rollOffset: roll.offset };
  }, [shape]);
  const tilt = useMemo(() => tiltPivot(shape, box as Parameters<typeof tiltPivot>[1]), [shape, box]);
  const look = f.finish ? FINISHES[f.finish] : undefined;
  const map = f.finish ? finishTexture(f.finish) : null;
  // a countertop of its own (kitchen counters, sinks, vanities): its own colour and finish over the rest
  const topLook = f.top?.finish ? FINISHES[f.top.finish] : undefined;
  const topMap = f.top?.finish ? finishTexture(f.top.finish) : null;
  const gl = useThree((t) => t.gl);
  const art = useArt(parts.some((p) => p.art) ? f.art ?? '' : undefined);
  // shiny parts need a room to reflect: a metal's colour is nearly all reflection, so without one it renders black
  const shiny = look?.kind === 'metal' || look?.kind === 'glass' || topLook?.kind === 'metal';
  const env = useMemo(() => (shiny || parts.some((p) => p.mirror || p.dark || p.screen || p.metal || p.glass) ? roomEnv(gl) : null), [parts, gl, shiny]);
  const screens = parts.filter((p) => p.screen), on = !!f.screenOn && screens.length > 0;
  const mist = f.screenOn ? parts.filter((p) => p.fog) : [];
  // a drinks fridge's LED strip: lit while the piece is on
  const leds = parts.filter((p) => p.led), ledOn = !!f.screenOn && leds.length > 0;
  const led = useLedSign(f.ledText ?? 'HELLO', f.ledColor, !!f.ledScroll, on && f.shape === 'ledsign');
  const pix = usePixelFrame(f.media, on && f.shape === 'pixelframe');
  const media = useScreen(f.media, on && f.shape !== 'ledsign' && f.shape !== 'pixelframe'), shown = f.shape === 'ledsign' ? led : f.shape === 'pixelframe' ? pix : media;
  // a board's face: its material (cork, pegboard, brick…) laid on at its real size
  // covered in a material (a board's face, or a whole piece in plywood, shiplap, wallpaper…)
  const cover = useMemo(() => (f.surface ? wallTexture(f.surface) : null), [f.surface]);
  // pillows take the sculpted pillow once it has loaded (and drop their lathe's piped seam, which it has its own of)
  const pillow = usePillow(parts.some((p) => p.model === 'pillow'));
  const projecting = f.shape === 'projector' && !!f.screenOn;
  // pictures printed on textiles (a duvet's top, a pillow's face)
  const prints: Record<FabricPart, THREE.Texture | null> = {
    duvet: useArt(f.fabrics?.duvet?.image || undefined), pillows: useArt(f.fabrics?.pillows?.image || undefined), cushion: useArt(f.fabrics?.cushion?.image || undefined), headboard: useArt(f.fabrics?.headboard?.image || undefined), throw: null, sheet: null,
  };
  // the plain parts, drawn together: one mesh for each look, each part in its own colour (see batchParts)
  const batch = useMemo(() => {
    const groups = new Map<string, { params: THREE.MeshStandardMaterialParameters; glow: boolean; cast: boolean; list: { g: THREE.BufferGeometry; color: THREE.Color }[] }>();
    const done = new Set<number>();
    if (f.shape !== 'rug') parts.forEach((p, i) => {
      if (p.seam && pillow) { done.add(i); return; }
      const ownTop = !!p.worktop && !!f.top;
      const fin = ownTop ? topLook : look && takes[i] ? look : undefined, fmap = ownTop ? topMap : map, paint = ownTop ? f.top!.color ?? f.color : f.color;
      // their own looks: textiles, screens, pictures, mirrors and glass stay as they are
      if (p.fabric || p.screen || p.art || p.mirror || p.glass || fin?.kind === 'glass') return;
      if (p.surface && cover) {
        // the material's texture runs in metres over every face (see metreUVs), in its own colours
        const k = `cover|${cover.map.uuid}`;
        let grp = groups.get(k);
        if (!grp) groups.set(k, grp = { params: { map: cover.map, roughness: cover.roughness }, glow: true, cast: true, list: [] });
        grp.list.push({ g: metreUVs(partGeometry(p, pillow)), color: new THREE.Color(1, 1, 1) });
        done.add(i);
        return;
      }
      const flat = p.kind === 'plate' || p.kind === 'lathe' || p.kind === 'torus';
      let color = p.pot && f.pot ? tint(f.pot, p.tone) : p.color ? tint(p.color, p.tone) : fin ? tint(fin.kind === 'metal' && !fin.grain ? fin.base : '#ffffff', Math.max(0.75, p.tone)) : tint(paint, p.tone);
      let key: string, params: THREE.MeshStandardMaterialParameters, glow = true;
      if (p.metal) { key = 'metal'; color = new THREE.Color('#d4d8dd'); params = { metalness: 1, roughness: 0.18, envMap: env, envMapIntensity: 1 }; }
      else if (p.lit) { key = 'lit' + p.lit; color = new THREE.Color(p.lit); glow = false; params = { emissive: new THREE.Color(p.lit), emissiveIntensity: 1.6, toneMapped: false }; }
      else if (p.led) {
        key = 'led' + ledOn; glow = !ledOn;
        if (ledOn) { color = new THREE.Color('#ffffff'); params = { emissive: new THREE.Color('#eaf4ff'), emissiveIntensity: 2.4, toneMapped: false }; }
        else { color = new THREE.Color('#cfd3d6'); params = { roughness: 0.4 }; }
      }
      else if (p.shine) {
        // frosted plastic, lit from inside: tinted by the light and glowing with it, or plain white when it's off
        key = 'shine' + (f.glow ?? ''); glow = !f.glow;
        if (f.glow) { color = new THREE.Color('#ffffff').lerp(new THREE.Color(f.glow), 0.55); params = { emissive: new THREE.Color(f.glow), emissiveIntensity: 0.85, roughness: 0.55 }; }
        else params = { roughness: 0.55 };
      }
      else if (p.heat) {
        key = 'heat' + !!f.screenOn; glow = !f.screenOn;
        if (f.screenOn) { color = new THREE.Color('#ff3b12'); params = { emissive: new THREE.Color('#ff2a0a'), emissiveIntensity: 1.8, roughness: 0.2, toneMapped: false }; }
        else { color = new THREE.Color('#1b1d21'); params = { roughness: 0.12, metalness: 0.2, envMap: env, envMapIntensity: 0.6 }; }
      }
      else if (p.shade && f.screenOn) { key = 'shade'; color = tint(f.color, p.tone); glow = false; params = { roughness: 0.9, emissive: new THREE.Color('#ffd8a0'), emissiveIntensity: 0.85 }; }
      else if (p.lens && projecting) { key = 'lens'; color = new THREE.Color('#2a2620'); glow = false; params = { emissive: new THREE.Color('#fff1d6'), emissiveIntensity: 2.2, roughness: 0.2, toneMapped: false }; }
      else if (p.dark) { key = 'dark'; color = new THREE.Color('#1b1d21'); params = { roughness: 0.12, metalness: 0.2, envMap: env, envMapIntensity: 0.6 }; }
      else {
        const cl = p.cloth && !fin && !flat ? clothFor(f, p) : null;
        const tex = cl ? cl.map : fin && fmap ? fmap : null;
        const roughness = cl ? cl.roughness : fin?.kind === 'metal' ? (fin.grain ? 0.42 : 0.3) : fin?.kind === 'stone' ? 0.25 : fin ? 0.55 : flat ? (p.kind === 'plate' ? 0.7 : 0.45) : 0.85;
        const metal = fin?.kind === 'metal', sheer = !!cl && cl.opacity < 1;
        params = { map: tex, bumpMap: cl?.bump ?? null, bumpScale: cl ? cl.bumpScale : 1, roughness, metalness: metal ? 0.85 : 0, envMap: metal ? env : null, ...(sheer ? { transparent: true, opacity: cl.opacity, depthWrite: false } : {}) };
        // a soft pile (minky): light catches the fibres at its edges, the way a stuffed toy's fur looks
        if (cl?.sheen) Object.assign(params, { sheen: 1, sheenRoughness: 0.55, sheenColor: new THREE.Color('#ffffff') });
        key = `std|${tex?.uuid ?? ''}|${cl?.bump.uuid ?? ''}|${params.bumpScale}|${roughness}|${metal}|${cl?.opacity ?? 1}|${!!cl?.sheen}`;
      }
      const side = p.kind === 'lathe' || params.transparent ? THREE.DoubleSide : THREE.FrontSide, cast = !p.cut && !params.transparent && Math.max(...p.s) * (p.kind === 'ball' || p.kind === 'lathe' ? 2 : 1) >= SHADOW_MIN;
      key += `|${side}|${cast}`;
      let grp = groups.get(key);
      if (!grp) groups.set(key, grp = { params: { ...params, side }, glow, cast, list: [] });
      // a soft shape is coloured point by point (its own colours, and the piece's where it has none)
      if (p.blob) grp.list.push({ g: partGeometry(p, pillow, color), color: new THREE.Color(1, 1, 1) });
      else grp.list.push({ g: partGeometry(p, pillow), color });
      done.add(i);
    });
    const meshes = [...groups.entries()].map(([key, g]) => ({
      key, cast: g.cast, glow: g.glow,
      geometry: mergeParts(g.list),
      material: 'sheen' in g.params ? new THREE.MeshPhysicalMaterial({ ...(g.params as THREE.MeshPhysicalMaterialParameters), color: '#ffffff', vertexColors: true }) : new THREE.MeshStandardMaterial({ ...g.params, color: '#ffffff', vertexColors: true }),
    }));
    return { done, meshes };
  }, [parts, f.shape, f.color, f.top, topLook, topMap, f.pot, f.screenOn, f.glow, f.textile, f.fabrics, look, takes, map, env, ledOn, projecting, pillow, cover]);
  useEffect(() => () => batch.meshes.forEach((m) => { m.geometry.dispose(); m.material.dispose(); }), [batch]);
  // picked: the plain parts glow warm like the rest
  useEffect(() => {
    for (const m of batch.meshes) if (m.glow) { m.material.emissive.set(selected ? '#ffb45c' : '#000000'); m.material.emissiveIntensity = selected ? 0.35 : 0; }
  }, [batch, selected]);
  return (
    <group ref={root} position={[f.at[0], y + (f.lift ?? 0), f.at[1]]} rotation={[0, f.angle, 0]} userData={{ furnitureId: f.id }}>
      {/* tilted forward or back on the edge it rests on (see tiltPivot) */}
      <group position={tilt.pivot} rotation={[tilt.angle, 0, 0]}><group position={[-tilt.pivot[0], -tilt.pivot[1], -tilt.pivot[2]]}>
      {/* a selected piece glows warm inside a bright box, so it's plain which one the card is about */}
      {selected && (
        <mesh position={[(box.min[0] + box.max[0]) / 2, (box.min[1] + box.max[1]) / 2, (box.min[2] + box.max[2]) / 2]} raycast={() => null} userData={{ noGhost: true }}>
          <boxGeometry args={[box.max[0] - box.min[0] + 0.04, box.max[1] - box.min[1] + 0.04, box.max[2] - box.min[2] + 0.04]} />
          <meshBasicMaterial color="#ffb45c" transparent opacity={0.08} depthWrite={false} />
          <Edges color="#ffc27a" raycast={() => null} />
        </mesh>
      )}
      {f.wish && <WishMark min={box.min as number[]} max={box.max as number[]} target={root} />}
      {/* laid on its side or back: the piece turned, and set back on the floor in the middle of its footprint */}
      <group position={lay.rollOffset} rotation={[0, 0, lay.roll]}>
      <group position={lay.offset} rotation={lieRotation(lay.lie)}>
      {/* a lit screen used to throw a faint light of its own too (5% strength): left out, as every light in the house
          slows every surface down, and that one could hardly be seen */}
      {mist.map((p, i) => <Mist key={'m' + i} at={p.c} tint={f.glow} />)}
      {f.glow && parts.filter((p) => p.shine).map((p, i) => <pointLight key={'g' + i} position={p.c} color={f.glow} intensity={0.5} distance={2.5} decay={2} />)}
      {ledOn && (() => {
        // one cool white light in the middle of the cabinet, short-reaching so it fills the inside, not the room
        const lo = Math.min(...leds.map((p) => p.c[1] - p.s[1] / 2)), hi = Math.max(...leds.map((p) => p.c[1] + p.s[1] / 2)), z = leds[0].c[2] - 0.04;
        return <pointLight position={[0, (lo + hi) / 2, z]} color="#eef6ff" intensity={1.6} distance={0.45} decay={1} />;
      })()}
      <PieceLightRig f={f} selected={selected} />
      {f.ikea && <IkeaPiece f={f} glow={!!f.screenOn && !!f.light} />}
      {f.shape === 'rug' && !f.ikea && <RugModel f={f} selected={selected} />}
      {thrown && <ThrowModel f={f} drape={thrown} selected={selected} />}
      {projecting && <ProjectedPicture f={f} />}
      {batch.meshes.map((m) => <mesh key={m.key} geometry={m.geometry} material={m.material} castShadow={m.cast} receiveShadow dispose={null} />)}
      {f.shape !== 'rug' && parts.map((p, i) => {
        if (batch.done.has(i)) return null;
        const fin = look && takes[i] ? look : undefined;
        const color = p.pot && f.pot ? tint(f.pot, p.tone) : p.color ? tint(p.color, p.tone) : fin ? tint(fin.kind === 'glass' || (fin.kind === 'metal' && !fin.grain) ? fin.base : '#ffffff', Math.max(0.75, p.tone)) : tint(f.color, p.tone);
        const glass = fin?.kind === 'glass';
        // three builds a material's shader once: a finish that brings a reflection or a grain picture needs a new
        // material (just setting envMap or map on the old one leaves it unreflective, and metal then renders black)
        const shaderKey = `|${fin?.kind ?? ''}|${fin && map ? map.uuid : ''}`;
        // lathes (basins, bowls, bins) are open: both sides of their surface show
        const lit = { emissive: selected ? '#ffb45c' : '#000000', emissiveIntensity: selected ? 0.35 : 0, side: p.kind === 'lathe' ? THREE.DoubleSide : THREE.FrontSide };
        // mirror glass, the picture, and dark glass have looks of their own
        const own = p.screen ? (on && shown
          // lit: the picture glows by itself; off: black glass
          ? <meshStandardMaterial key={shown.uuid} color="#000000" emissive="#ffffff" emissiveMap={shown} emissiveIntensity={0.9} roughness={0.7} toneMapped={false} />
          : <meshStandardMaterial color="#0c0d10" roughness={0.45} metalness={0.1} envMap={env} envMapIntensity={0.5 * SCREEN_GLOW} {...lit} />)
          : p.metal ? <meshStandardMaterial color="#d4d8dd" metalness={1} roughness={0.18} envMap={env} envMapIntensity={1} {...lit} />
          : p.mirror ? <meshStandardMaterial color="#f4f6f8" metalness={1} roughness={0.04} envMap={env} envMapIntensity={1.1} {...lit} />
          : p.art ? <meshStandardMaterial key={`${art?.uuid}|${!!p.cut}`} color="#ffffff" map={art} emissiveMap={art} emissive="#ffffff" emissiveIntensity={0.18} roughness={p.cut ? 0.45 : 0.7} alphaTest={p.cut ? 0.5 : 0} />
          : p.lit ? <meshStandardMaterial color={p.lit} emissive={p.lit} emissiveIntensity={1.6} toneMapped={false} />
            : p.glass ? <meshPhysicalMaterial color={p.color ?? (p.glass === 'frosted' ? '#eef2f4' : '#d6e4ea')} roughness={p.glass === 'frosted' ? 0.85 : 0.04} metalness={0} transparent opacity={p.glass === 'frosted' ? 0.6 : 0.22} depthWrite={false} envMap={env} envMapIntensity={0.8} {...lit} side={THREE.DoubleSide} />
            : p.led ? (ledOn
              ? <meshStandardMaterial color="#ffffff" emissive="#eaf4ff" emissiveIntensity={2.4} toneMapped={false} />
              : <meshStandardMaterial color="#cfd3d6" roughness={0.4} {...lit} />)
            : p.shine ? (f.glow
              ? <meshStandardMaterial color={new THREE.Color('#ffffff').lerp(new THREE.Color(f.glow), 0.55)} emissive={f.glow} emissiveIntensity={0.85} roughness={0.55} />
              : <meshStandardMaterial color={tint(f.color, p.tone)} roughness={0.55} {...lit} />)
            : p.heat ? (f.screenOn
              ? <meshStandardMaterial color="#ff3b12" emissive="#ff2a0a" emissiveIntensity={1.8} roughness={0.2} toneMapped={false} />
              : <meshStandardMaterial color="#1b1d21" roughness={0.12} metalness={0.2} envMap={env} envMapIntensity={0.6} {...lit} />)
            : p.shade && f.screenOn ? <meshStandardMaterial color={tint(f.color, p.tone)} roughness={0.9} side={lit.side} emissive="#ffd8a0" emissiveIntensity={0.85} />
            : p.lens && projecting ? <meshStandardMaterial color="#2a2620" emissive="#fff1d6" emissiveIntensity={2.2} roughness={0.2} toneMapped={false} />
            : p.dark ? <meshStandardMaterial color="#1b1d21" roughness={0.12} metalness={0.2} envMap={env} envMapIntensity={0.6} {...lit} />
              : null;
        if (p.fabric) {
          // a textile: its own colour, a pattern woven in, and a picture on its face if one was uploaded
          const tx = f.fabrics?.[p.fabric], base = fabricColor(f, p.fabric), motif = tx?.motif && tx.motif !== 'plain' ? tx.motif : undefined;
          const r = Math.max(0.001, Math.min(p.round ?? 0.001, Math.min(...p.s) / 2 - 1e-3)), print = tx?.image ? prints[p.fabric] : null;
          // a pillow (a lathe) is `s` = half-width, thickness, half-length; the picture goes on the middle of its face
          const pil = p.kind === 'lathe';
          const face = pil ? { pos: [0, p.s[1] / 2 + 0.003, 0], rot: [-Math.PI / 2, 0, 0], w: p.s[0] * 1.1, h: p.s[2] * 1.1 }
            : p.face === 'top' ? { pos: [0, p.s[1] / 2 + 0.002, 0], rot: [-Math.PI / 2, 0, 0], w: p.s[0] - 2 * r, h: p.s[2] - 2 * r } : { pos: [0, 0, p.s[2] / 2 + 0.002], rot: [0, 0, 0], w: p.s[0] - 2 * r, h: p.s[1] - 2 * r };
          // a fine weave in the cloth: lathes (pillows) run their UVs round and up, boxes in metres
          // a pillow's UVs run 0..1 across its face (2 half-sizes), a box's in metres
          const span: [number, number] = pil ? [2 * p.s[0], 2 * p.s[2]] : [1, 1];
          const weave = clothFor(f, p, span)!, sheer = weave.opacity < 1;
          const pattern = motif ? spanned(motifTexture(motif, base, tx?.ink ?? '#2b2d31'), span) : null;
          const cloth = (
            <meshStandardMaterial key={(motif ?? 'plain') + (tx?.weave ?? '')} color={motif ? tint('#ffffff', p.tone) : tint(base, p.tone)} map={pattern ?? weave.map} bumpMap={weave.bump} bumpScale={weave.bumpScale} roughness={weave.roughness}
              {...lit} {...(sheer ? { transparent: true, opacity: weave.opacity, depthWrite: false, side: THREE.DoubleSide } : {})} />
          );
          return (
            <group key={i} position={p.c} rotation={p.rot ?? [p.rx ?? 0, 0, 0]}>
              {pil
                ? <mesh geometry={p.model === 'pillow' && pillow ? pillow : latheGeometry(p.profile ?? [[1, 0], [1, 1]], p.sq, 48, p.plush)} scale={p.s} castShadow receiveShadow dispose={null}>{cloth}</mesh>
                : <RoundedBox args={p.s} radius={r} smoothness={roundSteps(p.s)} castShadow receiveShadow>{cloth}</RoundedBox>}
              {print && p.face && (
                <mesh geometry={plateGeometry(Math.max(0.02, face.w), Math.max(0.02, face.h), 0.001, Math.min(face.w, face.h) * 0.06)} position={face.pos as [number, number, number]} rotation={face.rot as [number, number, number]} dispose={null}>
                  <meshStandardMaterial key={print.uuid} map={print} color={tint('#ffffff', p.tone)} roughness={0.95} {...lit} />
                </mesh>
              )}
            </group>
          );
        }
        if (p.kind === 'plate' && p.mirror) {
          // real reflections on the glass, over a dark backing
          return (
            <group key={i} position={p.c} rotation={p.rot ?? [p.rx ?? 0, 0, 0]}>
              <mesh geometry={plateGeometry(p.s[0], p.s[1], p.s[2], p.corner ?? 0)} castShadow receiveShadow dispose={null}><meshStandardMaterial color="#2a2c30" roughness={0.3} metalness={0.6} {...lit} /></mesh>
              <MirrorGlass w={p.s[0]} h={p.s[1]} corner={p.corner ?? 0} position={[0, 0, p.s[2] / 2 + 0.0015]} />
            </group>
          );
        }
        if (p.kind === 'plate' || p.kind === 'lathe' || p.kind === 'torus') {
          const geometry = p.kind === 'plate' ? p.outline ? outlineGeometry(p.outline, p.s[2], p.holes) : plateGeometry(p.s[0], p.s[1], p.s[2], p.corner ?? 0, p.hole, p.holeAt) : p.kind === 'lathe' ? latheGeometry(p.profile ?? [[1, 0], [1, 1]], p.sq, 48, p.plush) : torusGeometry(p.s[0], p.s[1], p.s[2]);
          return (
            <mesh key={i} geometry={geometry} scale={p.kind === 'lathe' ? p.s : [1, 1, 1]} position={p.c} rotation={p.rot ?? [p.rx ?? 0, 0, 0]} castShadow={!p.screen && !p.cut} receiveShadow dispose={null}>
              {own ?? <meshStandardMaterial key={shaderKey} color={color} map={fin && map ? map : null} roughness={fin?.kind === 'metal' ? (fin.grain ? 0.42 : 0.3) : fin?.kind === 'stone' ? 0.25 : fin ? 0.55 : p.kind === 'plate' ? 0.7 : 0.45} metalness={fin?.kind === 'metal' ? 0.85 : 0} envMap={fin?.kind === 'metal' || glass ? env : null} {...lit} />}
            </mesh>
          );
        }
        // cloth: a weave (upholstery, in metres), or a garment's or towel's folds, seams and loops (over each whole face)
        const cl = p.cloth && !fin ? clothFor(f, p) : null, sheer = !!cl && cl.opacity < 1;
        const material = own ?? (
          <meshStandardMaterial
            key={(cl ? 'cloth' : 'plain') + shaderKey}
            color={color}
            map={cl ? cl.map : fin && map ? map : null}
            bumpMap={cl?.bump ?? null}
            bumpScale={cl ? cl.bumpScale : 1}
            roughness={glass ? 0.05 : cl ? cl.roughness : fin?.kind === 'metal' ? (fin.grain ? 0.42 : 0.3) : fin?.kind === 'stone' ? 0.25 : fin ? 0.55 : 0.85}
            metalness={fin?.kind === 'metal' ? 0.85 : 0}
            envMap={fin?.kind === 'metal' || glass ? env : null}
            transparent={glass || sheer}
            opacity={glass ? 0.32 : sheer ? cl.opacity : 1}
            depthWrite={!glass && !sheer}
            emissive={selected ? '#ffb45c' : '#000000'}
            emissiveIntensity={selected ? 0.35 : 0}
          />
        );
        const rotation: [number, number, number] = p.rot ?? [p.rx ?? 0, 0, 0];
        if (p.kind === 'box' && p.round && (p.cloth === 'garment' || p.cloth === 'towel')) {
          return (
            <mesh key={i} geometry={drapeGeometry(p.s[0], p.s[1], p.s[2], p.s[0] < p.s[2] ? 'x' : 'z', Math.round((p.c[0] * 37 + p.c[2] * 11) * 100) / 100)} position={p.c} rotation={rotation} castShadow receiveShadow dispose={null}>
              {material}
            </mesh>
          );
        }
        if (p.kind === 'box' && p.round) {
          const r = Math.min(p.round, Math.min(...p.s) / 2 - 1e-3);
          return (
            <RoundedBox key={i} args={p.s} radius={Math.max(0.001, r)} smoothness={roundSteps(p.s)} position={p.c} rotation={rotation} castShadow={!glass} receiveShadow>
              {material}
            </RoundedBox>
          );
        }
        return (
          <mesh key={i} position={p.c} rotation={rotation} scale={p.kind === 'ball' ? p.s : [1, 1, 1]} castShadow={!glass && !p.glass} receiveShadow>
            {p.kind === 'box' ? <boxGeometry args={p.s} /> : p.kind === 'cyl' ? <cylinderGeometry args={[p.s[0], p.s[0] * 0.8, p.s[1], 20]} /> : <sphereGeometry args={[1, 20, 14]} />}
            {material}
          </mesh>
        );
      })}
      </group></group>
      </group></group>
    </group>
  );
});
