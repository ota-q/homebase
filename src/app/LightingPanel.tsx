import { VIEW_ONLY } from '../lib/shareHouse';
import { useEffect, useState } from 'react';
import { Tip } from './Tips';
import { formatHour } from '../lib/sun';
import { useView } from '../store/useView';
import { SiteControls } from './SiteControls';
import { newId, type Lamp, type LampFixture, type TrackHead } from '../db/schema';
import { pasteLamp } from '../lib/clipboard';
import { Seg } from './PieceOptions';
import { ceilingFixed, facePuck, FIXTURES, puckFacing, type PuckFacing, LIGHT_COLORS, lampLift, lampTurn, liftLamp, placeLamp, SUNSET_PRESETS, SUNSET_TILT, sunsetColors, GALAXY_PRESETS, GALAXY_TILT, galaxyColors, CANDLES, CANDLE_FLAME, candleStyle, GLOW_START, turnLamp, LUNA_MODES, LUNA_CLOUD, lunaMode, FLOOD_TILT, STAKE_TILT, trackHeads, TRACK_KINDS, TRACK_DROP } from '../lib/lamps';
import { NumberField } from './NumberField';
import { levelAt } from '../lib/planEdit';
import { usePlan } from '../store/usePlan';
import { useTool } from '../store/useTool';
import { byName } from '../lib/catalogSearch';
import { anchorsOf, BULB_SPACING, bulbOf, moveAnchor, removeAnchor, sagOf, spacingOf, STRING_BULBS, stringBulbs, stringLength, type StringBulb } from '../lib/stringLights';

/** A name the app gave it ("Pot light 3"), not one typed in: that follows the lamp's kind when the kind changes. */
export const defaultName = (name: string) => ['Lamp', ...Object.values(FIXTURES).map((x) => x.label)].some((l) => new RegExp(`^${l.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\d+$`).test(name));

/** Lamp kinds A–Z by name. */
export const FIXTURE_KINDS = (Object.keys(FIXTURES) as LampFixture[]).sort((a, b) => byName(FIXTURES[a].label, FIXTURES[b].label));

/** A text box that saves when you leave it or press Enter (so typing a name is one undo step, not one a letter). */
function TextCommit({ label, value, placeholder, list, onCommit }: { label: string; value: string; placeholder?: string; list?: string; onCommit: (v: string) => void }) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  const commit = () => { if (text.trim() !== value) onCommit(text.trim()); };
  return (
    <label className="num wide" style={{ flex: 1 }}>
      {label}
      <input type="text" aria-label={label} value={text} placeholder={placeholder} list={list} onChange={(e) => setText(e.target.value)} onBlur={commit}
        onKeyDown={(e) => { if (e.key === 'Enter') { commit(); (e.target as HTMLInputElement).blur(); } if (e.key === 'Escape') setText(value); e.stopPropagation(); }} />
    </label>
  );
}

/** The light groups in use, A–Z. */
export const lampGroups = (lamps: Lamp[]): string[] => [...new Set(lamps.map((l) => l.group).filter((g): g is string => !!g))].sort(byName);

/** A lamp's name and light group, to type. */
export function LampName({ lamp }: { lamp: Lamp }) {
  const lamps = useView((s) => s.lamps), up = (patch: Partial<Lamp>) => useView.getState().updateLamp(lamp.id, patch);
  const groups = lampGroups(lamps), inGroup = lamp.group ? lamps.filter((l) => l.group === lamp.group).length : 0;
  return (
    <>
      <div className="row" style={{ alignItems: 'flex-end', gap: 8 }}>
        <TextCommit label="Name" value={lamp.name} onCommit={(name) => name && up({ name })} />
        <TextCommit label="Group" value={lamp.group ?? ''} placeholder="None" list="lamp-groups" onCommit={(g) => up({ group: g || undefined })} />
        <datalist id="lamp-groups">{groups.map((g) => <option key={g} value={g} />)}</datalist>
      </div>
      {lamp.group && <Tip>{inGroup === 1 ? 'The only light' : `One of ${inGroup} lights`} in {lamp.group}.</Tip>}
    </>
  );
}

/** How high the lamp is off its floor, to type or nudge (none for lights set into the ceiling). */
export function LampLift({ lamp }: { lamp: Lamp }) {
  const plan = usePlan((s) => s.plan);
  if (ceilingFixed(lamp)) return null;
  return <NumberField label="Off floor" value={lampLift(plan, lamp)} min={0} onCommit={(h) => useView.getState().updateLamp(lamp.id, liftLamp(plan, lamp, h))} />;
}

/** The selected lamp: its kind, height, brightness and colour (`card`: its card already shows the height). */
export function LampControls({ lamp, card = false }: { lamp: Lamp; card?: boolean }) {
  const v = useView(), plan = usePlan((s) => s.plan);
  const up = (patch: Partial<Lamp>) => v.updateLamp(lamp.id, patch);
  const fixture = lamp.fixture ?? 'bulb';
  // changing the kind re-seats it: on the floor under it, or the ceiling over it
  const setFixture = (f: LampFixture) => {
    const floorY = plan ? plan.levels[levelAt(plan, lamp.position[1] - 0.4)]?.y ?? 0 : 0;
    const base: [number, number, number] = f === 'table' ? [lamp.position[0], floorY + 0.75, lamp.position[2]] : [lamp.position[0], floorY, lamp.position[2]];
    up({ fixture: f, ...placeLamp(f, plan, base, [0, 1, 0]), ...(f === 'string' && !lamp.points?.length ? { position: [lamp.position[0], floorY + 2, lamp.position[2]] as [number, number, number], points: [[0, 0, 0], [1.5, 0, 0]] as [number, number, number][] } : {}), ...(f === 'luna' && !lamp.gradient ? { gradient: [...SUNSET_PRESETS[1].colors] as [string, string, string] } : {}), ...(f === 'galaxy' ? { gradient: [...GALAXY_PRESETS[0].colors] as [string, string, string] } : {}), ...GLOW_START[f], name: defaultName(lamp.name) ? `${FIXTURES[f].label} ${v.lamps.indexOf(lamp) + 1}` : lamp.name });
  };
  return (
    <>
      {card && <LampName lamp={lamp} />}
      <div className="seglabel" style={{ marginTop: 10 }}>Kind</div>
      <div className="fixtures" role="group" aria-label="Lamp kind">
        {FIXTURE_KINDS.map((f) => (
          <button key={f} className={fixture === f ? 'active' : ''} aria-pressed={fixture === f} title={FIXTURES[f].hint} onClick={() => setFixture(f)}>{FIXTURES[f].label}</button>
        ))}
      </div>
      <Tip>{FIXTURES[fixture].hint}.</Tip>
      {(fixture === 'puck' || fixture === 'dome') && (
        <>
          <div className="seglabel">Shines</div>
          <div className="seg seg3" role="group" aria-label="Puck shines">
            {([['down', 'Down'], ['up', 'Up'], ['wall', 'Out of a wall']] as [PuckFacing, string][]).map(([k, label]) => (
              <button key={k} className={puckFacing(lamp) === k ? 'active' : ''} aria-pressed={puckFacing(lamp) === k} onClick={() => {
                const patch = facePuck(plan, lamp, k);
                if (patch) up(patch);
              }}>{label}</button>
            ))}
          </div>
        </>
      )}
      {fixture === 'luna' && (
        <>
          <div className="seglabel">Hangs</div>
          <div className="seg seg2" role="group" aria-label="Luna hangs">
            <button className={!lamp.across ? 'active' : ''} aria-pressed={!lamp.across} onClick={() => up({ across: undefined })}>Upright</button>
            <button className={lamp.across ? 'active' : ''} aria-pressed={!!lamp.across} onClick={() => up({ across: true })}>Across</button>
          </div>
          <div className="seglabel">Shows</div>
          <div className="seg seg4" role="group" aria-label="Luna mode">
            {LUNA_MODES.map(([m, label]) => (
              <button key={m} className={lunaMode(lamp) === m ? 'active' : ''} aria-pressed={lunaMode(lamp) === m} onClick={() => up({
                lunaMode: m,
                // each starts from its own colours, unless they've been changed from the other's start
                ...(m === 'gradient' && (!lamp.gradient || lamp.gradient.join() === LUNA_CLOUD.join()) ? { gradient: [...SUNSET_PRESETS[1].colors] as [string, string, string] } : {}),
                ...(m === 'cloud' && (!lamp.gradient || lamp.gradient.join() === SUNSET_PRESETS[1].colors.join()) ? { gradient: [...LUNA_CLOUD] } : {}),
              })}>{label}</button>
            ))}
          </div>
        </>
      )}
      {!card && !ceilingFixed(lamp) && <div className="row" style={{ marginTop: 8 }}><LampLift lamp={lamp} /></div>}
      <div className="row" style={{ marginTop: 8 }}>
        <label htmlFor="power">Brightness</label>
        <input id="power" type="range" min={0} max={20} step={0.5} value={lamp.intensity} onChange={(e) => up({ intensity: +e.target.value })} />
        <output>{lamp.intensity}</output>
      </div>
      {fixture !== 'string' && <><div className="row">
        <label htmlFor={'lsize' + lamp.id}>Size</label>
        <input id={'lsize' + lamp.id} type="range" min={0.4} max={2.5} step={0.05} value={lamp.scale ?? 1} onChange={(e) => up({ scale: +e.target.value === 1 ? undefined : +e.target.value })} />
        <output>{Math.round((lamp.scale ?? 1) * 100)}%</output>
      </div>
      <div className="row">
        <label htmlFor={'lturn' + lamp.id}>Turn</label>
        <input id={'lturn' + lamp.id} type="range" min={0} max={359} step={1} value={lampTurn(lamp, plan?.angle ?? 0)} onChange={(e) => up(turnLamp(lamp, +e.target.value, plan?.angle ?? 0))} />
        <output>{lampTurn(lamp, plan?.angle ?? 0)}°</output>
      </div></>}
      {fixture === 'string' && <StringControls lamp={lamp} up={up} />}
      {(fixture === 'strip' || fixture === 'track') && (
        <div className="row">
          <label htmlFor={'slen' + lamp.id}>Length</label>
          <input id={'slen' + lamp.id} type="range" min={0.3} max={5} step={0.1} value={lamp.length ?? 1.5} onChange={(e) => up({ length: +e.target.value })} />
          <output>{(lamp.length ?? 1.5).toFixed(1)} m</output>
        </div>
      )}
      {fixture === 'track' && <TrackControls lamp={lamp} up={up} />}
      {(fixture === 'candle' || fixture === 'salt' || fixture === 'mushroom' || fixture === 'updown' || fixture === 'blob') && <GlowControls lamp={lamp} up={up} />}
      {(fixture === 'stake' || fixture === 'flood') && (
        <div className="row">
          <label htmlFor={'aim' + lamp.id}>Aim</label>
          <input id={'aim' + lamp.id} type="range" min={0} max={lamp.sideways ? 180 : 110} step={1} value={lamp.tilt ?? (fixture === 'flood' ? FLOOD_TILT : STAKE_TILT)} onChange={(e) => up({ tilt: +e.target.value })} />
          <output>{lamp.tilt ?? (fixture === 'flood' ? FLOOD_TILT : STAKE_TILT)}°</output>
        </div>
      )}
      {fixture === 'sunset' ? <SunsetControls lamp={lamp} up={up} /> : fixture === 'galaxy' ? <GalaxyControls lamp={lamp} up={up} /> : fixture === 'luna' && lunaMode(lamp) !== 'colour' ? (
        lunaMode(lamp) === 'fire'
          ? <Tip>Flames flicker up its face from glowing embers, and its light flickers warm orange with them.</Tip>
          : <SunsetControls lamp={lamp} up={up} luna />
      ) : (
        <>
      {fixture === 'dome' ? (
        // a colour puck fades slowly round every colour, or holds one
        <div className="seg seg3" role="group" aria-label="Light colour" style={{ marginTop: 6 }}>
          <button className={!lamp.color && !lamp.fade ? 'active' : ''} onClick={() => up({ color: undefined, fade: undefined })}>White</button>
          <button className={lamp.color && !lamp.fade ? 'active' : ''} onClick={() => up({ color: lamp.color ?? LIGHT_COLORS[1][1], fade: undefined })}>Colour</button>
          <button className={lamp.fade ? 'active' : ''} onClick={() => up({ fade: true })}>Fade</button>
        </div>
      ) : fixture === 'puck' ? (
        // a puck can also throw a sunset lamp's gradient
        <div className="seg seg3" role="group" aria-label="Light colour" style={{ marginTop: 6 }}>
          <button className={!lamp.color && !lamp.gradient ? 'active' : ''} onClick={() => up({ color: undefined, gradient: undefined })}>White</button>
          <button className={lamp.color && !lamp.gradient ? 'active' : ''} onClick={() => up({ color: lamp.color ?? LIGHT_COLORS[1][1], gradient: undefined })}>Colour</button>
          <button className={lamp.gradient ? 'active' : ''} onClick={() => up({ gradient: lamp.gradient ?? [...SUNSET_PRESETS[0].colors] })}>Gradient</button>
        </div>
      ) : (
        <div className="seg seg2" role="group" aria-label="Light colour" style={{ marginTop: 6 }}>
          <button className={!lamp.color ? 'active' : ''} onClick={() => up({ color: undefined })}>White</button>
          <button className={lamp.color ? 'active' : ''} onClick={() => up({ color: lamp.color ?? LIGHT_COLORS[1][1] })}>Colour</button>
        </div>
      )}
      {fixture === 'dome' && lamp.fade ? <Tip>It fades slowly round every colour, about once every half a minute.</Tip> : fixture === 'puck' && lamp.gradient ? <SunsetControls lamp={lamp} up={up} gradientOnly /> : lamp.color ? (
        <div className="swatches" style={{ marginTop: 8 }}>
          {LIGHT_COLORS.map(([name, c]) => (
            <button key={c} className={'sw' + (lamp.color === c ? ' active' : '')} style={{ background: c }} title={name} aria-label={name} onClick={() => up({ color: c })} />
          ))}
          <label className="sw custom" title="Any colour"><input type="color" aria-label="Any colour" value={lamp.color} onChange={(e) => up({ color: e.target.value })} /></label>
        </div>
      ) : (
        <div className="row">
          <label htmlFor="kelvin">Warmth</label>
          <input id="kelvin" type="range" min={2200} max={6500} step={100} value={lamp.kelvin} onChange={(e) => up({ kelvin: +e.target.value })} />
          <output>{lamp.kelvin} K</output>
        </div>
      )}
        </>
      )}
      <label className="check"><input type="checkbox" checked={lamp.castShadow} onChange={(e) => up({ castShadow: e.target.checked })} /> Casts shadows (slower)</label>
    </>
  );
}

/** A sunset lamp: its three colours (centre, middle, edge), presets, and how far its head tips on a stand. */
function SunsetControls({ lamp, up, gradientOnly = false, luna = false }: { lamp: Lamp; up: (patch: Partial<Lamp>) => void; gradientOnly?: boolean; luna?: boolean }) {
  const cols = sunsetColors(lamp), names = luna ? ['Top', 'Middle', 'Bottom'] : ['Centre', 'Middle', 'Edge'];
  const cloud = luna && lunaMode(lamp) === 'cloud';
  const presets = luna ? [{ name: 'Sky', colors: LUNA_CLOUD }, ...SUNSET_PRESETS] : SUNSET_PRESETS;
  if (luna) gradientOnly = true;
  const set = (k: number, c: string) => up({ gradient: cols.map((x, i) => (i === k ? c : x)) as [string, string, string] });
  return (
    <>
      <div className="seglabel" style={{ marginTop: 10 }}>{cloud ? 'Cloud colours' : 'Gradient'}</div>
      <div className="sunset-bar" style={{ background: luna ? `linear-gradient(90deg, ${cols[0]}, ${cols[1]}, ${cols[2]})` : `linear-gradient(90deg, ${cols[2]}, ${cols[1]}, ${cols[0]}, ${cols[1]}, ${cols[2]})` }} aria-hidden />
      <div className="row sunset-picks">
        {cols.map((c, k) => (
          <label key={k} className="sunset-pick">
            <input type="color" aria-label={`${names[k]} colour`} value={c} onChange={(e) => set(k, e.target.value)} />
            <span>{names[k]}</span>
          </label>
        ))}
      </div>
      <div className="btnrow" role="group" aria-label="Gradient presets">
        {presets.map((p) => {
          const on = p.colors.join() === cols.join();
          return (
            <button key={p.name} className={'pill mini' + (on ? ' active' : '')} aria-pressed={on} onClick={() => up({ gradient: [...p.colors] })}>
              <span className="sunset-dot" style={{ background: `radial-gradient(circle, ${p.colors[0]} 0 25%, ${p.colors[1]} 55%, ${p.colors[2]} 85%)` }} />
              {p.name}
            </button>
          );
        })}
      </div>
      {luna ? <Tip>{cloud ? 'Soft clouds of these colours drift slowly over its face, and its light takes them on.' : 'Its face shades from the top colour down to the bottom one, and lights the room with them.'}</Tip>
        : gradientOnly ? <Tip>It throws a soft circle of these colours onto what it shines at.</Tip> : !lamp.sideways && (
        <div className="row">
          <label htmlFor={'stilt' + lamp.id}>Tilt</label>
          <input id={'stilt' + lamp.id} type="range" min={0} max={90} step={1} value={lamp.tilt ?? SUNSET_TILT} onChange={(e) => up({ tilt: +e.target.value })} />
          <output>{lamp.tilt ?? SUNSET_TILT}°</output>
        </div>
      )}
      {!gradientOnly && <Tip>{lamp.sideways ? 'Fixed to the wall, it shines straight out. ' : 'Tilt tips the head from straight up (0°) towards the way it faces; turn it to aim. '}Move it to a floor or table to stand it, or to a wall to fix it sideways.</Tip>}
    </>
  );
}

/** String lights: on or off, the bulbs, how far apart, how slack, the cable, and each anchor's height. */
/**
 * A track light's rail and what hangs on it: spots and pendants, as many as you like, each slid to its place along
 * the rail (in cm from its left end), pendants on a cord as long as asked, spots aimed one way or the other.
 */
function TrackControls({ lamp, up }: { lamp: Lamp; up: (patch: Partial<Lamp>) => void }) {
  const L = lamp.length ?? 1.5, heads = trackHeads(lamp);
  const put = (track: TrackHead[]) => up({ track, heads: undefined });
  const edit = (i: number, patch: Partial<TrackHead>) => put(heads.map((h, k) => (k === i ? { ...h, ...patch } : h)));
  const add = (kind: TrackHead['kind']) => {
    // into the widest gap along the rail
    const xs = [-L / 2, ...heads.map((h) => h.at).sort((a, b) => a - b), L / 2];
    let at = 0, gap = -1;
    for (let k = 1; k < xs.length; k++) if (xs[k] - xs[k - 1] > gap) { gap = xs[k] - xs[k - 1]; at = (xs[k] + xs[k - 1]) / 2; }
    put([...heads, { kind, at, ...(kind === 'spot' ? {} : { drop: TRACK_DROP }) }]);
  };
  return (
    <>
      <div className="seglabel">On the track</div>
      {heads.map((h, i) => (
        <div key={i} className="trackhead">
          <div className="row">
            <select aria-label={`Light ${i + 1}`} value={h.kind} onChange={(e) => { const kind = e.target.value as TrackHead['kind']; edit(i, { kind, drop: kind === 'spot' ? undefined : h.drop ?? TRACK_DROP, aim: kind === 'spot' ? h.aim : undefined }); }}>
              {(Object.keys(TRACK_KINDS) as TrackHead['kind'][]).map((k) => <option key={k} value={k}>{TRACK_KINDS[k]}</option>)}
            </select>
            <button className="link" aria-label={`Take light ${i + 1} off the track`} disabled={heads.length < 2} onClick={() => put(heads.filter((_, k) => k !== i))}>×</button>
          </div>
          <div className="row">
            <label htmlFor={`th${i}${lamp.id}`}>Along</label>
            <input id={`th${i}${lamp.id}`} type="range" min={0} max={Math.round(L * 100)} step={1} value={Math.round((h.at + L / 2) * 100)} onChange={(e) => edit(i, { at: +e.target.value / 100 - L / 2 })} />
            <output>{Math.round((h.at + L / 2) * 100)} cm</output>
          </div>
          {h.kind === 'spot' ? (
            <div className="row">
              <label htmlFor={`ta${i}${lamp.id}`}>Aim</label>
              <input id={`ta${i}${lamp.id}`} type="range" min={-60} max={60} step={1} value={h.aim ?? 0} onChange={(e) => edit(i, { aim: +e.target.value })} />
              <output>{h.aim ?? 0}°</output>
            </div>
          ) : (
            <div className="row">
              <label htmlFor={`td${i}${lamp.id}`}>Cord</label>
              <input id={`td${i}${lamp.id}`} type="range" min={5} max={200} step={1} value={Math.round((h.drop ?? TRACK_DROP) * 100)} onChange={(e) => edit(i, { drop: +e.target.value / 100 })} />
              <output>{Math.round((h.drop ?? TRACK_DROP) * 100)} cm</output>
            </div>
          )}
        </div>
      ))}
      <div className="row" style={{ flexWrap: 'wrap', gap: 4, marginTop: 4 }}>
        {(Object.keys(TRACK_KINDS) as TrackHead['kind'][]).map((k) => <button key={k} className="pill" onClick={() => add(k)}>+ {TRACK_KINDS[k]}</button>)}
      </div>
      <Tip>Hang spots and pendants on one rail, mixed as you like: each goes where you slide it. New ones go in the widest gap.</Tip>
    </>
  );
}

function StringControls({ lamp, up }: { lamp: Lamp; up: (patch: Partial<Lamp>) => void }) {
  const plan = usePlan((s) => s.plan), placing = useTool((s) => s.lampPlacing);
  const anchors = anchorsOf(lamp), floorY = (y: number) => (plan ? plan.levels[levelAt(plan, y - 0.3)]?.y ?? 0 : 0);
  const kind = bulbOf(lamp), sp = spacingOf(lamp), sag = Math.round(sagOf(lamp) * 100);
  return (
    <>
      <Seg label="Light" value={lamp.off ? 'off' : 'on'} options={{ on: 'On', off: 'Off' }} onPick={(k) => up({ off: k === 'off' || undefined })} />
      <Seg<StringBulb> label="Bulbs" value={kind} options={STRING_BULBS} onPick={(k) => up({ bulb: k, spacing: lamp.spacing === undefined || lamp.spacing === BULB_SPACING[kind] ? undefined : lamp.spacing })} />
      <div className="row">
        <label htmlFor={'sspace' + lamp.id}>Apart</label>
        <input id={'sspace' + lamp.id} type="range" min={5} max={100} step={1} value={Math.round(sp * 100)} onChange={(e) => up({ spacing: +e.target.value / 100 === BULB_SPACING[kind] ? undefined : +e.target.value / 100 })} />
        <output>{Math.round(sp * 100)} cm</output>
      </div>
      <div className="row">
        <label htmlFor={'ssag' + lamp.id}>Sag</label>
        <input id={'ssag' + lamp.id} type="range" min={0} max={40} step={1} value={sag} onChange={(e) => up({ sag: +e.target.value / 100 })} />
        <output>{sag ? `${sag}%` : 'Tight'}</output>
      </div>
      <Seg label="Cable" value={lamp.cable === '#ecebe7' ? 'white' : 'black'} options={{ black: 'Black', white: 'White' }} onPick={(k) => up({ cable: k === 'white' ? '#ecebe7' : undefined })} />
      <p className="note">{anchors.length < 2 ? 'Tap the spots it\'s fixed to.' : `${stringLength(lamp).toFixed(1)} m of cable, ${stringBulbs(lamp).length} bulbs.`}</p>
      <div className="seglabel">Anchors</div>
      {anchors.map((a, i) => (
        <div key={i} className="row" style={{ alignItems: 'flex-end' }}>
          <NumberField label={`${i + 1}: off floor`} value={Math.round((a[1] - floorY(a[1])) * 1000) / 1000} min={0} onCommit={(h) => up(moveAnchor(lamp, i, [a[0], floorY(a[1]) + h, a[2]]))} />
          <button className="pill mini" disabled={anchors.length < 3} onClick={() => up(removeAnchor(lamp, i))}>Remove</button>
        </div>
      ))}
      <div className="btnrow">
        <button className="pill mini" aria-pressed={!!placing} onClick={() => useTool.getState().set({ lampPlacing: !placing })}>{placing ? 'Done' : 'Add anchors'}</button>
      </div>
      <Tip>Tap to add anchors to the end of the string. Drag an orange anchor to move it, or set its height here.</Tip>
    </>
  );
}

/** A candle (lit or put out, and its style), or a lamp that switches on and off. */
function GlowControls({ lamp, up }: { lamp: Lamp; up: (patch: Partial<Lamp>) => void }) {
  if (lamp.fixture !== 'candle') return <Seg label="Light" value={lamp.off ? 'off' : 'on'} options={{ on: 'On', off: 'Off' }} onPick={(k) => up({ off: k === 'off' || undefined })} />;
  const style = candleStyle(lamp), base = lamp.mount ?? lamp.position[1] - CANDLE_FLAME[style];
  return (
    <>
      <Seg label="Candle" value={style} options={CANDLES} onPick={(k) => up({ candle: k, position: [lamp.position[0], base + CANDLE_FLAME[k], lamp.position[2]], mount: base })} />
      <Seg label="Flame" value={lamp.off ? 'out' : 'lit'} options={{ lit: 'Lit', out: 'Put out' }} onPick={(k) => up({ off: k === 'out' || undefined })} />
    </>
  );
}

/** A galaxy projector: its nebula's colours (presets or each one), stars on or off, how fast it drifts, and its tilt. */
function GalaxyControls({ lamp, up }: { lamp: Lamp; up: (patch: Partial<Lamp>) => void }) {
  const cols = galaxyColors(lamp), names = ['Wisps', 'Clouds', 'Deep'];
  const set = (k: number, c: string) => up({ gradient: cols.map((x, i) => (i === k ? c : x)) as [string, string, string] });
  const flow = Math.round((lamp.flow ?? 0.5) * 100);
  return (
    <>
      <div className="seglabel" style={{ marginTop: 10 }}>Nebula</div>
      <div className="sunset-bar" style={{ background: `linear-gradient(90deg, ${cols[2]}, ${cols[1]}, ${cols[0]}, ${cols[1]}, ${cols[2]})` }} aria-hidden />
      <div className="row sunset-picks">
        {cols.map((c, k) => (
          <label key={k} className="sunset-pick">
            <input type="color" aria-label={`${names[k]} colour`} value={c} onChange={(e) => set(k, e.target.value)} />
            <span>{names[k]}</span>
          </label>
        ))}
      </div>
      <div className="btnrow" role="group" aria-label="Nebula presets">
        {GALAXY_PRESETS.map((p) => {
          const on = p.colors.join() === cols.join();
          return (
            <button key={p.name} className={'pill mini' + (on ? ' active' : '')} aria-pressed={on} onClick={() => up({ gradient: [...p.colors] })}>
              <span className="sunset-dot" style={{ background: `radial-gradient(circle, ${p.colors[0]} 0 20%, ${p.colors[1]} 50%, ${p.colors[2]} 85%)` }} />
              {p.name}
            </button>
          );
        })}
      </div>
      <div className="seglabel">Stars</div>
      <div className="seg seg2" role="group" aria-label="Stars">
        <button className={lamp.stars !== false ? 'active' : ''} aria-pressed={lamp.stars !== false} onClick={() => up({ stars: undefined })}>On</button>
        <button className={lamp.stars === false ? 'active' : ''} aria-pressed={lamp.stars === false} onClick={() => up({ stars: false })}>Off</button>
      </div>
      <div className="row" style={{ marginTop: 8 }}>
        <label htmlFor={'gflow' + lamp.id}>Flow</label>
        <input id={'gflow' + lamp.id} type="range" min={0} max={100} step={5} value={flow} onChange={(e) => up({ flow: +e.target.value === 50 ? undefined : +e.target.value / 100 })} />
        <output>{flow}%</output>
      </div>
      <div className="row">
        <label htmlFor={'gtilt' + lamp.id}>Tilt</label>
        <input id={'gtilt' + lamp.id} type="range" min={0} max={80} step={1} value={lamp.tilt ?? GALAXY_TILT} onChange={(e) => up({ tilt: +e.target.value })} />
        <output>{lamp.tilt ?? GALAXY_TILT}°</output>
      </div>
      <Tip>It throws drifting clouds of these colours, with stars twinkling through them, onto the ceiling (or whatever it's tipped towards), and its light takes on their colours. Flow sets how fast they drift; Tilt tips it from straight up towards the way it faces, so turn it to aim.</Tip>
    </>
  );
}

/** Pick a kind of lamp to place: it's made, picked, and goes where the next tap lands (like a piece of furniture). */
export function addLampKind(f: LampFixture) {
  const v = useView.getState();
  useTool.getState().set({ armed: undefined, selected: undefined, stair: undefined });
  v.addLamp([0.6, 1.6, 0]);
  const s = useView.getState(), id = s.selectedLamp!;
  s.updateLamp(id, { fixture: f, name: `${FIXTURES[f].label} ${s.lamps.length}`, ...(f === 'luna' ? { lunaMode: 'gradient' as const, gradient: [...SUNSET_PRESETS[1].colors] as [string, string, string] } : {}), ...(f === 'galaxy' ? { gradient: [...GALAXY_PRESETS[0].colors] as [string, string, string], kelvin: 6500 } : {}), ...GLOW_START[f] });
  useTool.getState().set({ lampPlacing: true });
}

/** The sun: the time at the home, and where the sun comes from (or the home's place on the map). */
export function SunControls() {
  const v = useView();
  return (
    <>
      <div className="row">
        <label htmlFor="time" className={VIEW_ONLY ? 'sr' : undefined}>Time</label>
        <input id="time" type="range" min={0} max={24} step={0.25} value={v.timeOfDay} onChange={(e) => v.set({ timeOfDay: +e.target.value })} />
        <output>{formatHour(v.timeOfDay)}</output>
      </div>
      {!v.site && !VIEW_ONLY && (
        <div className="row">
          <label htmlFor="dir">Sun from</label>
          <input id="dir" type="range" min={0} max={360} value={v.sunAzimuth} onChange={(e) => v.set({ sunAzimuth: +e.target.value })} />
          <output>{v.sunAzimuth}°</output>
        </div>
      )}
      {/* the shared house: only the time; where the home is stays the owner's */}
      {!VIEW_ONLY && <SiteControls />}
    </>
  );
}

/** The picked lamp's settings, in the Furniture panel where a picked piece's go. */
export function SelectedLamp({ lamp }: { lamp: Lamp }) {
  const v = useView(), placing = useTool((s) => s.lampPlacing);
  return (
    <>
      <div className="seglabel" style={{ marginTop: 14 }}>Selected light</div>
      {placing && <p className="note">{FIXTURES[lamp.fixture ?? 'bulb'].hint}{lamp.fixture === 'string' ? '.' : ' to put it there.'}</p>}
      <LampName key={lamp.id} lamp={lamp} />
      <LampControls lamp={lamp} />
      <div className="btnrow">
        <button className="pill mini" title="A copy beside it (or Cmd/Ctrl+C, then Cmd/Ctrl+V)" onClick={() => v.putLamp(pasteLamp(lamp, 1, usePlan.getState().plan?.angle ?? 0, newId()))}>Duplicate</button>
        <button className="pill mini" onClick={() => v.removeLamp(lamp.id)}>Remove light</button>
      </div>
    </>
  );
}

/** Every lamp in the home, by group, to pick one; and saved looks (the lamps and the time, to come back to). */
export function LightsList() {
  const v = useView();
  if (!v.lamps.length && !v.looks.length) return null;
  const pickLamp = (id: string) => { useTool.getState().set({ selected: undefined, stair: undefined, armed: undefined }); v.set({ selectedLamp: id || undefined }); };
  return (
    <>
      <div className="seglabel" style={{ marginTop: 14 }}>Lights in this home</div>
      <select aria-label="Pick a light" value={v.selectedLamp ?? ''} onChange={(e) => pickLamp(e.target.value)}>
        <option value="">{v.lamps.length} light{v.lamps.length === 1 ? '' : 's'}: pick one…</option>
        {lampGroups(v.lamps).map((g) => (
          <optgroup key={g} label={g}>
            {v.lamps.filter((l) => l.group === g).sort((a, b) => byName(a.name, b.name)).map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </optgroup>
        ))}
        {(() => {
          const loose = v.lamps.filter((l) => !l.group).sort((a, b) => byName(a.name, b.name)).map((l) => <option key={l.id} value={l.id}>{l.name}</option>);
          return v.lamps.some((l) => l.group) && loose.length ? <optgroup label="No group">{loose}</optgroup> : loose;
        })()}
      </select>
      <div className="seglabel" style={{ marginTop: 10 }}>Saved looks</div>
      <div className="btnrow">
        <button className="pill mini" onClick={v.saveLook}>Save this look</button>
        {v.looks.map((l) => <button className="pill mini" key={l.id} onClick={() => v.applyLook(l.id)}>{l.name}</button>)}
        {v.looks.length > 0 && <button className="pill mini" onClick={() => v.deleteLook(v.looks.at(-1)!.id)}>Delete last</button>}
      </div>
    </>
  );
}
