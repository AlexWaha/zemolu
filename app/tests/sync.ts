// node tests/sync.ts - browser sync between two simulated devices sharing one chrome.storage.sync
import assert from 'node:assert/strict';

type Data = Record<string, any>;
type Keys = string | string[] | null;

function area() {
  let data: Data = {};
  return {
    data: () => data,
    reset: () => (data = {}),
    async get(keys: Keys) {
      if (keys == null) return structuredClone(data);
      const list = typeof keys === 'string' ? [keys] : keys;
      return Object.fromEntries(list.filter((k) => k in data).map((k) => [k, structuredClone(data[k])]));
    },
    async set(items: Data) { Object.assign(data, structuredClone(items)); },
    async remove(keys: string | string[]) { for (const k of typeof keys === 'string' ? [keys] : keys) delete data[k]; },
  };
}

const devices = { a: area(), b: area() };
let current: 'a' | 'b' = 'a';
const use = (d: 'a' | 'b') => (current = d);
// store.js and sync.js grab chrome.storage.local once, so route it to the active device.
const local = {
  get: (keys: Keys) => devices[current].get(keys),
  set: (items: Data) => devices[current].set(items),
  remove: (keys: string | string[]) => devices[current].remove(keys),
};
const syncArea = area();
(globalThis as any).chrome = { storage: { local, sync: syncArea } };

const { emptyState, uid } = await import('../src/format.ts');
const store = await import('../src/store.ts');
const sync = await import('../src/sync.ts');

// Device A builds a board and pushes it
use('a');
const s = emptyState();
const work = { id: uid(), title: 'Работа' };
s.groups.push(work);
for (let i = 0; i < 120; i++) {
  s.dials.push({ id: uid(), groupId: i % 2 ? work.id : s.groups[0].id, title: 'Сайт ' + i, url: `https://site${i}.example/путь`, visits: i, createdAt: 1 });
}
s.dials[0].thumb = 'capture';
await store.saveState(s);
await store.setThumb(s.dials[0].id, 'data:image/jpeg;base64,AAAA');
await sync.push();
const meta = syncArea.data()['sd:meta'];
assert.ok(meta.chunks >= 2, 'board split into several items');
assert.equal((await local.get('syncMeta')).syncMeta.error, null);

// Pushing an unchanged board writes nothing
const at = meta.at;
await sync.push();
assert.equal(syncArea.data()['sd:meta'].at, at);

// Device B is a fresh install: board comes back from sync
use('b');
assert.equal(await sync.restoreIfEmpty(), true);
let b = await store.loadState();
assert.equal(b.dials.length, 120);
assert.equal(b.groups[1].title, 'Работа');
assert.equal(await sync.restoreIfEmpty(), false, 'never overwrites an existing board');

// Device B takes its own preview and renames a tile; A pulls without losing its own preview
await store.setThumb(b.dials[5].id, 'data:image/jpeg;base64,BBBB');
b.dials[5].thumb = 'capture';
b.dials[0].title = 'Renamed on B';
b.dials.splice(1, 1); // and deletes one tile
await store.saveState(b);
await sync.push();

use('a');
await sync.pull();
const a = await store.loadState();
assert.equal(a.dials.length, 119);
assert.equal(a.dials[0].title, 'Renamed on B');
assert.equal(a.dials[0].thumb, 'capture', "A keeps its own preview flag");
assert.ok((await store.loadThumbs([a.dials[0].id]))[a.dials[0].id], "A keeps its own preview image");
assert.equal(a.settings.lastGroup, s.settings.lastGroup, 'active group stays per device');

// A pulling its own last write is a no-op, and A pushing the pulled board writes nothing
const before = syncArea.data()['sd:meta'].at;
await sync.push();
assert.equal(syncArea.data()['sd:meta'].at, before, 'pulled board is not echoed back');

// Shrinking the board removes stale chunks
a.dials = a.dials.slice(0, 3);
await store.saveState(a);
await sync.push();
const m2 = syncArea.data()['sd:meta'];
assert.equal(m2.chunks, 1);
assert.equal(Object.keys(syncArea.data()).filter((k) => k.startsWith('sd:') && k !== 'sd:meta').length, 1);

// Half-arrived data (missing chunk) is ignored
use('b');
delete syncArea.data()['sd:0'];
await sync.pull();
assert.equal((await store.loadState()).dials.length, 119, 'incomplete remote data not applied');

console.log('sync tests passed');
