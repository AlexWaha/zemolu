// chrome.storage.local layout:
//   state       { groups, dials, settings }
//   t:<dialId>  tile image (data URL); dial.thumb says what it is: 'capture' screenshot, 'og' og:image,
//               'custom' user image, 'icon' site icon. 'emoji' tiles keep dial.emoji and store no image.
//   bg          uploaded background image (data URL)
//   backupMeta  { driveConnected, last, error, needsAuth, warning }
import { type BackupData, normalizeState, type RawState, type State, type Thumbs } from './format.ts';

export type BackupMeta = {
  driveConnected?: boolean;
  last?: number;
  error?: string | null;
  needsAuth?: boolean;
  warning?: string | null;
};

const local = chrome.storage.local;
export const thumbKey = (id: string) => 't:' + id;

export async function loadState(): Promise<State> {
  const { state } = await local.get<{ state?: RawState }>('state');
  return normalizeState(state);
}

export const saveState = (state: State) => local.set({ state });

export async function loadThumbs(ids: string[]): Promise<Thumbs> {
  const res = await local.get<Record<string, string>>(ids.map(thumbKey));
  return Object.fromEntries(ids.filter((id) => res[thumbKey(id)]).map((id) => [id, res[thumbKey(id)]]));
}

export const setThumb = (id: string, dataUrl: string) => local.set({ [thumbKey(id)]: dataUrl });
export const removeThumb = (id: string) => local.remove(thumbKey(id));

export async function loadBg(): Promise<string | null> {
  return (await local.get<{ bg?: string }>('bg')).bg || null;
}

export const setBg = (dataUrl: string | null) => (dataUrl ? local.set({ bg: dataUrl }) : local.remove('bg'));

export async function loadMeta(): Promise<BackupMeta> {
  return (await local.get<{ backupMeta?: BackupMeta }>('backupMeta')).backupMeta || {};
}

export async function patchMeta(patch: BackupMeta): Promise<BackupMeta> {
  const meta = { ...(await loadMeta()), ...patch };
  await local.set({ backupMeta: meta });
  return meta;
}

/** Everything needed to rebuild the dial board. */
export async function collectAll(): Promise<BackupData> {
  const state = await loadState();
  return { state, thumbs: await loadThumbs(state.dials.map((d) => d.id)), bg: await loadBg() };
}

/** Replace the current board with imported data. */
export async function replaceAll({ state, thumbs, bg }: BackupData) {
  const all = await local.get(null);
  await local.remove(Object.keys(all).filter((k) => k.startsWith('t:')));
  const items: Record<string, unknown> = { state };
  for (const [id, url] of Object.entries(thumbs || {})) items[thumbKey(id)] = url;
  await local.set(items);
  await setBg(bg);
}
