import { describe, expect, it } from 'vitest';
import { extent, furnitureParts, placeFurniture } from '../src/lib/furniture';
import { IKEA_BASE, ikeaName, ikeaShape, ikeaSize, ikeaType, ikeaUrl, modelPath, rowToItem, searchIkea, topCategories, type IkeaItem } from '../src/lib/ikea';

const columns = ['id', 'name', 'type', 'path', 'variant', 'image', 'url', 'bytes', 'hash', 'dimensions', 'colors', 'productUrl', 'inferred'];
const row = (id: string, name: string, type: string, cat: string, variant: string, hash: string, dims: object = {}) =>
  [id, name, type, [cat, '1'], variant, `/thumbnails/${hash.slice(0, 2)}/${hash}.jpg`, 'x', 1000, hash, dims, [], `https://www.ikea.com/p/${id}/`, false];
const items: IkeaItem[] = [
  row('00069768', 'OMAR', 'Shelf unit', 'st001', 'galvanized', 'aa1', { height: 0.94, depth: 0.355, width: 0.46 }),
  row('10069768', 'OMAR', 'Shelf unit', 'st001', 'galvanized', 'aa1'),
  row('20263850', 'BILLY', 'Bookcase', 'st001', 'white', 'bb2', { height: 2.02, depth: 0.28, width: 0.8 }),
  row('30263850', 'HEMNES', 'Bookcase', 'st001', 'white stain', 'cc3'),
  row('40457831', 'KIVIK', '3-seat sofa', 'fu001', 'Tresund light beige', 'dd4', { height: 0.83, depth: 0.95, width: 2.28 }),
  row('50457831', 'LACK', 'Wall shelf', 'st001', 'black-brown billy match', 'ee5'),
].map((r) => rowToItem(columns, r));

describe('IKEA catalogue', () => {
  it('reads catalogue rows', () => {
    const it0 = items[0];
    expect(it0).toMatchObject({ id: '00069768', name: 'OMAR', type: 'Shelf unit', cats: ['st001', '1'], variant: 'galvanized', image: 'thumbnails/aa/aa1.jpg', hash: 'aa1' });
    expect(it0.productUrl).toBe('https://www.ikea.com/p/00069768/');
    expect(ikeaUrl(it0.image!)).toBe(IKEA_BASE + 'thumbnails/aa/aa1.jpg');
    expect(modelPath(it0.id)).toBe('raw/00/00069768/model.glb');
    expect(IKEA_BASE).toMatch(/^https:\/\/huggingface\.co\/datasets\/.+\/resolve\/[0-9a-f]{40}\/$/);
  });
  it('finds products by name, kind or colour, each model once, name matches first', () => {
    expect(searchIkea(items, '').list).toEqual([]);
    expect(searchIkea(items, 'omar').list.map((i) => i.id)).toEqual(['00069768']);
    // BILLY by name, the LACK shelf only for its colour, after
    expect(searchIkea(items, 'billy').list.map((i) => i.name)).toEqual(['BILLY', 'LACK']);
    expect(searchIkea(items, 'bookcase').list.map((i) => i.name)).toEqual(['BILLY', 'HEMNES']);
    expect(searchIkea(items, '', 'fu001').list.map((i) => i.name)).toEqual(['KIVIK']);
    expect(searchIkea(items, 'bookcase', 'fu001').list).toEqual([]);
    const some = searchIkea(items, '', 'st001', 2);
    expect(some.list).toHaveLength(2);
    expect(some.more).toBe(true);
  });
  it('lists the top-level categories A–Z', () => {
    const cats = [{ path: ['st001'], name: 'Storage', count: 3 }, { path: ['st001', '2'], name: 'Shelves', count: 1 }, { path: ['be001'], name: 'Beds', count: 2 }];
    expect(topCategories(cats).map((c) => c.name)).toEqual(['Beds', 'Storage']);
  });
  it('knows what kind of piece a product is', () => {
    expect(ikeaShape({ type: '3-seat sofa' })).toBe('sofa');
    expect(ikeaShape({ type: 'Bookcase' })).toBe('shelf');
    expect(ikeaShape({ type: 'Wall shelf' })).toBe('wallshelf');
    expect(ikeaShape({ type: 'Floor/reading lamp' })).toBe('lamp');
    expect(ikeaShape({ type: 'Serving bowl' })).toBe('box');
    expect(ikeaName(items[4])).toBe('KIVIK 3-seat sofa, Tresund light beige');
    expect(ikeaSize(items[4])).toEqual([2.28, 0.83, 0.95]);
    expect(ikeaSize(items[3])).toBeUndefined();
  });
  it('places a product as its own model, sized as measured', () => {
    const t = ikeaType(items[4], [2.2812, 0.86, 0.9612]);
    expect(t).toMatchObject({ id: 'ikea:40457831', ikea: '40457831', shape: 'sofa', size: [2.281, 0.86, 0.961] });
    expect(t.image).toBe(IKEA_BASE + 'thumbnails/dd/dd4.jpg');
    expect(ikeaType(items[5], [0.3, 0.05, 0.26]).lift).toBe(1.2);
    const f = placeFurniture(t, 0, [1, 1]);
    expect(f.ikea).toBe('40457831');
    // no parts of our own: the selection box and footprint are its whole size
    expect(furnitureParts(f)).toEqual([]);
    expect(extent(f)).toEqual({ min: [-t.size[0] / 2, 0, -t.size[2] / 2], max: [t.size[0] / 2, t.size[1], t.size[2] / 2] });
  });
});
