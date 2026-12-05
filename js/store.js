// chrome.storage.local layout:
//   state       { groups, dials, settings }
//   t:<dialId>  preview image (data URL), dial.thumb says where it came from: 'capture' | 'custom'
//   bg          uploaded background image (data URL)
//   backupMeta  { driveConnected, last, error, needsAuth, warning }
import { normalizeState } from './format.js';

const local = chrome.storage.local;
export const thumbKey = (id) => 't:' + id;

export async function loadState() {
  const { state } = await local.get('state');
  return normalizeState(state);
}

export const saveState = (state) => local.set({ state });

export async function loadThumbs(ids) {
  const res = await local.get(ids.map(thumbKey));
  return Object.fromEntries(ids.filter((id) => res[thumbKey(id)]).map((id) => [id, res[thumbKey(id)]]));
}

export const setThumb = (id, dataUrl) => local.set({ [thumbKey(id)]: dataUrl });
export const removeThumb = (id) => local.remove(thumbKey(id));

export async function loadBg() {
  return (await local.get('bg')).bg || null;
}

export const setBg = (dataUrl) => (dataUrl ? local.set({ bg: dataUrl }) : local.remove('bg'));

export async function loadMeta() {
  return (await local.get('backupMeta')).backupMeta || {};
}

export async function patchMeta(patch) {
  const meta = { ...(await loadMeta()), ...patch };
  await local.set({ backupMeta: meta });
  return meta;
}

/** Everything needed to rebuild the dial board. */
export async function collectAll() {
  const state = await loadState();
  return { state, thumbs: await loadThumbs(state.dials.map((d) => d.id)), bg: await loadBg() };
}

/** Replace the current board with imported data. */
export async function replaceAll({ state, thumbs, bg }) {
  const all = await local.get(null);
  await local.remove(Object.keys(all).filter((k) => k.startsWith('t:')));
  const items = { state };
  for (const [id, url] of Object.entries(thumbs || {})) items[thumbKey(id)] = url;
  await local.set(items);
  await setBg(bg);
}
