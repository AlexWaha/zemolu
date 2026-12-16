// node tests/install.ts - worker onInstalled: an update re-uploads the board to browser sync (smaller chunks), an install never pushes
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

// site.ts reads Vite's import.meta.env, which plain Node does not have
registerHooks({
  load(url, context, next) {
    const loaded = next(url, context);
    return url.endsWith('/site.ts') ? { ...loaded, source: String(loaded.source).replace('import.meta.env.DEV', 'false') } : loaded;
  },
});

type Data = Record<string, any>;
const area = (writes: string[][] = []) => {
  const data: Data = {};
  const keysOf = (keys: string | string[] | null) => (keys == null ? Object.keys(data) : typeof keys === 'string' ? [keys] : keys);
  return {
    data,
    writes,
    async get(keys: string | string[] | null) { return Object.fromEntries(keysOf(keys).filter((k) => k in data).map((k) => [k, structuredClone(data[k])])); },
    async set(items: Data) { writes.push(Object.keys(items)); Object.assign(data, structuredClone(items)); },
    async remove(keys: string | string[]) { for (const k of keysOf(keys)) delete data[k]; },
  };
};
const local = area();
const syncArea = area();
let onInstalled: (d: { reason: string; previousVersion?: string }) => Promise<void> = async () => {};
const noop = { addListener() {} };
(globalThis as any).chrome = {
  i18n: { getUILanguage: () => 'en-US' },
  storage: { local, sync: syncArea, onChanged: noop },
  runtime: { onInstalled: { addListener: (f: typeof onInstalled) => (onInstalled = f) }, onStartup: noop, onMessage: noop },
  alarms: { get: async () => ({ periodInMinutes: 15 }), create() {}, onAlarm: noop },
  tabs: { onUpdated: noop },
  action: { onClicked: noop },
  contextMenus: { async removeAll() {}, create() {}, onClicked: noop },
};
console.warn = () => {};

const { emptyState, uid } = await import('../src/format.ts');
await import('../src/background.ts');
const store = await import('../src/store.ts');

// Wait for the fire-and-forget push the listener starts
const settle = async () => {
  for (let i = 0; i < 20; i++) await new Promise((r) => setImmediate(r));
};
const reset = () => {
  for (const a of [local, syncArea]) {
    for (const k of Object.keys(a.data)) delete a.data[k];
    a.writes.length = 0;
  }
};
const board = () => {
  const s = emptyState();
  for (let i = 0; i < 80; i++) s.dials.push({ id: uid(), groupId: s.groups[0].id, title: 'Сайт ' + i, url: `https://site${i}.example/путь`, visits: 0, createdAt: 1 });
  return s;
};
const chunkKeys = () => Object.keys(syncArea.data).filter((k) => /^sd:\d+$/.test(k));

// update with a local board: it is uploaded, in chunks of at most 4096 bytes
await store.saveState(board());
await onInstalled({ reason: 'update', previousVersion: '0.11.1' });
await settle();
assert.ok(syncArea.data['sd:meta'], 'update uploads the board');
assert.equal(chunkKeys().length, syncArea.data['sd:meta'].chunks);
for (const k of chunkKeys()) assert.ok(k.length + new TextEncoder().encode(JSON.stringify(syncArea.data[k])).length <= 4096, k + ' fits half of the item quota');

// update again with the board unchanged and the old big chunks still in sync: every chunk is rewritten anyway
syncArea.writes.length = 0;
await onInstalled({ reason: 'update', previousVersion: '0.11.1' });
await settle();
assert.equal(syncArea.writes.length, 1, 'update rewrites an unchanged board');
assert.ok(syncArea.writes[0].includes('sd:meta') && syncArea.writes[0].includes('sd:0'));

// update with no local board: nothing is written to sync
reset();
await onInstalled({ reason: 'update', previousVersion: '0.11.1' });
await settle();
assert.deepEqual(syncArea.writes, [], 'update without a local board writes nothing');

// install with no local board and a board in sync: the board is restored, sync stays as it was
reset();
await store.saveState(board());
await onInstalled({ reason: 'update', previousVersion: '0.11.1' });
await settle();
const remote = structuredClone(syncArea.data);
for (const k of Object.keys(local.data)) delete local.data[k];
syncArea.writes.length = 0;
await onInstalled({ reason: 'install' });
await settle();
assert.deepEqual(syncArea.writes, [], 'install never writes to sync');
assert.deepEqual(syncArea.data, remote, 'the remote board is untouched');
assert.equal((await store.loadState()).dials.length, 80, 'install restores the board from sync');

// update from the current version: the chunks are already small, nothing is re-uploaded
reset();
await store.saveState(board());
await onInstalled({ reason: 'update', previousVersion: '0.11.2' });
await settle();
assert.deepEqual(syncArea.writes, [], 'update from 0.11.2 writes nothing to sync');

// update with no local board and a board in sync that is still arriving (only sd:meta and sd:2): sync is untouched
reset();
syncArea.data['sd:meta'] = { chunks: 4, length: 12000, device: 'another-device', at: 1 };
syncArea.data['sd:2'] = 'x'.repeat(3000);
const arriving = structuredClone(syncArea.data);
await onInstalled({ reason: 'update', previousVersion: '0.11.1' });
await settle();
assert.deepEqual(syncArea.writes, [], 'an incomplete remote is not written over');
assert.deepEqual(syncArea.data, arriving, 'the incomplete remote is untouched');
assert.equal(local.data.state, undefined, 'no default board is created locally');

// update with no local board and a complete board in sync: the board is restored, never replaced by a default one
reset();
await store.saveState(board());
await onInstalled({ reason: 'update', previousVersion: '0.11.1' });
await settle();
const complete = structuredClone(syncArea.data);
const joined = (data: Data) => Array.from({ length: data['sd:meta'].chunks }, (_, i) => data['sd:' + i]).join('');
for (const k of Object.keys(local.data)) delete local.data[k];
await onInstalled({ reason: 'update', previousVersion: '0.11.1' });
await settle();
assert.equal((await store.loadState()).dials.length, 80, 'update restores the board from sync');
assert.equal(joined(syncArea.data), joined(complete), 'the remote board content is unchanged');
assert.equal(JSON.parse(joined(syncArea.data)).dials.length, 80, 'no default board in sync');

// install with nothing anywhere: no push of an empty board
reset();
await onInstalled({ reason: 'install' });
await settle();
assert.deepEqual(syncArea.writes, [], 'a fresh install with an empty sync writes nothing');

console.log('install tests passed');
// background.ts armed its sync push timer on state changes; the process has nothing else to wait for
process.exit(0);
