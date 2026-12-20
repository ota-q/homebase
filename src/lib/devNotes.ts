/**
 * Dev mode notes: a comment pinned to a spot in the app, with enough about where it was and what the app
 * was showing for someone (or Claude) to find the spot again and act on it.
 */
export interface DevTarget {
  /** a readable path to the element, e.g. "aside[Furniture panel] › section › button "Save to catalogue"" */
  path: string;
  /** a CSS selector that should find it again */
  selector: string;
  /** the element's own label or text, short */
  label?: string;
  /** where it was on screen, px: left, top, width, height */
  rect: [number, number, number, number];
}

export interface DevContext {
  tab: string;
  panelOpen: boolean;
  view: string;
  viewport: [number, number];
  /** the 3D camera, when the note is on the 3D view */
  camera?: { at: [number, number, number]; looking: [number, number, number] };
  selected?: string;
  build: string;
  url: string;
}

export interface DevNote {
  id: string;
  n: number;
  text: string;
  createdAt: number;
  /** where the tap was, as a fraction of the window (so pins stay put when it is resized) */
  at: [number, number];
  target: DevTarget;
  context: DevContext;
  status: 'open' | 'done';
  /** the GitHub issue it was sent as */
  issue?: number;
}

/** The repository the notes go to as issues. */
export const DEV_REPO = 'ota-q/lighthouse';
export const DEV_LABEL = 'dev-note';

const clip = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + '…' : s);
const own = (el: Element) => (el.getAttribute('aria-label') || el.getAttribute('title') || (el instanceof HTMLElement ? el.innerText : el.textContent) || '').replace(/\s+/g, ' ').trim();

/** One step of a path: tag, id or landmark label, and the element's own words for controls. */
function step(el: Element): string {
  const tag = el.tagName.toLowerCase();
  if (el.id) return `${tag}#${el.id}`;
  const aria = el.getAttribute('aria-label');
  if (aria) return `${tag}[${clip(aria, 40)}]`;
  const cls = [...el.classList].filter((c) => !/^(active|on)$/.test(c))[0];
  return cls ? `${tag}.${cls}` : tag;
}

/** Describe an element so it can be found again: a readable path and a selector. */
export function describe(el: Element): DevTarget {
  const chain: Element[] = [];
  for (let e: Element | null = el; e && e !== document.body && chain.length < 7; e = e.parentElement) chain.unshift(e);
  const words = own(el);
  const path = chain.map(step).join(' › ') + (words && !el.getAttribute('aria-label') ? ` "${clip(words, 60)}"` : '');
  // a selector from the nearest id (or the top), by tags and nth-of-type
  const sel: string[] = [];
  for (let e: Element | null = el; e && e !== document.body; e = e.parentElement) {
    if (e.id) { sel.unshift(`#${CSS.escape(e.id)}`); break; }
    const p = e.parentElement;
    const same = p ? [...p.children].filter((c) => c.tagName === e!.tagName) : [];
    sel.unshift(e.tagName.toLowerCase() + (same.length > 1 ? `:nth-of-type(${same.indexOf(e) + 1})` : ''));
  }
  const r = el.getBoundingClientRect();
  return { path, selector: sel.join(' > '), label: words ? clip(words, 80) : undefined, rect: [r.left, r.top, r.width, r.height].map(Math.round) as DevTarget['rect'] };
}

const fmt = (v: number[]) => v.map((x) => +x.toFixed(2)).join(', ');

/** One note as Markdown, for an issue or for pasting into a chat. */
export function noteMarkdown(n: DevNote): string {
  const c = n.context;
  return [
    `### Note ${n.n}${n.status === 'done' ? ' (done)' : ''}`,
    '',
    n.text.trim(),
    '',
    `- **Where**: \`${n.target.path}\``,
    `- **Selector**: \`${n.target.selector}\``,
    `- **Spot**: ${Math.round(n.at[0] * 100)}% across, ${Math.round(n.at[1] * 100)}% down a ${c.viewport[0]}×${c.viewport[1]} window`,
    `- **App**: tab ${c.tab}${c.panelOpen ? ' (panel open)' : ''}, view ${c.view}${c.selected ? `, selected ${c.selected}` : ''}`,
    ...(c.camera ? [`- **Camera**: at (${fmt(c.camera.at)}), looking (${fmt(c.camera.looking)})`] : []),
    `- **Build**: ${c.build} · ${new Date(n.createdAt).toISOString()}`,
  ].join('\n');
}

export function notesMarkdown(notes: DevNote[]): string {
  return [`## Dev notes (${notes.length})`, '', ...notes.map((n) => noteMarkdown(n) + '\n')].join('\n');
}

/** A link that opens a new GitHub issue with these notes filled in (nothing is sent until it's submitted there). */
export function issueUrl(notes: DevNote[]): string {
  const title = notes.length === 1 ? `Dev note: ${clip(notes[0].text.replace(/\s+/g, ' ').trim(), 70)}` : `Dev notes (${notes.length})`;
  let body = notes.length === 1 ? noteMarkdown(notes[0]) : notesMarkdown(notes);
  // keep the link a size browsers and GitHub accept
  if (body.length > 6000) body = body.slice(0, 5900) + '\n\n… (cut short: copy the rest from the app)';
  const q = new URLSearchParams({ title, body, labels: DEV_LABEL });
  return `https://github.com/${DEV_REPO}/issues/new?${q.toString()}`;
}

// ---- sending straight to GitHub, with the owner's own token (kept in this browser only)

const TOKEN_KEY = 'rp-github-token';
export const getGithubToken = () => (typeof localStorage === 'undefined' ? '' : localStorage.getItem(TOKEN_KEY) ?? '');
export const setGithubToken = (t: string) => (t.trim() ? localStorage.setItem(TOKEN_KEY, t.trim()) : localStorage.removeItem(TOKEN_KEY));

/** Post a note as its own issue, labelled for Claude to find. Returns the issue number. */
export async function sendNote(note: DevNote, token: string, fetcher: typeof fetch = fetch): Promise<number> {
  const title = `Dev note: ${clip(note.text.replace(/\s+/g, ' ').trim(), 70)}`;
  const res = await fetcher(`https://api.github.com/repos/${DEV_REPO}/issues`, {
    method: 'POST',
    headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${token}`, 'X-GitHub-Api-Version': '2022-11-28', 'Content-Type': 'application/json' },
    body: JSON.stringify({ title, body: noteMarkdown(note), labels: [DEV_LABEL] }),
  });
  if (!res.ok) {
    const why = res.status === 401 ? 'GitHub did not accept the token' : res.status === 403 || res.status === 404 ? 'the token cannot write issues in ' + DEV_REPO : `GitHub said ${res.status}`;
    throw new Error(why);
  }
  return ((await res.json()) as { number: number }).number;
}

/** Which of these issues are closed on GitHub (so their notes are done). */
export async function closedIssues(numbers: number[], token: string, fetcher: typeof fetch = fetch): Promise<number[]> {
  if (!numbers.length) return [];
  const res = await fetcher(`https://api.github.com/repos/${DEV_REPO}/issues?labels=${DEV_LABEL}&state=closed&per_page=100`, {
    headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${token}`, 'X-GitHub-Api-Version': '2022-11-28' },
  });
  if (!res.ok) return [];
  const closed = new Set(((await res.json()) as { number: number }[]).map((x) => x.number));
  return numbers.filter((n) => closed.has(n));
}

export const issueLink = (n: number) => `https://github.com/${DEV_REPO}/issues/${n}`;
