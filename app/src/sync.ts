// Mirror of the board (no images) in chrome.storage.sync: survives reinstall, follows the browser account.
// Layout in sync: 'sd:meta' = { chunks, length, device, at }, 'sd:0'..'sd:N' = pieces of the JSON.
// Local 'syncMeta' = { lastJson, last, bytes, error }.
import { chunksSize, compactForSync, type RawState, SYNC_QUOTA, toChunks, uid } from './format.ts';
import { loadState, loadThumbs, normalizeStored, saveState, thumbKey } from './store.ts';

type SyncMeta = { lastJson?: string; last?: number; bytes?: number; error?: string | null };
type RemoteMeta = { chunks: number; length: number; device: string; at: number };

const local = chrome.storage.local;
const sync = chrome.storage.sync;
const parseState = (json: string) => normalizeStored(JSON.parse(json) as RawState);

async function deviceId(): Promise<string> {
  let { deviceId } = await local.get<{ deviceId?: string }>('deviceId');
  if (!deviceId) await local.set({ deviceId: (deviceId = uid()) });
  return deviceId;
}

async function syncMeta(): Promise<SyncMeta> {
  return (await local.get<{ syncMeta?: SyncMeta }>('syncMeta')).syncMeta || {};
}

const setSyncMeta = async (patch: SyncMeta) => local.set({ syncMeta: { ...(await syncMeta()), ...patch } });

async function readRemote() {
  const all = await sync.get(null);
  const meta = all['sd:meta'] as RemoteMeta | undefined;
  if (!meta) return null;
  let json = '';
  for (let i = 0; i < meta.chunks; i++) {
    if (typeof all['sd:' + i] !== 'string') return null; // still arriving from another device
    json += all['sd:' + i];
  }
  return json.length === meta.length ? { meta, json } : null;
}

/**
 * `force` rewrites every chunk even when the board is unchanged. It never uploads a default board made by an
 * install with no state, and never overwrites a board another device saved that was not pulled yet (complete or
 * still arriving). Only the device that wrote the remote meta force-pushes over an incomplete remote.
 */
export async function push(force = false) {
  if (force) {
    if (!(await local.get('state')).state) return;
    const meta = (await sync.get<{ 'sd:meta'?: RemoteMeta }>('sd:meta'))['sd:meta'];
    if (meta && meta.device !== (await deviceId())) {
      const remote = await readRemote();
      if (!remote || remote.json !== (await syncMeta()).lastJson) return;
    }
  }
  const json = JSON.stringify(compactForSync(await loadState()));
  if (!force && json === (await syncMeta()).lastJson) return;

  const chunks = toChunks(json);
  const bytes = chunksSize(chunks);
  if (bytes > SYNC_QUOTA * 0.95) {
    return setSyncMeta({ error: 'msg.syncQuota', bytes });
  }
  const old = (await sync.get<{ 'sd:meta'?: RemoteMeta }>('sd:meta'))['sd:meta'];
  const items: Record<string, unknown> = { 'sd:meta': { chunks: chunks.length, length: json.length, device: await deviceId(), at: Date.now() } };
  chunks.forEach((c, i) => (items['sd:' + i] = c));
  try {
    await sync.set(items);
    const stale = [];
    for (let i = chunks.length; i < (old?.chunks || 0); i++) stale.push('sd:' + i);
    if (stale.length) await sync.remove(stale);
  } catch (e) {
    return setSyncMeta({ error: (e as Error).message });
  }
  await setSyncMeta({ lastJson: json, last: Date.now(), bytes, error: null });
}

/** Apply a board saved by another device; keep this device's previews and active group. */
export async function pull() {
  const remote = await readRemote();
  if (!remote || remote.meta.device === (await deviceId()) || remote.json === (await syncMeta()).lastJson) return;

  const incoming = parseState(remote.json);
  const current = await loadState();
  const thumbs = await loadThumbs(current.dials.map((d) => d.id));
  const before = new Map(current.dials.map((d) => [d.id, d]));
  for (const d of incoming.dials) {
    const old = before.get(d.id);
    if (old && thumbs[d.id] && !d.thumb && old.thumb !== 'custom') Object.assign(d, { thumb: old.thumb, thumbAt: old.thumbAt });
    else if (old && thumbs[d.id] && old.thumb === 'custom' && !d.image) d.thumb = 'custom';
  }
  incoming.settings.lastGroup = current.settings.lastGroup;

  const keep = new Set(incoming.dials.map((d) => d.id));
  const orphans = current.dials.filter((d) => !keep.has(d.id)).map((d) => thumbKey(d.id));
  if (orphans.length) await local.remove(orphans);
  await setSyncMeta({ lastJson: remote.json, last: Date.now(), error: null });
  await saveState(incoming);
}

/** After a fresh install: bring the board back from browser sync. */
export async function restoreIfEmpty() {
  if ((await local.get('state')).state) return false;
  const remote = await readRemote();
  if (!remote) return false;
  await setSyncMeta({ lastJson: remote.json, last: Date.now(), error: null });
  await saveState(parseState(remote.json));
  return true;
}
