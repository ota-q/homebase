import { useEffect, useState } from 'react';
import * as THREE from 'three';

/**
 * What a lit screen shows: an uploaded picture or GIF (GIFs play, where the browser can decode their
 * frames), or a soft default desktop. One texture per picture, shared by every screen showing it.
 */
interface Player { tex: THREE.Texture; users: number; stop?: () => void }
const players = new Map<string, Player>();

let desktop: THREE.Texture | null = null;
/** The screen shown when nothing has been uploaded: a calm gradient, like a desktop. */
function defaultScreen(): THREE.Texture {
  if (desktop) return desktop;
  const cv = document.createElement('canvas');
  cv.width = 320; cv.height = 180;
  const g = cv.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 320, 180);
  grad.addColorStop(0, '#3a6fd8'); grad.addColorStop(0.55, '#7b5cc9'); grad.addColorStop(1, '#e48a6a');
  g.fillStyle = grad; g.fillRect(0, 0, 320, 180);
  g.fillStyle = 'rgba(255,255,255,.18)';
  for (const [x, y, r] of [[80, 60, 70], [250, 140, 90]] as const) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = 'rgba(20,22,28,.55)'; g.fillRect(0, 168, 320, 12);
  desktop = new THREE.CanvasTexture(cv);
  desktop.colorSpace = THREE.SRGBColorSpace;
  return desktop;
}

type Decoder = { decode(o: { frameIndex: number }): Promise<{ image: CanvasImageSource & { duration: number | null; displayWidth: number; displayHeight: number; close(): void } }>; tracks: { ready: Promise<void>; selectedTrack: { frameCount: number } | null }; completed?: Promise<void>; close(): void };
type DecoderCtor = new (init: { data: ArrayBuffer; type: string }) => Decoder;

function start(url: string): Player {
  // a fixed-size canvas: a texture's size is set when it's first sent to the GPU, so pictures are drawn
  // stretched to fit it (the screen stretches it back to its own shape anyway)
  const cv = document.createElement('canvas');
  cv.width = 640; cv.height = 360;
  const g = cv.getContext('2d')!;
  g.fillStyle = '#000'; g.fillRect(0, 0, cv.width, cv.height);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  let live = true, closeDecoder = () => {};
  const player: Player = { tex, users: 0, stop: () => { live = false; closeDecoder(); } };
  const still = () => {
    const img = new Image();
    img.onload = () => {
      if (!live) return;
      g.drawImage(img, 0, 0, cv.width, cv.height);
      tex.needsUpdate = true;
    };
    img.src = url;
  };
  const draw = (src: CanvasImageSource) => { g.drawImage(src, 0, 0, cv.width, cv.height); tex.needsUpdate = true; };
  const ImageDecoderCtor = (globalThis as { ImageDecoder?: DecoderCtor }).ImageDecoder;
  if (url.startsWith('data:image/gif')) {
    // play the GIF: the browser's own frame decoder where there is one (Chrome, Edge), else decoded here
    // (Safari, Firefox), each frame shown for as long as it asks; the first frame only if both fail
    const live$ = () => live, onClose = (f: () => void) => { closeDecoder = f; };
    (ImageDecoderCtor ? playNative(ImageDecoderCtor, url, draw, live$, onClose) : Promise.reject(new Error('no ImageDecoder')))
      .catch(() => (live ? playGif(url, draw, live$, onClose) : undefined))
      .catch(() => { if (live) still(); });
  } else still();
  return player;
}

type Draw = (src: CanvasImageSource) => void;

/** A GIF through the browser's ImageDecoder. */
async function playNative(Ctor: DecoderCtor, url: string, draw: Draw, live: () => boolean, onClose: (f: () => void) => void) {
  const data = await (await fetch(url)).arrayBuffer();
  const dec = new Ctor({ data, type: 'image/gif' });
  await dec.tracks.ready;
  // the frame count can grow while the file is still being read: wait until it's all in
  await dec.completed?.catch(() => undefined);
  const count = dec.tracks.selectedTrack?.frameCount ?? 1;
  let i = 0, timer: ReturnType<typeof setTimeout> | undefined;
  onClose(() => { if (timer) clearTimeout(timer); dec.close(); });
  const step = async () => {
    if (!live()) return;
    const { image } = await dec.decode({ frameIndex: i });
    if (!live()) { image.close(); return; }
    draw(image);
    const ms = Math.max(20, (image.duration ?? 100000) / 1000);
    image.close();
    i = (i + 1) % count;
    if (count > 1) timer = setTimeout(() => void step(), ms);
  };
  await step();
}

/**
 * A GIF decoded here, for browsers without ImageDecoder: each frame's patch laid over the last as the GIF says
 * (left, cleared to nothing, or put back as it was), so partial frames build the picture up properly.
 */
async function playGif(url: string, draw: Draw, live: () => boolean, onClose: (f: () => void) => void) {
  const { parseGIF, decompressFrame } = await import('gifuct-js');
  const gif = parseGIF(await (await fetch(url)).arrayBuffer());
  const frames = gif.frames.filter((f): f is Extract<typeof f, { image: unknown }> => 'image' in f);
  if (!frames.length) throw new Error('no frames');
  const W = gif.lsd.width || 1, H = gif.lsd.height || 1;
  const full = document.createElement('canvas'), patch = document.createElement('canvas');
  full.width = W; full.height = H;
  const fg = full.getContext('2d')!, pg = patch.getContext('2d')!;
  let i = 0, timer: ReturnType<typeof setTimeout> | undefined;
  let last: { disposal: number; dims: { left: number; top: number; width: number; height: number }; before?: ImageData } | undefined;
  onClose(() => { if (timer) clearTimeout(timer); });
  const step = () => {
    if (!live()) return;
    if (i === 0) fg.clearRect(0, 0, W, H);
    else if (last?.disposal === 2) fg.clearRect(last.dims.left, last.dims.top, last.dims.width, last.dims.height);
    else if (last?.disposal === 3 && last.before) fg.putImageData(last.before, 0, 0);
    const fr = decompressFrame(frames[i], gif.gct, true);
    const before = fr.disposalType === 3 ? fg.getImageData(0, 0, W, H) : undefined;
    const { left, top, width, height } = fr.dims;
    if (width > 0 && height > 0) {
      patch.width = width; patch.height = height;
      pg.putImageData(new ImageData(new Uint8ClampedArray(fr.patch), width, height), 0, 0);
      fg.drawImage(patch, left, top);
    }
    draw(full);
    last = { disposal: fr.disposalType, dims: fr.dims, before };
    i = (i + 1) % frames.length;
    if (frames.length > 1) timer = setTimeout(step, Math.max(20, fr.delay || 100));
  };
  step();
}

/** The texture for a lit screen showing `url` (or the default desktop when there's none). */
export function useScreen(url: string | undefined, on: boolean): THREE.Texture | null {
  const [, bump] = useState(0);
  useEffect(() => {
    if (!on || !url) return;
    let p = players.get(url);
    if (!p) { p = start(url); players.set(url, p); bump((n) => n + 1); }
    p.users++;
    return () => {
      p!.users--;
      if (p!.users <= 0) {
        // let it go a little later, in case another screen picks it straight up
        setTimeout(() => { if (p!.users <= 0 && players.get(url) === p) { p!.stop?.(); p!.tex.dispose(); players.delete(url); } }, 2000);
      }
    };
  }, [url, on]);
  if (!on) return null;
  return (url && players.get(url)?.tex) || defaultScreen();
}
