import { describe, expect, it } from 'vitest';
import { DIM_AFTER, HIDE_AFTER, tuckAfter } from '../src/app/useAutoHide';

describe('panel auto-hide', () => {
  it('fades after 3 s away from the sidebar and tucks away after 7 s', () => {
    expect(DIM_AFTER).toBe(3000);
    expect(HIDE_AFTER).toBe(7000);
    expect(tuckAfter(0)).toBe('shown');
    expect(tuckAfter(2999)).toBe('shown');
    expect(tuckAfter(3000)).toBe('dim');
    expect(tuckAfter(6999)).toBe('dim');
    expect(tuckAfter(7000)).toBe('hidden');
  });
});
