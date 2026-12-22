import { describe, expect, it, vi } from 'vitest';
import { loadShared, publishHouse, sharedFile, shareLink, SHARE_FORMAT, toBase64, type SharedHouse } from '../src/lib/shareHouse';

const house: SharedHouse = { name: 'Café ☕', plan: { angle: 0, levels: [{ y: 0, height: 2.6, rooms: [] }], furniture: [] }, lamps: [], looks: [], timeOfDay: 15, sunAzimuth: 40, site: { lat: 1, lon: 2 } as never };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

describe('sharing the house', () => {
  it('leaves where it is on the map out unless asked', () => {
    expect(JSON.parse(sharedFile(house, false)).preset.site).toBeUndefined();
    expect(JSON.parse(sharedFile(house, true)).preset.site).toEqual({ lat: 1, lon: 2 });
    expect(JSON.parse(sharedFile(house, false)).format).toBe(SHARE_FORMAT);
  });
  it('encodes any text as base64 UTF-8', () => {
    const t = sharedFile(house, false);
    expect(new TextDecoder().decode(Uint8Array.from(atob(toBase64(t)), (c) => c.charCodeAt(0)))).toBe(t);
  });
  it('replaces the published file on main, with its id', async () => {
    const f = vi.fn().mockResolvedValueOnce(json({ sha: 'abc' })).mockResolvedValueOnce(json({ commit: { html_url: 'u' } }));
    expect(await publishHouse('{}', 'tok', f as unknown as typeof fetch)).toBe('u');
    const [url, init] = f.mock.calls[1];
    expect(url).toBe('https://api.github.com/repos/ota-q/homebase/contents/public/house.json');
    expect(init.method).toBe('PUT');
    expect(JSON.parse(init.body)).toMatchObject({ sha: 'abc', branch: 'main' });
  });
  it('publishes the first one without an id', async () => {
    const f = vi.fn().mockResolvedValueOnce(json({}, 404)).mockResolvedValueOnce(json({ commit: {} }));
    await publishHouse('{}', 'tok', f as unknown as typeof fetch);
    expect(JSON.parse(f.mock.calls[1][1].body).sha).toBeUndefined();
  });
  it('says when the token cannot write', async () => {
    const f = vi.fn().mockResolvedValueOnce(json({}, 403));
    await expect(publishHouse('{}', 'tok', f as unknown as typeof fetch)).rejects.toThrow(/Contents/);
  });
  it('reads the published house, or nothing', async () => {
    expect((await loadShared(vi.fn().mockResolvedValue(json(JSON.parse(sharedFile(house, false))))))?.name).toBe('Café ☕');
    expect(await loadShared(vi.fn().mockResolvedValue(json({}, 404)))).toBeUndefined();
  });
  it('links to the app with ?house', () => {
    expect(shareLink('https://ota-q.github.io/homebase/?dev#x')).toBe('https://ota-q.github.io/homebase/?house');
  });
});
