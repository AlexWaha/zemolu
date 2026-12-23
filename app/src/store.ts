// chrome.storage.local layout:
//   state       { groups, dials, settings }
//   t:<dialId>  tile image (data URL); dial.thumb says what it is: 'capture' screenshot, 'og' og:image,
//               'custom' user image, 'icon' site icon. 'emoji' tiles keep dial.emoji and store no image.
//   bg          uploaded background image (data URL)
//   gb:<groupId> a group's own uploaded background image (data URL)
//   backupMeta  { driveConnected, last, error, errorParams, needsAuth, warning, surplus, surplusKeep, kept, lastFailure, cleanupFailed }
import { type BackupData, normalizeState, type RawState, type State, type Thumbs } from './format.ts';
import { resolveLang, WORKER_STRINGS } from './i18n/lang.ts';

export type BackupMeta = {
  driveConnected?: boolean;
  last?: number;
  /** A `msg.*` key (shown through tMsg with `errorParams`) or foreign text (Chrome, Google), shown as it is. */
  error?: string | null;
  errorParams?: Record<string, string | number>;
  needsAuth?: boolean;
  /** A `msg.*` key, or English prose stored before translations. */
  warning?: string | null;
  /** Drive files beyond the Keep limit that rotation left alone, waiting for the user to delete or keep them. */
  surplus?: string[];
  /** The Keep value `surplus` was computed under: the notice is stale once the setting differs. */
  surplusKeep?: number;
  /** When the last failed backup attempt happened: automatic runs wait an hour after it. */
  lastFailure?: number;
  /** The backup was uploaded but removing old copies failed. */
  cleanupFailed?: boolean;
  /** Drive files the user chose to keep: rotation never removes them. */
  kept?: string[];
};

const local = chrome.storage.local;
export const thumbKey = (id: string) => 't:' + id;

/** A stored or incoming state made valid. A first run names its group in the Zemolu language, the same one the context menu uses (the worker cannot read the page tables). */
export function normalizeStored(state: RawState | null | undefined): State {
  const { defaultGroup, restoredGroup } = WORKER_STRINGS[resolveLang(state?.settings?.language, chrome.i18n.getUILanguage())];
  return normalizeState(state, defaultGroup, restoredGroup);
}

export async function loadState(): Promise<State> {
  const { state } = await local.get<{ state?: RawState }>('state');
  return normalizeStored(state);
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

const groupBgKey = (id: string) => 'gb:' + id;

export async function loadGroupBgs(ids: string[]): Promise<Record<string, string>> {
  const res = await local.get<Record<string, string>>(ids.map(groupBgKey));
  return Object.fromEntries(ids.filter((id) => res[groupBgKey(id)]).map((id) => [id, res[groupBgKey(id)]]));
}

export const setGroupBg = (id: string, dataUrl: string | null) =>
  dataUrl ? local.set({ [groupBgKey(id)]: dataUrl }) : local.remove(groupBgKey(id));

export async function loadMeta(): Promise<BackupMeta> {
  return (await local.get<{ backupMeta?: BackupMeta }>('backupMeta')).backupMeta || {};
}

export async function patchMeta(patch: BackupMeta): Promise<BackupMeta> {
  const meta = { ...(await loadMeta()), ...patch };
  await local.set({ backupMeta: meta });
  return meta;
}

/**
 * Replace the current board with imported data. This device's previews are kept for tiles
 * that come back with the same look; images in the file (older backups) win. The backup schedule
 * (frequency and number kept) stays what this device has: a restored file does not change it.
 */
export async function replaceAll({ state: incoming, thumbs, bg }: BackupData) {
  const current = await loadState();
  const { backupFrequency, backupKeep } = current.settings;
  const state = { ...incoming, settings: { ...incoming.settings, backupFrequency, backupKeep } };
  const cur = new Map(current.dials.map((d) => [d.id, d.thumb]));
  const keep = new Set(state.dials.filter((d) => cur.has(d.id) && cur.get(d.id) === d.thumb).map((d) => thumbKey(d.id)));
  const all = await local.get(null);
  await local.remove(Object.keys(all).filter((k) => k.startsWith('t:') && !keep.has(k)));
  const items: Record<string, unknown> = { state };
  for (const [id, url] of Object.entries(thumbs || {})) items[thumbKey(id)] = url;
  await local.set(items);
  if (bg) await setBg(bg);
}
