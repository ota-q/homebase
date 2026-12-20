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

type Decoder = { decode(o: { frameIndex: number }): Promise<{ image: CanvasImageSource & { duration: number | null; displayWidth: number; displayHeight: number; close(): void } }>; tracks: { ready: Promise<void>; selectedTrack: { frameCount: number } | null }; close(): void };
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
  const ImageDecoderCtor = (globalThis as { ImageDecoder?: DecoderCtor }).ImageDecoder;
  if (url.startsWith('data:image/gif') && ImageDecoderCtor) {
    // play the GIF: decode its frames one after another, each for as long as it asks
    (async () => {
      try {
        const data = await (await fetch(url)).arrayBuffer();
        const dec = new ImageDecoderCtor({ data, type: 'image/gif' });
        await dec.tracks.ready;
        const count = dec.tracks.selectedTrack?.frameCount ?? 1;
        let i = 0, timer: ReturnType<typeof setTimeout> | undefined;
        closeDecoder = () => { if (timer) clearTimeout(timer); dec.close(); };
        const step = async () => {
          if (!live) return;
          const { image } = await dec.decode({ frameIndex: i });
          if (!live) { image.close(); return; }
          g.drawImage(image, 0, 0, cv.width, cv.height);
          tex.needsUpdate = true;
          const ms = Math.max(20, (image.duration ?? 100000) / 1000);
          image.close();
          i = (i + 1) % count;
          if (count > 1) timer = setTimeout(() => void step(), ms);
        };
        await step();
      } catch {
        still();
      }
    })();
  } else still();
  return player;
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
