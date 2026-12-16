// Mirror of the board (no images) in chrome.storage.sync: survives reinstall, follows the browser account.
// Layout in sync: 'sd:meta' = { chunks, length, device, at }, 'sd:0'..'sd:N' = pieces of the JSON.
// Local 'syncMeta' = { lastJson, last, bytes, error }.
import { chunksSize, compactForSync, type RawState, SYNC_QUOTA, toChunks, uid } from './format.ts';
import { loadState, loadThumbs, normalizeStored, saveState, thumbKey } from './store.ts';

type SyncMeta = { lastJson?: string; chosen?: boolean; last?: number; bytes?: number; error?: string | null };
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

/** The JSON of the remote board, or null while a chunk is missing or the joined length differs from the meta. */
function joinChunks(all: Record<string, unknown>, meta: RemoteMeta): string | null {
  let json = '';
  for (let i = 0; i < meta.chunks; i++) {
    if (typeof all['sd:' + i] !== 'string') return null; // still arriving from another device
    json += all['sd:' + i];
  }
  return json.length === meta.length ? json : null;
}

async function readRemote() {
  const all = await sync.get(null);
  const meta = all['sd:meta'] as RemoteMeta | undefined;
  if (!meta) return null;
  const json = joinChunks(all, meta);
  return json === null ? null : { meta, json };
}

/** How long another device's board may keep arriving before the page calls it incomplete. */
export const INCOMPLETE_AFTER = 5 * 60 * 1000;

/**
 * Another device's board that is missing chunks. `wait` is how long until it counts as incomplete (0 = incomplete now),
 * capped so a far-future clock of the other device cannot produce a huge timer. Null when there is nothing to report.
 */
export function remoteIncomplete(all: Record<string, unknown>, me: string, now = Date.now()): { at: number; wait: number } | null {
  const meta = all['sd:meta'] as RemoteMeta | undefined;
  if (!meta || meta.device === me || joinChunks(all, meta) !== null) return null;
  return { at: meta.at, wait: Math.min(Math.max(meta.at + INCOMPLETE_AFTER - now, 0), INCOMPLETE_AFTER) };
}

/**
 * A device that has never applied any board (no lastJson) does not push over another device's board, complete or still
 * arriving: pull or a restore applies it first. `force` (rewrite every chunk even when the board is unchanged) is
 * stricter: it also skips when the other device's board is not the one this device last applied, and never uploads a
 * default board made by an install with no state. `userChose` is the user's explicit import or restore: this board
 * replaces the remote one. It is recorded as `chosen` before uploading and stays until an upload succeeds, so a failed
 * upload is retried by later plain pushes and pull does not replace the board meanwhile.
 */
export async function push(force = false, userChose = false) {
  if (force && !(await local.get('state')).state) return;
  if (userChose) await setSyncMeta({ chosen: true });
  const meta = (await sync.get<{ 'sd:meta'?: RemoteMeta }>('sd:meta'))['sd:meta'];
  if (!userChose && meta && meta.device !== (await deviceId())) {
    const { lastJson, chosen } = await syncMeta();
    if (!lastJson && !chosen) return;
    if (force) {
      const remote = await readRemote();
      if (!remote || remote.json !== lastJson) return;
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
  await setSyncMeta({ lastJson: json, chosen: false, last: Date.now(), bytes, error: null });
}

/** Apply a board saved by another device; keep this device's previews and active group. */
export async function pull() {
  const remote = await readRemote();
  if (!remote || remote.meta.device === (await deviceId())) return;
  const { lastJson, chosen } = await syncMeta();
  if (chosen || remote.json === lastJson) return; // the user's imported board wins until it is uploaded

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
  await setSyncMeta({ lastJson: remote.json, last: Date.now(), bytes: chunksSize(toChunks(remote.json)), error: null });
  await saveState(incoming);
}

/** After a fresh install: bring the board back from browser sync. */
export async function restoreIfEmpty() {
  if ((await local.get('state')).state) return false;
  const remote = await readRemote();
  if (!remote) return false;
  await setSyncMeta({ lastJson: remote.json, last: Date.now(), bytes: chunksSize(toChunks(remote.json)), error: null });
  await saveState(parseState(remote.json));
  return true;
}
