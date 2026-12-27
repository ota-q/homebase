import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MODEL_PARTS, partOf } from '../src/lib/modelParts';
import { blobOf } from '../src/lib/ownModels';

/** The material names in a .glb under public/models. */
function materials(id: string): string[] {
  const b = readFileSync(`public/models/${blobOf(id)}.glb`), len = b.readUInt32LE(12);
  return (JSON.parse(b.subarray(20, 20 + len).toString('utf8')).materials as { name: string }[]).map((m) => m.name);
}

describe('model parts', () => {
  it('names only materials the model has, each part once', () => {
    for (const [id, parts] of Object.entries(MODEL_PARTS)) {
      const have = materials(id), named = [...Object.values(parts.wood).map((w) => w!.material), ...parts.fabric.flatMap((f) => f.materials)];
      for (const m of named) expect(have).toContain(m);
      expect(new Set(named).size).toBe(named.length);
    }
  });

  it("the queen bed's frame, headboard, upholstery, sheet, pillows and duvet can each be changed", () => {
    const bed = MODEL_PARTS['own:queen-bed'];
    expect(partOf(bed, 'Acacia Wood')).toEqual({ wood: 'frame' });
    expect(partOf(bed, 'Headboard Wood')).toEqual({ wood: 'headboard' });
    expect(bed.fabric.map((f) => f.part)).toEqual(['headboard', 'sheet', 'pillows', 'duvet']);
    // the mattress, slats and bolts keep their own look
    expect(partOf(bed, 'Mattress Knit')).toBeUndefined();
  });
});
