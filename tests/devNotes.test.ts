import { describe, expect, it } from 'vitest';
import { issueUrl, noteMarkdown, notesMarkdown, type DevNote } from '../src/lib/devNotes';

const note = (n: number, text: string): DevNote => ({
  id: 'd' + n, n, text, createdAt: Date.UTC(2026, 11, 19), at: [0.5, 0.25], status: 'open',
  target: { path: 'aside[furniture panel] › button "Save to catalogue"', selector: '#side > section > button:nth-of-type(3)', label: 'Save to catalogue', rect: [10, 20, 100, 30] },
  context: { tab: 'furniture', panelOpen: true, view: '3d', viewport: [1400, 880], camera: { at: [1, 2, 3], looking: [0, -0.5, -0.8] }, build: 'abc1234', url: 'https://example.test/' },
});

describe('dev notes', () => {
  it('say what to change, where, and what the app was showing', () => {
    const md = noteMarkdown(note(3, 'Make this button bigger'));
    expect(md).toContain('### Note 3');
    expect(md).toContain('Make this button bigger');
    expect(md).toContain('Save to catalogue');
    expect(md).toContain('#side > section');
    expect(md).toContain('50% across, 25% down a 1400×880 window');
    expect(md).toContain('tab furniture (panel open), view 3d');
    expect(md).toContain('Camera');
    expect(md).toContain('abc1234');
  });
  it('make a GitHub new-issue link, labelled, with every note', () => {
    const u = new URL(issueUrl([note(1, 'one'), note(2, 'two')]));
    expect(u.origin + u.pathname).toBe('https://github.com/ota-q/lighthouse/issues/new');
    expect(u.searchParams.get('labels')).toBe('dev-note');
    expect(u.searchParams.get('title')).toBe('Dev notes (2)');
    expect(u.searchParams.get('body')).toBe(notesMarkdown([note(1, 'one'), note(2, 'two')]));
  });
  it('keep a long batch to a link size GitHub accepts', () => {
    const many = Array.from({ length: 40 }, (_, i) => note(i + 1, 'x'.repeat(300)));
    expect(issueUrl(many).length).toBeLessThan(20000);
  });
});

import { closedIssues, sendNote } from '../src/lib/devNotes';

describe('sending notes to GitHub', () => {
  it('posts one labelled issue per note with the token, and returns its number', async () => {
    let call: { url: string; init: RequestInit } | undefined;
    const f = (async (url: string, init: RequestInit) => { call = { url, init }; return new Response(JSON.stringify({ number: 42 }), { status: 201 }); }) as unknown as typeof fetch;
    expect(await sendNote(note(5, 'Move the grid'), 'tok', f)).toBe(42);
    expect(call!.url).toBe('https://api.github.com/repos/ota-q/lighthouse/issues');
    expect((call!.init.headers as Record<string, string>).Authorization).toBe('Bearer tok');
    const body = JSON.parse(call!.init.body as string);
    expect(body.labels).toEqual(['dev-note']);
    expect(body.title).toBe('Dev note: Move the grid');
    expect(body.body).toContain('### Note 5');
  });
  it('says why when GitHub refuses', async () => {
    const f = (async () => new Response('{}', { status: 401 })) as unknown as typeof fetch;
    await expect(sendNote(note(1, 'x'), 'bad', f)).rejects.toThrow(/token/);
  });
  it('finds which sent notes were closed', async () => {
    const f = (async () => new Response(JSON.stringify([{ number: 3 }, { number: 9 }]), { status: 200 })) as unknown as typeof fetch;
    expect(await closedIssues([3, 4], 't', f)).toEqual([3]);
  });
});
