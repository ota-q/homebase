import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Edges, RoundedBox } from '@react-three/drei';
import { extent, fabricColor, furnitureParts, layBox, lieRotation, tiltPivot, uprightExtent, type FabricPart, type Furniture, type Part } from '../lib/furniture';
import { clothMaps, motifTexture } from './fabricTextures';
import { FINISHES } from '../lib/finishes';
import { finishTexture, roomEnv, useArt } from './finishTextures';
import { useScreen } from './screenMedia';
import { drapeGeometry, latheGeometry, outlineGeometry, plateGeometry, torusGeometry } from './partGeometry';
import { Mist } from './Mist';
import { useThree } from '@react-three/fiber';
import { RugModel } from './RugModel';
import { MirrorGlass } from './MirrorGlass';
import { usePillow } from './pillowModel';
import { ProjectedPicture } from './ProjectedPicture';
import { useGhost } from './ghost';
import { IkeaPiece } from './IkeaPiece';
import { PieceLightRig } from './PieceLightRig';

export function tint(color: string, tone: number) {
  const c = new THREE.Color(color);
  if (tone < 1) c.multiplyScalar(tone);
  else c.lerp(new THREE.Color('#ffffff'), Math.min(1, tone - 1));
  return c;
}

/** Which parts take the finish: the hard ones, or all of them when a piece is soft all over (a rug, a pouf). */
export function finishedParts(parts: Part[]): boolean[] {
  const own = (p: Part) => !!p.glass || p.pot || p.mirror || p.art || !!p.lit || p.dark || p.screen || p.metal || !!p.color || p.base || !!p.fabric;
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

/** One piece of furniture on its floor. */
/** `ghost`: it stands against a see-through wall, so it's faded too (unless it's the picked piece). */
export function FurniturePiece({ f, y, selected, ghost = false }: { f: Furniture; y: number; selected?: boolean; ghost?: boolean }) {
  const root = useRef<THREE.Group>(null);
  useGhost(root, ghost && !selected);
  const parts = useMemo(() => furnitureParts(f), [f]);
  const takes = useMemo(() => finishedParts(parts), [parts]);
  // the selection box hugs what's really there (a plant's leaves, not its nominal size)
  const box = useMemo(() => (f.shape === 'rug' ? { min: [-f.size[0] / 2, 0, -f.size[2] / 2], max: [f.size[0] / 2, f.size[1], f.size[2] / 2] } : extent(f)), [f]);
  const lay = useMemo(() => ({ lie: f.shape === 'rug' ? undefined : f.lie, offset: f.lie && f.shape !== 'rug' ? layBox(f.lie, uprightExtent(f)).offset : [0, 0, 0] as [number, number, number] }), [f]);
  const tilt = useMemo(() => tiltPivot(f, box as Parameters<typeof tiltPivot>[1]), [f, box]);
  const look = f.finish ? FINISHES[f.finish] : undefined;
  const map = f.finish ? finishTexture(f.finish) : null;
  const gl = useThree((t) => t.gl);
  const art = useArt(parts.some((p) => p.art) ? f.art ?? '' : undefined);
  // shiny parts need a room to reflect: a metal's colour is nearly all reflection, so without one it renders black
  const shiny = look?.kind === 'metal' || look?.kind === 'glass';
  const env = useMemo(() => (shiny || parts.some((p) => p.mirror || p.dark || p.screen || p.metal || p.glass) ? roomEnv(gl) : null), [parts, gl, shiny]);
  const screens = parts.filter((p) => p.screen), on = !!f.screenOn && screens.length > 0;
  const mist = f.screenOn ? parts.filter((p) => p.fog) : [];
  // a drinks fridge's LED strip: lit while the piece is on
  const leds = parts.filter((p) => p.led), ledOn = !!f.screenOn && leds.length > 0;
  const shown = useScreen(f.media, on);
  // pillows take the sculpted pillow once it has loaded (and drop their lathe's piped seam, which it has its own of)
  const pillow = usePillow(parts.some((p) => p.model === 'pillow'));
  const projecting = f.shape === 'projector' && !!f.screenOn;
  // pictures printed on textiles (a duvet's top, a pillow's face)
  const prints: Record<FabricPart, THREE.Texture | null> = {
    duvet: useArt(f.fabrics?.duvet?.image || undefined), pillows: useArt(f.fabrics?.pillows?.image || undefined), cushion: useArt(f.fabrics?.cushion?.image || undefined), headboard: useArt(f.fabrics?.headboard?.image || undefined),
  };
  return (
    <group ref={root} position={[f.at[0], y + (f.lift ?? 0), f.at[1]]} rotation={[0, f.angle, 0]} userData={{ furnitureId: f.id }}>
      {/* tilted forward or back on the edge it rests on (see tiltPivot) */}
      <group position={tilt.pivot} rotation={[tilt.angle, 0, 0]}><group position={[-tilt.pivot[0], -tilt.pivot[1], -tilt.pivot[2]]}>
      {/* a selected piece glows warm inside a bright box, so it's plain which one the card is about */}
      {selected && (
        <mesh position={[(box.min[0] + box.max[0]) / 2, (box.min[1] + box.max[1]) / 2, (box.min[2] + box.max[2]) / 2]} raycast={() => null}>
          <boxGeometry args={[box.max[0] - box.min[0] + 0.04, box.max[1] - box.min[1] + 0.04, box.max[2] - box.min[2] + 0.04]} />
          <meshBasicMaterial color="#ffb45c" transparent opacity={0.08} depthWrite={false} />
          <Edges color="#ffc27a" raycast={() => null} />
        </mesh>
      )}
      {/* laid on its side or back: the piece turned, and set back on the floor in the middle of its footprint */}
      <group position={lay.offset} rotation={lieRotation(lay.lie)}>
      {on && screens.map((p, i) => {
        // a lit screen throws a faint light on what's in front of it (kept low: 5% of what it once was, so it doesn't glare)
        const r = p.rot?.[0] ?? 0, area = p.s[0] * p.s[1];
        return <pointLight key={'l' + i} position={[p.c[0], p.c[1] - Math.sin(r) * 0.25, p.c[2] + Math.cos(r) * 0.25]} color="#cfdcff" intensity={Math.min(2.2, 0.6 + area * 2) * SCREEN_GLOW} distance={Math.max(1.5, Math.sqrt(area) * 4)} decay={2} />;
      })}
      {mist.map((p, i) => <Mist key={'m' + i} at={p.c} />)}
      {ledOn && (() => {
        // one cool white light in the middle of the cabinet, short-reaching so it fills the inside, not the room
        const lo = Math.min(...leds.map((p) => p.c[1] - p.s[1] / 2)), hi = Math.max(...leds.map((p) => p.c[1] + p.s[1] / 2)), z = leds[0].c[2] - 0.04;
        return <pointLight position={[0, (lo + hi) / 2, z]} color="#eef6ff" intensity={1.6} distance={0.45} decay={1} />;
      })()}
      <PieceLightRig f={f} selected={selected} />
      {f.ikea && <IkeaPiece f={f} glow={!!f.screenOn && !!f.light} />}
      {f.shape === 'rug' && !f.ikea && <RugModel f={f} selected={selected} />}
      {projecting && <ProjectedPicture f={f} />}
      {f.shape !== 'rug' && parts.map((p, i) => {
        if (p.seam && pillow) return null;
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
          const weave = clothMaps('weave', [30 * span[0], 30 * span[1]]);
          const pattern = motif ? spanned(motifTexture(motif, base, tx?.ink ?? '#2b2d31'), span) : null;
          const cloth = <meshStandardMaterial key={motif ?? 'plain'} color={motif ? tint('#ffffff', p.tone) : tint(base, p.tone)} map={pattern ?? weave.map} bumpMap={weave.bump} bumpScale={0.5} roughness={0.95} {...lit} />;
          return (
            <group key={i} position={p.c} rotation={p.rot ?? [p.rx ?? 0, 0, 0]}>
              {pil
                ? <mesh geometry={p.model === 'pillow' && pillow ? pillow : latheGeometry(p.profile ?? [[1, 0], [1, 1]], p.sq, 48, p.plush)} scale={p.s} castShadow receiveShadow dispose={null}>{cloth}</mesh>
                : <RoundedBox args={p.s} radius={r} smoothness={4} castShadow receiveShadow>{cloth}</RoundedBox>}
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
        const cl = p.cloth && !fin ? clothMaps(p.cloth, p.cloth === 'weave' ? [30, 30] : p.cloth === 'towel' && p.kind === 'cyl' ? [3, 1] : [1, 1]) : null;
        const material = own ?? (
          <meshStandardMaterial
            key={(cl ? 'cloth' : 'plain') + shaderKey}
            color={color}
            map={cl ? cl.map : fin && map ? map : null}
            bumpMap={cl?.bump ?? null}
            bumpScale={cl ? (p.cloth === 'weave' ? 0.5 : 2) : 1}
            roughness={glass ? 0.05 : fin?.kind === 'metal' ? (fin.grain ? 0.42 : 0.3) : fin?.kind === 'stone' ? 0.25 : fin ? 0.55 : 0.85}
            metalness={fin?.kind === 'metal' ? 0.85 : 0}
            envMap={fin?.kind === 'metal' || glass ? env : null}
            transparent={glass}
            opacity={glass ? 0.32 : 1}
            depthWrite={!glass}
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
            <RoundedBox key={i} args={p.s} radius={Math.max(0.001, r)} smoothness={4} position={p.c} rotation={rotation} castShadow={!glass} receiveShadow>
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
      </group>
      </group></group>
    </group>
  );
}
