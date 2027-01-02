import type { FurnitureType } from './furniture';
import { DEV_REPO, getGithubToken } from './devNotes';
import { bytesToBase64, toBase64 } from './shareHouse';

/**
 * Your own 3D models, kept in a private GitHub repository of yours rather than only in one browser: every browser
 * holding your GitHub token sees them in its catalogue, can add to them and take them away. Without the token
 * nothing is read or shown, and the repository being private, nobody else can see them.
 *
 * The repository holds `library.json` (what each model is: its name, size, picture, how it lights up) and the
 * models as `models/<id>.glb`.
 */
const REPO_KEY = 'rp-library-repo';
export const INDEX_PATH = 'library.json';
export const LIBRARY_FORMAT = 'homebase-model-library';
export const modelPath = (blobId: string) => `models/${blobId}.glb`;

/** The repository the library lives in: as set, else "<your account>/homebase-library". */
export const defaultLibraryRepo = () => `${DEV_REPO.split('/')[0]}/homebase-library`;
export const libraryRepo = () => (typeof localStorage === 'undefined' ? '' : localStorage.getItem(REPO_KEY)) || defaultLibraryRepo();
export const setLibraryRepo = (r: string) => (r.trim() && r.trim() !== defaultLibraryRepo() ? localStorage.setItem(REPO_KEY, r.trim()) : localStorage.removeItem(REPO_KEY));

/** A model in the library: its catalogue entry (without its id) and its file's id. */
export type LibraryModel = Omit<FurnitureType, 'id' | 'builtIn' | 'library'> & { blob: string; addedAt: number };

export interface LibraryIndex { models: LibraryModel[]; sha?: string }

const api = (repo: string, path: string) => `https://api.github.com/repos/${repo}/contents/${path}`;
const headers = (token: string, raw = false) => ({ Authorization: `Bearer ${token}`, Accept: raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' });

/** Why GitHub said no, in words. */
function why(status: number, repo: string): string {
  if (status === 401) return 'GitHub did not accept the token.';
  if (status === 403 || status === 404) return `The token can't reach ${repo}: make the repository (private) and give the token Contents: Read and write on it.`;
  if (status === 413 || status === 422) return 'That model is too big for GitHub to take (over 100 MB).';
  return `GitHub said ${status}.`;
}

/** Is there a token to reach the library with? (Only the owner's browsers have one.) */
export const canUseLibrary = () => !!getGithubToken();

/** The library's list, and the id GitHub needs to replace it. Empty (no sha) if the repository has none yet. */
export async function fetchIndex(token = getGithubToken(), repo = libraryRepo(), fetcher: typeof fetch = fetch): Promise<LibraryIndex> {
  const res = await fetcher(api(repo, INDEX_PATH), { headers: headers(token), cache: 'no-store' });
  if (res.status === 404) {
    // no list yet, or no repository: tell the two apart
    const r = await fetcher(`https://api.github.com/repos/${repo}`, { headers: headers(token) });
    if (!r.ok) throw new Error(why(r.status, repo));
    return { models: [] };
  }
  if (!res.ok) throw new Error(why(res.status, repo));
  const out = (await res.json()) as { sha: string; content?: string; encoding?: string };
  const text = out.content ? new TextDecoder().decode(Uint8Array.from(atob(out.content.replace(/\s/g, '')), (c) => c.charCodeAt(0))) : '{}';
  const data = JSON.parse(text) as { format?: string; models?: LibraryModel[] };
  return { models: data.format === LIBRARY_FORMAT && Array.isArray(data.models) ? data.models : [], sha: out.sha };
}

async function putIndex(models: LibraryModel[], sha: string | undefined, message: string, token: string, repo: string, fetcher: typeof fetch) {
  const res = await fetcher(api(repo, INDEX_PATH), {
    method: 'PUT',
    headers: { ...headers(token), 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, content: toBase64(JSON.stringify({ format: LIBRARY_FORMAT, version: 1, models }, null, 1)), ...(sha ? { sha } : {}) }),
  });
  if (!res.ok) throw new Error(why(res.status, repo));
}

/** Put a model in the library: its file, then its line in the list. */
export async function addToLibrary(model: LibraryModel, data: ArrayBuffer, token = getGithubToken(), repo = libraryRepo(), fetcher: typeof fetch = fetch): Promise<void> {
  const file = await fetcher(api(repo, modelPath(model.blob)), {
    method: 'PUT',
    headers: { ...headers(token), 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: `Add ${model.name} to the model library`, content: bytesToBase64(new Uint8Array(data)) }),
  });
  // already there (sent before): fine
  if (!file.ok && file.status !== 422) throw new Error(why(file.status, repo));
  const idx = await fetchIndex(token, repo, fetcher);
  await putIndex([...idx.models.filter((m) => m.blob !== model.blob), model], idx.sha, `Add ${model.name} to the model library`, token, repo, fetcher);
}

/** Take a model out of the library: its line in the list, then its file. */
export async function removeFromLibrary(blob: string, token = getGithubToken(), repo = libraryRepo(), fetcher: typeof fetch = fetch): Promise<void> {
  const idx = await fetchIndex(token, repo, fetcher), gone = idx.models.find((m) => m.blob === blob);
  if (gone) await putIndex(idx.models.filter((m) => m.blob !== blob), idx.sha, `Remove ${gone.name} from the model library`, token, repo, fetcher);
  const meta = await fetcher(api(repo, modelPath(blob)), { headers: headers(token) });
  if (!meta.ok) return;
  const { sha } = (await meta.json()) as { sha: string };
  const res = await fetcher(api(repo, modelPath(blob)), {
    method: 'DELETE',
    headers: { ...headers(token), 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: `Remove ${gone?.name ?? 'a model'} from the model library`, sha }),
  });
  if (!res.ok && res.status !== 404) throw new Error(why(res.status, repo));
}

/** A model's file from the library (for a browser that hasn't got it yet). */
export async function downloadModel(blob: string, token = getGithubToken(), repo = libraryRepo(), fetcher: typeof fetch = fetch): Promise<ArrayBuffer> {
  const res = await fetcher(api(repo, modelPath(blob)), { headers: headers(token, true) });
  if (!res.ok) throw new Error(why(res.status, repo));
  return res.arrayBuffer();
}

/** Make the library's repository, private, in your own account (a token allowed to make repositories can). */
export async function createLibraryRepo(token = getGithubToken(), repo = libraryRepo(), fetcher: typeof fetch = fetch): Promise<void> {
  const res = await fetcher('https://api.github.com/user/repos', {
    method: 'POST',
    headers: { ...headers(token), 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: repo.split('/')[1], private: true, auto_init: true, description: 'Homebase: my own 3D models (private)' }),
  });
  if (!res.ok) throw new Error(res.status === 403 || res.status === 404 ? `This token can't make repositories. Make a private repository called ${repo.split('/')[1]} on GitHub, then give the token Contents: Read and write on it.` : res.status === 422 ? `${repo} is already there.` : `GitHub said ${res.status}.`);
}

/** A catalogue entry for a library model (its id is its file's, so the same model is one entry everywhere). */
export function entryOf(m: LibraryModel): FurnitureType {
  const { blob, addedAt: _a, ...rest } = m;
  return { ...rest, id: 'lib:' + blob, ikea: 'own:' + blob, library: true };
}

/** A catalogue entry as a library model. */
export function modelOf(t: Omit<FurnitureType, 'id' | 'builtIn'>, blob: string): LibraryModel {
  const { library: _l, ...rest } = t;
  return { ...rest, ikea: undefined, blob, addedAt: Date.now() } as LibraryModel;
}
