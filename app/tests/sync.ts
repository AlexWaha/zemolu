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
// The browser UI language is a hyphen tag, as chrome.i18n.getUILanguage() returns it; a test may change it.
let uiLanguage = 'en-US';
(globalThis as any).chrome = { storage: { local, sync: syncArea }, i18n: { getUILanguage: () => uiLanguage } };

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

// A forced push rewrites every chunk of an unchanged board (an update re-uploads the board in smaller chunks)
syncArea.data()['sd:0'] = 'damaged';
await sync.push();
assert.equal(syncArea.data()['sd:0'], 'damaged', 'unchanged board: normal push writes nothing');
await sync.push(true);
assert.notEqual(syncArea.data()['sd:0'], 'damaged', 'forced push rewrites the chunks');
assert.equal(syncArea.data()['sd:meta'].chunks, meta.chunks);

// A forced push does not overwrite a complete board that another device saved and this one has not pulled yet
{
  const { toChunks } = await import('../src/format.ts');
  const saved = structuredClone(syncArea.data());
  const other = JSON.parse(Array.from({ length: saved['sd:meta'].chunks }, (_, i) => saved['sd:' + i]).join(''));
  other.dials.length = 5;
  const otherJson = JSON.stringify(other);
  const otherChunks = toChunks(otherJson);
  const writeOther = () => {
    const data = syncArea.data();
    for (const k of Object.keys(data)) delete data[k];
    data['sd:meta'] = { chunks: otherChunks.length, length: otherJson.length, device: 'another-device', at: 1 };
    otherChunks.forEach((c, i) => (data['sd:' + i] = c));
  };
  writeOther();
  const untouched = structuredClone(syncArea.data());
  await sync.push(true);
  assert.deepEqual(syncArea.data(), untouched, 'forced push leaves a complete board from another device for pull to apply');

  // the same remote of another device but still arriving (a chunk is missing): not overwritten either
  writeOther();
  delete syncArea.data()['sd:' + (otherChunks.length - 1)];
  const arriving = structuredClone(syncArea.data());
  await sync.push(true);
  assert.deepEqual(syncArea.data(), arriving, 'forced push leaves an incomplete remote of another device untouched');

  // an incomplete remote written by this device itself (the damage this fix heals): the forced push rewrites it
  const ownDevice = (await local.get('deviceId')).deviceId;
  writeOther();
  syncArea.data()['sd:meta'].device = ownDevice;
  delete syncArea.data()['sd:' + (otherChunks.length - 1)];
  await sync.push(true);
  const healed = syncArea.data();
  assert.equal(healed['sd:meta'].device, ownDevice);
  assert.equal(
    Array.from({ length: healed['sd:meta'].chunks }, (_, i) => healed['sd:' + i]).join('').length,
    healed['sd:meta'].length,
    'own incomplete remote is rewritten complete',
  );

  // the other device's board was already pulled (it is this device's lastJson): the forced push rewrites it
  writeOther();
  await local.set({ syncMeta: { ...(await local.get('syncMeta')).syncMeta, lastJson: otherJson } });
  await sync.push(true);
  assert.equal(syncArea.data()['sd:meta'].device, (await local.get('deviceId')).deviceId, 'a pulled remote board is not protected');

  // no local board: the forced push writes nothing
  const before = structuredClone(syncArea.data());
  const keep = (await local.get('state')).state;
  await local.remove('state');
  await sync.push(true);
  assert.deepEqual(syncArea.data(), before, 'forced push without a local board writes nothing');
  await local.set({ state: keep });

  // restore the state the next sections expect
  await local.set({ syncMeta: { ...(await local.get('syncMeta')).syncMeta, lastJson: undefined } });
  await sync.push(true);
}

// A plain push never overwrites another device's board this device has not applied (task-0038)
{
  const { toChunks } = await import('../src/format.ts');
  const saved = structuredClone(syncArea.data());
  const remoteJson = Array.from({ length: saved['sd:meta'].chunks }, (_, i) => saved['sd:' + i]).join('');
  const remoteChunks = toChunks(remoteJson);
  const writeRemote = (device: string, missingLast = false) => {
    const data = syncArea.data();
    for (const k of Object.keys(data)) delete data[k];
    data['sd:meta'] = { chunks: remoteChunks.length, length: remoteJson.length, device, at: 1 };
    remoteChunks.forEach((c, i) => (data['sd:' + i] = c));
    if (missingLast) delete data['sd:' + (remoteChunks.length - 1)];
    return structuredClone(data);
  };

  // fresh device: it never applied a board, the page saved a default one; a complete remote of another device is not overwritten
  use('b');
  await store.saveState(emptyState());
  let untouched = writeRemote('another-device');
  await sync.push();
  assert.deepEqual(syncArea.data(), untouched, 'fresh device, complete foreign remote: nothing written');

  // the same device after its first edit
  const edited = emptyState();
  edited.dials.push({ id: uid(), groupId: edited.groups[0].id, title: 'First edit', url: 'https://first.example', visits: 0, createdAt: 1 });
  await store.saveState(edited);
  await sync.push();
  assert.deepEqual(syncArea.data(), untouched, 'fresh device after its first edit: nothing written');

  // remote still arriving (a chunk is missing)
  untouched = writeRemote('another-device', true);
  await sync.push();
  assert.deepEqual(syncArea.data(), untouched, 'fresh device, incomplete foreign remote: nothing written');
  assert.equal((await local.get('syncMeta')).syncMeta, undefined, 'a skipped push records neither an error nor a lastJson');

  // the device applied the remote (pull sets lastJson): the next edit is pushed
  writeRemote('another-device');
  await sync.pull();
  const applied = await store.loadState();
  applied.dials[0].title = 'Edited after pull';
  await store.saveState(applied);
  await sync.push();
  assert.equal(syncArea.data()['sd:meta'].device, (await local.get('deviceId')).deviceId, 'applied remote: the edit is pushed');

  // a device that already synced pushes even when the remote changed since (the guard only protects a device that never applied a board)
  const syncedJson = (await local.get('syncMeta')).syncMeta.lastJson;
  writeRemote('another-device', true);
  applied.dials[0].title = 'Edited over a changed remote';
  await store.saveState(applied);
  await sync.push();
  assert.equal(syncArea.data()['sd:meta'].device, (await local.get('deviceId')).deviceId, 'synced device, changed remote: the edit is pushed');
  assert.notEqual((await local.get('syncMeta')).syncMeta.lastJson, syncedJson);

  // the board equals lastJson and the remote is another device's: a plain push is a no-op, the explicit push replaces the remote
  writeRemote('another-device');
  const ownJson = (await local.get('syncMeta')).syncMeta.lastJson;
  await sync.push();
  assert.equal(syncArea.data()['sd:meta'].device, 'another-device', 'unchanged board: plain push writes nothing');
  await sync.push(true, true);
  const replaced = syncArea.data();
  assert.equal(replaced['sd:meta'].device, (await local.get('deviceId')).deviceId, 'explicit push over a foreign remote writes our sd:meta');
  assert.equal(Array.from({ length: replaced['sd:meta'].chunks }, (_, i) => replaced['sd:' + i]).join(''), ownJson, 'the remote now holds our board');

  // the remote was written by this device itself, even incomplete: pushing is allowed
  writeRemote((await local.get('deviceId')).deviceId, true);
  applied.dials[0].title = 'Edited again';
  await store.saveState(applied);
  await sync.push();
  const own = syncArea.data();
  assert.equal(Array.from({ length: own['sd:meta'].chunks }, (_, i) => own['sd:' + i]).join('').length, own['sd:meta'].length, 'own incomplete remote is healed by a plain push');

  // an explicit import or restore replaces a foreign remote, complete or incomplete, and the board is written under this device
  for (const missingLast of [false, true]) {
    writeRemote('another-device', missingLast);
    await store.replaceAll({ state: edited, thumbs: {}, bg: null });
    await sync.push(true, true);
    const mine = syncArea.data();
    assert.equal(mine['sd:meta'].device, (await local.get('deviceId')).deviceId, 'the explicit push writes our sd:meta');
    assert.equal(
      JSON.parse(Array.from({ length: mine['sd:meta'].chunks }, (_, i) => mine['sd:' + i]).join('')).dials[0].title,
      'First edit',
      'the imported board is what browser sync holds',
    );
  }

  // the upload of an imported board fails: the choice survives, pull keeps the board, the next plain push uploads it and clears the choice
  devices.b.reset();
  await store.replaceAll({ state: edited, thumbs: {}, bg: null });
  writeRemote('another-device');
  const realSet = syncArea.set;
  syncArea.set = async () => {
    syncArea.set = realSet;
    throw new Error('sync write failed');
  };
  await sync.push(true, true);
  let chosenMeta = (await local.get('syncMeta')).syncMeta;
  assert.equal(chosenMeta.chosen, true, 'failed upload: the user choice is kept');
  assert.equal(chosenMeta.error, 'sync write failed');
  await sync.pull();
  assert.equal((await store.loadState()).dials[0].title, 'First edit', 'pull does not replace the chosen board');
  await sync.push();
  const uploaded = syncArea.data();
  assert.equal(uploaded['sd:meta'].device, (await local.get('deviceId')).deviceId, 'the next plain push uploads the chosen board');
  chosenMeta = (await local.get('syncMeta')).syncMeta;
  assert.equal(chosenMeta.chosen, false, 'a successful upload clears the choice');
  assert.equal(chosenMeta.error, null);

  // leave device b as a fresh install for the next sections and put the shared area back
  devices.b.reset();
  use('a');
  const data = syncArea.data();
  for (const k of Object.keys(data)) delete data[k];
  Object.assign(data, saved);
}

// An older version reads the new chunks: it needs only sd:meta and sd:0..N-1 as strings, joined to meta.length
{
  const all = syncArea.data();
  let joined = '';
  for (let i = 0; i < all['sd:meta'].chunks; i++) {
    assert.equal(typeof all['sd:' + i], 'string');
    assert.ok(('sd:' + i).length + new TextEncoder().encode(JSON.stringify(all['sd:' + i])).length <= 4096, 'sd:' + i + ' within half of the item quota');
    joined += all['sd:' + i];
  }
  assert.equal(joined.length, all['sd:meta'].length);
  assert.equal(JSON.parse(joined).dials.length, 120);
}

// The board shrinks: keys above the new chunk count are removed; it grows back: they are written again
{
  const full = await store.loadState();
  const chunkKeys = () => Object.keys(syncArea.data()).filter((k) => /^sd:\d+$/.test(k));
  const before = syncArea.data()['sd:meta'].chunks;
  const small = structuredClone(full);
  small.dials.length = 10;
  await store.saveState(small);
  await sync.push();
  const after = syncArea.data()['sd:meta'].chunks;
  assert.ok(after < before, 'fewer chunks for a smaller board');
  assert.equal(chunkKeys().length, after, 'no stale higher-index keys');
  await store.saveState(full);
  await sync.push();
  assert.equal(syncArea.data()['sd:meta'].chunks, before, 'growing back restores the chunk count');
  assert.equal(chunkKeys().length, before);
}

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

// Automatic Drive backup: the due check decides before any Drive call; a due backup uploads a valid file
{
  use('a');
  const calls: { method: string; url: string; body?: unknown }[] = [];
  globalThis.fetch = (async (url: string, init: RequestInit = {}) => {
    calls.push({ method: init.method || 'GET', url, body: init.body });
    const json = (v: unknown) => new Response(JSON.stringify(v));
    if (init.method === 'POST') return json({ id: 'new' });
    return json(url.includes('fields=id,trashed') ? { trashed: false } : { files: [{ id: 'new', name: 'n', size: '1', createdTime: 'x', appProperties: { dials: '3' } }] });
  }) as typeof fetch;
  const { runBackup } = await import('../src/backup.ts');
  const DAY = 24 * 3600 * 1000;
  const connect = (last: number, frequency: 'daily' | 'off') =>
    local.set({
      driveToken: { token: 't', exp: Date.now() + DAY },
      driveFolderId: 'f',
      backupMeta: { driveConnected: true, last },
      state: { ...emptyState(), settings: { ...emptyState().settings, backupFrequency: frequency } },
    });

  await connect(Date.now() - DAY + 60_000, 'daily');
  assert.deepEqual(await runBackup(), { skipped: 'not due' });
  assert.equal(calls.length, 0, 'not due: no Drive call at all');

  await connect(Date.now() - DAY * 1000, 'off');
  assert.deepEqual(await runBackup(), { skipped: 'not due' }, 'off never runs by itself');
  assert.equal(calls.length, 0);

  await connect(Date.now() - DAY - 1000, 'daily');
  await runBackup();
  const meta = await store.loadMeta();
  const upload = calls.find((c) => c.method === 'POST');
  assert.ok(upload, 'due: the backup is uploaded');
  const file = await ((upload!.body as FormData).get('file') as Blob).text();
  assert.equal(JSON.parse(file).app, 'zemolu', 'uploaded text is a backup file');
  assert.ok(meta.last! > Date.now() - 5000 && meta.error === null, 'last is stamped, no error');
}

// One backup at a time: start-up, install and a past-due alarm all call runBackup together
{
  use('a');
  const posts: string[] = [];
  globalThis.fetch = (async (url: string, init: RequestInit = {}) => {
    const json = (v: unknown) => new Response(JSON.stringify(v));
    if (init.method === 'POST') {
      posts.push(url);
      await new Promise((r) => setTimeout(r, 20));
      return json({ id: 'new' });
    }
    return json(url.includes('fields=id,trashed') ? { trashed: false } : { files: [{ id: 'new', name: 'n', size: '1', createdTime: 'x', appProperties: { dials: '0' } }] });
  }) as typeof fetch;
  const { runBackup } = await import('../src/backup.ts');
  const DAY = 24 * 3600 * 1000;
  const connect = () =>
    local.set({
      driveToken: { token: 't', exp: Date.now() + DAY },
      driveFolderId: 'f',
      backupMeta: { driveConnected: true, last: Date.now() - 2 * DAY },
      state: { ...emptyState(), settings: { ...emptyState().settings, backupFrequency: 'daily' } },
    });

  await connect();
  await Promise.all([runBackup(), runBackup()]);
  assert.equal(posts.length, 1, 'two concurrent due checks upload once');

  await connect();
  const running = runBackup();
  const forced = runBackup({ force: true });
  assert.notEqual(forced, running, '"Back up now" does not take the result of a running check');
  await Promise.all([running, forced]);
  assert.equal(posts.length, 3, 'the forced run waits for the running one, then uploads itself');

  await runBackup({ force: true });
  assert.equal(posts.length, 4, 'the next call after it finished runs again');
}

// The upload worked but listing or removing old files failed: the backup counts as saved, the cleanup failure is recorded apart
{
  use('a');
  let posts = 0;
  globalThis.fetch = (async (url: string, init: RequestInit = {}) => {
    if (init.method === 'POST') {
      posts++;
      return new Response(JSON.stringify({ id: 'new' }));
    }
    if (url.includes('fields=id,trashed')) return new Response(JSON.stringify({ trashed: false }));
    return new Response('boom', { status: 500 });
  }) as typeof fetch;
  const { runBackup } = await import('../src/backup.ts');
  const DAY = 24 * 3600 * 1000;
  await local.set({
    driveToken: { token: 't', exp: Date.now() + DAY },
    driveFolderId: 'f',
    backupMeta: { driveConnected: true, last: Date.now() - 2 * DAY },
    state: { ...emptyState(), settings: { ...emptyState().settings, backupFrequency: 'daily' } },
  });
  await runBackup();
  const meta = await store.loadMeta();
  assert.ok(meta.last! > Date.now() - 5000, 'last is stamped right after the upload');
  assert.equal(meta.error, null, 'no red error state: the backup is saved');
  assert.ok(!meta.lastFailure, 'no failed attempt is recorded');
  assert.equal(meta.cleanupFailed, true, 'the cleanup failure is recorded separately');
  assert.deepEqual(await runBackup(), { skipped: 'not due' });
  assert.equal(posts, 1, 'no second upload');
}

// A storage error while reading the board lands in backupMeta.error
{
  use('a');
  const { runBackup } = await import('../src/backup.ts');
  await local.set({ driveToken: { token: 't', exp: Date.now() + 1e9 }, driveFolderId: 'f', backupMeta: { driveConnected: true, last: 0 } });
  const get = local.get;
  local.get = (keys: Keys) => (keys === 'state' ? Promise.reject(new Error('disk gone')) : get(keys));
  await assert.rejects(runBackup(), /disk gone/);
  local.get = get;
  assert.equal((await store.loadMeta()).error, 'disk gone');
}

// A tile with a non-string id gets through normalizeState: the structure check stops the upload
{
  use('a');
  let posts = 0;
  globalThis.fetch = (async (_url: string, init: RequestInit = {}) => {
    if (init.method === 'POST') posts++;
    return new Response(JSON.stringify({ id: 'new' }));
  }) as typeof fetch;
  const { runBackup } = await import('../src/backup.ts');
  const base = emptyState();
  const bad = { id: 5, groupId: base.groups[0].id, title: 'x', url: 'https://a.test', visits: 0, createdAt: 0 };
  await local.set({
    driveToken: { token: 't', exp: Date.now() + 1e9 },
    driveFolderId: 'f',
    backupMeta: { driveConnected: true, last: 123 },
    state: { ...base, dials: [bad] },
  });
  await assert.rejects(runBackup({ force: true }), (e: Error) => e.message === 'msg.importBadStructure');
  const meta = await store.loadMeta();
  assert.equal(posts, 0, 'a malformed backup is never uploaded');
  assert.equal(meta.error, 'msg.importBadStructure', 'the error is stored as a key the Backup pane translates');
  assert.match(String(meta.errorParams?.problem), /tile 1: id is not text/, 'the English problem detail is its parameter');
  assert.equal(meta.last, 123, 'last is not stamped');
}

// Rotation against Drive: one upload removes only the copy it pushed out, the rest is recorded and left alone
{
  use('a');
  const { runBackup, deleteSurplus, keepSurplus } = await import('../src/backup.ts');
  const deletes: string[] = [];
  let count = 7;
  globalThis.fetch = (async (url: string, init: RequestInit = {}) => {
    const json = (v: unknown) => new Response(JSON.stringify(v));
    if (init.method === 'POST') return json({ id: 'new' });
    if (init.method === 'DELETE') {
      deletes.push(url.split('/').pop()!);
      return json({});
    }
    const files = Array.from({ length: count }, (_, i) => ({ id: 'f' + i, name: 'n', size: '1', createdTime: 'x', appProperties: { dials: '3' } }));
    return json(url.includes('fields=id,trashed') ? { trashed: false } : { files });
  }) as typeof fetch;
  const seed = (keep: 2 | 5 | 10, meta: object = {}) => {
    const base = emptyState();
    return local.set({
      driveToken: { token: 't', exp: Date.now() + 1e9 },
      driveFolderId: 'f',
      backupMeta: { driveConnected: true, last: 0, ...meta },
      state: { ...base, settings: { ...base.settings, backupKeep: keep } },
    });
  };

  await seed(5);
  await runBackup({ force: true });
  assert.deepEqual(deletes, ['f5'], 'keep 5 of 7: only the copy pushed out is removed');
  assert.deepEqual((await store.loadMeta()).surplus, ['f6'], 'the older one is recorded as surplus');

  // Keep lowered from 10 to 2 with 11 files listed after the upload
  deletes.length = 0;
  count = 11;
  await seed(2);
  await runBackup({ force: true });
  assert.deepEqual(deletes, ['f2'], 'lowering Keep removes nothing beyond the copy pushed out');
  const surplus = ['f3', 'f4', 'f5', 'f6', 'f7', 'f8', 'f9', 'f10'];
  assert.deepEqual((await store.loadMeta()).surplus, surplus, 'the surplus ids are recorded');

  // "Delete them" removes exactly the recorded ids
  deletes.length = 0;
  assert.equal((await deleteSurplus(surplus)).failed, 0);
  assert.deepEqual(deletes, surplus, 'exactly the recorded files are deleted');
  assert.deepEqual((await store.loadMeta()).surplus, [], 'the notice is gone');

  // "Keep them": remembered, never deleted by later rotations, not reported again, forgotten when gone from Drive
  deletes.length = 0;
  await seed(2, { surplus: ['f3', 'f4'], surplusKeep: 2 });
  await keepSurplus(['f3', 'f4']);
  assert.deepEqual([(await store.loadMeta()).kept, (await store.loadMeta()).surplus], [['f3', 'f4'], []]);
  await local.set({ backupMeta: { ...(await store.loadMeta()), kept: ['f2', 'f3', 'gone'] } });
  await runBackup({ force: true });
  assert.deepEqual(deletes, [], 'kept copies are never removed, not even the one pushed out');
  const meta = await store.loadMeta();
  assert.deepEqual(meta.surplus, ['f4', 'f5', 'f6', 'f7', 'f8', 'f9', 'f10'], 'only unkept copies are surplus');
  assert.deepEqual(meta.kept, ['f2', 'f3'], 'ids no longer on Drive are forgotten');
}

// The surplus notice only counts for the Keep value it was recorded under
{
  const { surplusFor } = await import('../src/backup.ts');
  assert.deepEqual(surplusFor({ surplus: ['a', 'b'], surplusKeep: 2 }, 2), ['a', 'b']);
  assert.deepEqual(surplusFor({ surplus: ['a', 'b'], surplusKeep: 2 }, 5), [], 'Keep changed since: stale');
  assert.deepEqual(surplusFor({ surplus: ['a'] }, 2), [], 'no recorded Keep: not trusted');
  assert.deepEqual(surplusFor({}, 2), []);
  use('a');
  globalThis.fetch = (async (url: string, init: RequestInit = {}) => {
    if (init.method === 'POST') return new Response(JSON.stringify({ id: 'new' }));
    const files = Array.from({ length: 7 }, (_, i) => ({ id: 'f' + i, name: 'n', size: '1', createdTime: 'x', appProperties: { dials: '3' } }));
    return new Response(JSON.stringify(url.includes('fields=id,trashed') ? { trashed: false } : { files }));
  }) as typeof fetch;
  const { runBackup } = await import('../src/backup.ts');
  const base = emptyState();
  await local.set({
    driveToken: { token: 't', exp: Date.now() + 1e9 },
    driveFolderId: 'f',
    backupMeta: { driveConnected: true, last: 0 },
    state: { ...base, settings: { ...base.settings, backupKeep: 2 } },
  });
  await runBackup({ force: true });
  assert.equal((await store.loadMeta()).surplusKeep, 2, 'a run records the Keep value the surplus was computed under');
}

// "Delete them" looks at Drive again, keeps what failed, treats 404 as gone, flags an auth error
{
  use('a');
  (globalThis as any).chrome.identity = {
    getRedirectURL: () => 'https://x.test/',
    launchWebAuthFlow: async () => {
      throw new Error('User interaction required.');
    },
  };
  const { deleteSurplus } = await import('../src/backup.ts');
  const deletes: string[] = [];
  const status: Record<string, number> = {};
  globalThis.fetch = (async (url: string, init: RequestInit = {}) => {
    if (init.method === 'DELETE') {
      const id = url.split('/').pop()!;
      deletes.push(id);
      return status[id] ? new Response('nope', { status: status[id] }) : new Response('{}');
    }
    const files = Array.from({ length: 7 }, (_, i) => ({ id: 'f' + i, name: 'n', size: '1', createdTime: 'x', appProperties: { dials: '3' } }));
    return new Response(JSON.stringify(url.includes('fields=id,trashed') ? { trashed: false } : { files }));
  }) as typeof fetch;
  const seed = (keep: 2 | 5, surplus: string[]) => {
    const base = emptyState();
    deletes.length = 0;
    return local.set({
      driveToken: { token: 't', exp: Date.now() + 1e9 },
      driveFolderId: 'f',
      backupMeta: { driveConnected: true, last: 0, surplus, surplusKeep: keep },
      state: { ...base, settings: { ...base.settings, backupKeep: keep } },
    });
  };

  await seed(5, ['f3', 'f5', 'f6', 'gone']);
  assert.deepEqual(await deleteSurplus(['f3', 'f5', 'f6', 'gone']), { failed: 0, protectedCount: 1 }, 'f3 is protected (inside the newest Keep), an id gone from Drive is not counted');
  assert.deepEqual(deletes, ['f5', 'f6'], 'never inside the newest Keep files, never an id that is no longer on Drive');
  assert.deepEqual((await store.loadMeta()).surplus, []);

  await seed(2, ['f3', 'f4', 'f5']);
  status.f3 = 500;
  status.f4 = 404;
  assert.equal((await deleteSurplus(['f3', 'f4', 'f5'])).failed, 1, 'one delete failed');
  assert.deepEqual(deletes, ['f3', 'f4', 'f5'], 'a failure does not stop the others');
  assert.deepEqual((await store.loadMeta()).surplus, ['f3'], 'only the failed id stays, a 404 counts as deleted');

  await seed(2, ['f3', 'f4', 'f5']);
  delete status.f3;
  status.f4 = 401;
  assert.equal((await deleteSurplus(['f3', 'f4', 'f5'])).failed, 2, 'the auth failure and the id after it are left');
  const meta = await store.loadMeta();
  assert.deepEqual(meta.surplus, ['f4', 'f5']);
  assert.equal(meta.needsAuth, true, 'the Backup pane asks to reconnect');
  delete (globalThis as any).chrome.identity;
}

// "Keep them" during a running backup is applied after it: the run cannot overwrite the choice
{
  use('a');
  const { runBackup, keepSurplus } = await import('../src/backup.ts');
  globalThis.fetch = (async (url: string, init: RequestInit = {}) => {
    const json = (v: unknown) => new Response(JSON.stringify(v));
    if (init.method === 'POST') return json({ id: 'new' });
    if (init.method === 'DELETE') {
      await new Promise((r) => setTimeout(r, 30));
      return json({});
    }
    const files = Array.from({ length: 7 }, (_, i) => ({ id: 'f' + i, name: 'n', size: '1', createdTime: 'x', appProperties: { dials: '3' } }));
    return json(url.includes('fields=id,trashed') ? { trashed: false } : { files });
  }) as typeof fetch;
  const base = emptyState();
  await local.set({
    driveToken: { token: 't', exp: Date.now() + 1e9 },
    driveFolderId: 'f',
    backupMeta: { driveConnected: true, last: 0, surplus: ['f6'], surplusKeep: 5 },
    state: { ...base, settings: { ...base.settings, backupKeep: 5 } },
  });
  const run = runBackup({ force: true });
  await new Promise((r) => setTimeout(r, 10)); // the run is now waiting for its DELETE
  await keepSurplus(['f6']);
  await run;
  const meta = await store.loadMeta();
  assert.deepEqual([meta.kept, meta.surplus], [['f6'], []], 'the user choice survives the run');
}

// A skipped automatic run: needs sign-in, or a failed attempt less than an hour ago. "Back up now" ignores both.
{
  use('a');
  let posts = 0;
  let failPost = false;
  globalThis.fetch = (async (url: string, init: RequestInit = {}) => {
    if (init.method === 'POST') {
      posts++;
      return failPost ? new Response('down', { status: 500 }) : new Response(JSON.stringify({ id: 'new' }));
    }
    const files = [{ id: 'new', name: 'n', size: '1', createdTime: 'x', appProperties: { dials: '0' } }];
    return new Response(JSON.stringify(url.includes('fields=id,trashed') ? { trashed: false } : { files }));
  }) as typeof fetch;
  const { runBackup } = await import('../src/backup.ts');
  const DAY = 24 * 3600 * 1000;
  const seed = (meta: object) => {
    const base = emptyState();
    return local.set({
      driveToken: { token: 't', exp: Date.now() + 1e9 },
      driveFolderId: 'f',
      backupMeta: { driveConnected: true, last: Date.now() - 2 * DAY, ...meta },
      state: { ...base, settings: { ...base.settings, backupFrequency: 'daily' } },
    });
  };

  await seed({ needsAuth: true });
  assert.deepEqual(await runBackup(), { skipped: 'needs sign-in' });
  assert.equal(posts, 0, 'no silent retry while sign-in is needed');
  await runBackup({ force: true });
  assert.equal(posts, 1, '"Back up now" ignores the flag');
  assert.equal((await store.loadMeta()).needsAuth, false);

  await seed({});
  failPost = true;
  await assert.rejects(runBackup(), /500/);
  assert.equal(posts, 2);
  assert.ok((await store.loadMeta()).lastFailure! > Date.now() - 5000, 'the failed attempt is recorded');
  failPost = false;
  assert.deepEqual(await runBackup(), { skipped: 'retry later' }, 'the next automatic attempt waits');
  assert.equal(posts, 2);
  await runBackup({ force: true });
  assert.equal(posts, 3, '"Back up now" ignores the wait');

  await seed({ lastFailure: Date.now() - 2 * 3600 * 1000 });
  await runBackup();
  assert.equal(posts, 4, 'after an hour the automatic backup tries again');
}

// needsAuth is only for a real sign-in refusal: a network failure of the silent sign-in is an ordinary failure
{
  use('a');
  const chromeMock = (globalThis as any).chrome;
  let flow: () => Promise<string | undefined> = async () => undefined;
  chromeMock.identity = { getRedirectURL: () => 'https://x.test/', launchWebAuthFlow: () => flow() };
  let status = 200;
  globalThis.fetch = (async (url: string, init: RequestInit = {}) => {
    if (status !== 200) return new Response('no', { status });
    if (init.method === 'POST') return new Response(JSON.stringify({ id: 'new' }));
    return new Response(JSON.stringify(url.includes('fields=id,trashed') ? { trashed: false } : { files: [] }));
  }) as typeof fetch;
  const { runBackup } = await import('../src/backup.ts');
  const seed = (expired: boolean) => {
    const base = emptyState();
    status = 200;
    return local.set({
      driveToken: { token: 't', exp: expired ? 0 : Date.now() + 1e9 },
      driveFolderId: 'f',
      backupMeta: { driveConnected: true, last: 0 },
      state: base,
    });
  };

  await seed(true);
  flow = async () => {
    throw new Error('Authorization page could not be loaded.');
  };
  await assert.rejects(runBackup({ force: true }), /could not be loaded/);
  let meta = await store.loadMeta();
  assert.ok(!meta.needsAuth, 'offline at wake-up is not a sign-in expiry');
  assert.ok(meta.lastFailure, 'it goes through the retry wait');
  assert.deepEqual(await runBackup(), { skipped: 'retry later' });

  for (const refusal of ['User interaction required.']) {
    await seed(true);
    flow = async () => {
      throw new Error(refusal);
    };
    await assert.rejects(runBackup({ force: true }));
    assert.equal((await store.loadMeta()).needsAuth, true, refusal);
  }
  for (const [error, expected] of [['interaction_required', true], ['login_required', true], ['access_denied', true], ['consent_required', true], ['account_selection_required', true], ['server_error', false]] as const) {
    await seed(true);
    flow = async () => 'https://x.test/#error=' + error;
    await assert.rejects(runBackup({ force: true }));
    assert.equal(!!(await store.loadMeta()).needsAuth, expected, error);
  }

  await seed(false);
  status = 401;
  flow = async () => 'https://x.test/#access_token=fresh&expires_in=3600';
  await assert.rejects(runBackup({ force: true }));
  assert.equal((await store.loadMeta()).needsAuth, true, 'a 401 after a fresh token is a real refusal');

  delete chromeMock.identity;
}

// lastFailure: ignored when in the future, cleared by a successful upload and by connecting again
{
  use('a');
  let posts = 0;
  globalThis.fetch = (async (url: string, init: RequestInit = {}) => {
    if (init.method === 'POST') {
      posts++;
      return new Response(JSON.stringify({ id: 'new' }));
    }
    const files = [{ id: 'new', name: 'n', size: '1', createdTime: 'x', appProperties: { dials: '0' } }];
    return new Response(JSON.stringify(url.includes('fields=id,trashed') ? { trashed: false } : { files }));
  }) as typeof fetch;
  const { runBackup, connected } = await import('../src/backup.ts');
  const DAY = 24 * 3600 * 1000;
  const seed = (meta: object) => {
    const base = emptyState();
    return local.set({
      driveToken: { token: 't', exp: Date.now() + 1e9 },
      driveFolderId: 'f',
      backupMeta: { driveConnected: true, last: Date.now() - 2 * DAY, ...meta },
      state: { ...base, settings: { ...base.settings, backupFrequency: 'daily' } },
    });
  };

  await seed({ lastFailure: Date.now() + DAY });
  await runBackup();
  assert.equal(posts, 1, 'a failure time in the future (clock moved back) does not block the backup');

  await seed({ lastFailure: Date.now() - 2 * 3600 * 1000 });
  await runBackup();
  assert.equal((await store.loadMeta()).lastFailure, 0, 'a successful upload clears it');

  await seed({ lastFailure: Date.now() - 1000, needsAuth: true, error: 'sign-in expired' });
  assert.deepEqual(await runBackup(), { skipped: 'needs sign-in' });
  await connected();
  await runBackup();
  assert.equal(posts, 3, 'after Reconnect the backup runs at once');
  const meta = await store.loadMeta();
  assert.deepEqual([meta.needsAuth, meta.error, meta.driveConnected], [false, null, true]);
}

// Disconnect and the other page-side meta writes queue behind a running backup; kept files stay remembered
{
  use('a');
  const { runBackup, disconnect, updateMeta } = await import('../src/backup.ts');
  globalThis.fetch = (async (url: string, init: RequestInit = {}) => {
    const json = (v: unknown) => new Response(JSON.stringify(v));
    if (init.method === 'POST') return json({ id: 'new' });
    if (init.method === 'DELETE') {
      await new Promise((r) => setTimeout(r, 30));
      return json({});
    }
    const files = Array.from({ length: 7 }, (_, i) => ({ id: 'f' + i, name: 'n', size: '1', createdTime: 'x', appProperties: { dials: '3' } }));
    return json(url.includes('fields=id,trashed') ? { trashed: false } : { files });
  }) as typeof fetch;
  const base = emptyState();
  await local.set({
    driveToken: { token: 't', exp: Date.now() + 1e9 },
    driveFolderId: 'f',
    backupMeta: { driveConnected: true, last: 0, kept: ['f1'], warning: 'old' },
    state: { ...base, settings: { ...base.settings, backupKeep: 5 } },
  });
  const run = runBackup({ force: true });
  await new Promise((r) => setTimeout(r, 10)); // the run is now waiting for its DELETE
  const gone = disconnect();
  const dismissed = updateMeta({ warning: null });
  await Promise.all([run, gone, dismissed]);
  const meta = await store.loadMeta();
  assert.equal(meta.driveConnected, false);
  assert.equal(meta.last, 0, 'a different account connected next backs up at once');
  assert.deepEqual([meta.surplus, meta.warning], [[], null], 'the run left nothing behind');
  assert.deepEqual(meta.kept, ['f1'], 'kept files are remembered across a disconnect');
  assert.equal((await local.get('driveToken')).driveToken, undefined, 'the token is dropped');
}

// "Delete them" and "Keep them" act only on the ids the user saw, and only for the Keep they were found under
{
  use('a');
  const { runBackup, deleteSurplus, keepSurplus } = await import('../src/backup.ts');
  const deletes: string[] = [];
  globalThis.fetch = (async (url: string, init: RequestInit = {}) => {
    const json = (v: unknown) => new Response(JSON.stringify(v));
    if (init.method === 'POST') return json({ id: 'new' });
    if (init.method === 'DELETE') {
      deletes.push(url.split('/').pop()!);
      return json({});
    }
    const files = Array.from({ length: 11 }, (_, i) => ({ id: 'f' + i, name: 'n', size: '1', createdTime: 'x', appProperties: { dials: '3' } }));
    return json(url.includes('fields=id,trashed') ? { trashed: false } : { files });
  }) as typeof fetch;
  const seed = (backupKeep: 2 | 5, meta: object) => {
    const base = emptyState();
    deletes.length = 0;
    return local.set({
      driveToken: { token: 't', exp: Date.now() + 1e9 },
      driveFolderId: 'f',
      backupMeta: { driveConnected: true, last: 0, ...meta },
      state: { ...base, settings: { ...base.settings, backupKeep } },
    });
  };

  // The page showed f3 and f4; a backup queued before the delete recomputes the whole surplus
  await seed(2, { surplus: ['f3', 'f4'], surplusKeep: 2 });
  const run = runBackup({ force: true });
  const { failed } = await deleteSurplus(['f3', 'f4']);
  await run;
  assert.equal(failed, 0);
  assert.deepEqual(deletes, ['f2', 'f3', 'f4'], 'the run removes its own copy, "Delete them" only the two that were shown');
  assert.deepEqual((await store.loadMeta()).surplus, ['f5', 'f6', 'f7', 'f8', 'f9', 'f10'], 'the rest stays in the notice');

  // Ids that are not in the notice are ignored
  await seed(2, { surplus: ['f3'], surplusKeep: 2 });
  await deleteSurplus(['f3', 'f8']);
  assert.deepEqual(deletes, ['f3'], 'an id that was never surplus is not deleted');

  // The Keep setting changed since the notice was recorded: refuse, nothing is touched
  await seed(5, { surplus: ['f7'], surplusKeep: 2 });
  await assert.rejects(deleteSurplus(['f7']), (e: Error) => e.message === 'msg.keepChanged');
  await assert.rejects(keepSurplus(['f7']), (e: Error) => e.message === 'msg.keepChanged');
  assert.deepEqual(deletes, []);
  assert.deepEqual([(await store.loadMeta()).surplus, (await store.loadMeta()).kept ?? []], [['f7'], []]);

  // "Keep them" remembers only the confirmed ids
  await seed(2, { surplus: ['f3', 'f4'], surplusKeep: 2 });
  await keepSurplus(['f3']);
  const meta = await store.loadMeta();
  assert.deepEqual([meta.kept, meta.surplus], [['f3'], ['f4']]);

  // An id the notice never had is not remembered as kept
  await seed(2, { surplus: ['f3'], surplusKeep: 2 });
  await keepSurplus(['f3', 'f99']);
  assert.deepEqual([(await store.loadMeta()).kept, (await store.loadMeta()).surplus], [['f3'], []], 'only ids from the notice are kept');
}

// "Delete them" applies the rotation protection to the fresh list: window, kept and wipe guard
{
  use('a');
  const { deleteSurplus } = await import('../src/backup.ts');
  const deletes: string[] = [];
  let dials = [3, 3, 80, 80];
  globalThis.fetch = (async (url: string, init: RequestInit = {}) => {
    const json = (v: unknown) => new Response(JSON.stringify(v));
    if (init.method === 'DELETE') {
      deletes.push(url.split('/').pop()!);
      return json({});
    }
    const files = dials.map((n, i) => ({ id: 'f' + i, name: 'n', size: '1', createdTime: 'x', appProperties: { dials: String(n) } }));
    return json(url.includes('fields=id,trashed') ? { trashed: false } : { files });
  }) as typeof fetch;
  const seed = (meta: object) => {
    const base = emptyState();
    deletes.length = 0;
    return local.set({
      driveToken: { token: 't', exp: Date.now() + 1e9 },
      driveFolderId: 'f',
      backupMeta: { driveConnected: true, last: 0, surplus: ['f2', 'f3'], surplusKeep: 2, ...meta },
      state: base,
    });
  };

  // Another device uploaded two tiny backups: the two big ones are the way back and stay
  await seed({});
  await deleteSurplus(['f2', 'f3']);
  assert.deepEqual(deletes, [], 'nothing the wipe guard protects is deleted');

  // The newest one is tiny against the one before it: nothing at all is removed
  dials = [3, 80, 80, 80];
  await seed({});
  await deleteSurplus(['f2', 'f3']);
  assert.deepEqual(deletes, [], 'a wiped newest backup deletes nothing');

  // Normal sizes: a kept file stays, the others go
  dials = [80, 80, 80, 80];
  await seed({ kept: ['f3'] });
  await deleteSurplus(['f2', 'f3']);
  assert.deepEqual(deletes, ['f2'], 'a kept id is never deleted');
}

// Raising Keep while a backup runs: the rotation uses the new value
{
  use('a');
  const { runBackup } = await import('../src/backup.ts');
  const deletes: string[] = [];
  globalThis.fetch = (async (url: string, init: RequestInit = {}) => {
    const json = (v: unknown) => new Response(JSON.stringify(v));
    if (init.method === 'POST') {
      await new Promise((r) => setTimeout(r, 30));
      return json({ id: 'new' });
    }
    if (init.method === 'DELETE') {
      deletes.push(url.split('/').pop()!);
      return json({});
    }
    const files = Array.from({ length: 7 }, (_, i) => ({ id: 'f' + i, name: 'n', size: '1', createdTime: 'x', appProperties: { dials: '3' } }));
    return json(url.includes('fields=id,trashed') ? { trashed: false } : { files });
  }) as typeof fetch;
  const base = emptyState();
  await local.set({
    driveToken: { token: 't', exp: Date.now() + 1e9 },
    driveFolderId: 'f',
    backupMeta: { driveConnected: true, last: 0 },
    state: { ...base, settings: { ...base.settings, backupKeep: 2 } },
  });
  const run = runBackup({ force: true });
  await new Promise((r) => setTimeout(r, 10)); // the upload is in flight
  await local.set({ state: { ...base, settings: { ...base.settings, backupKeep: 10 } } });
  await run;
  assert.deepEqual(deletes, [], 'nothing inside the new Keep window is removed');
  assert.equal((await store.loadMeta()).surplusKeep, 10);
}

// needsAuth is only ever set by a sign-in refusal: an ordinary failure never clears it
{
  use('a');
  globalThis.fetch = (async (url: string, init: RequestInit = {}) => {
    if (init.method === 'POST') return new Response('down', { status: 500 });
    return new Response('down', { status: 500 });
  }) as typeof fetch;
  const { runBackup, deleteSurplus } = await import('../src/backup.ts');
  const seed = () => {
    const base = emptyState();
    return local.set({
      driveToken: { token: 't', exp: Date.now() + 1e9 },
      driveFolderId: 'f',
      backupMeta: { driveConnected: true, last: 0, needsAuth: true, surplus: ['f3'], surplusKeep: 2 },
      state: base,
    });
  };
  await seed();
  await assert.rejects(runBackup({ force: true }), /500/);
  assert.equal((await store.loadMeta()).needsAuth, true, 'a failed upload does not clear it');
  await seed();
  await assert.rejects(deleteSurplus(['f3']), /500/);
  assert.equal((await store.loadMeta()).needsAuth, true, 'a failed listing does not clear it');
}

// The page may only patch a few backupMeta fields
{
  use('a');
  const { updateMeta } = await import('../src/backup.ts');
  await local.set({ backupMeta: { driveConnected: true, last: 5, warning: 'w', kept: ['k'], surplus: ['s'], surplusKeep: 2 } });
  await updateMeta({ warning: null, error: 'e', driveConnected: false, last: 0, kept: [], surplus: [], lastFailure: 9 } as object);
  const meta = await store.loadMeta();
  assert.deepEqual([meta.warning, meta.error], [null, 'e'], 'allowed fields are applied');
  assert.deepEqual([meta.driveConnected, meta.last, meta.kept, meta.surplus, meta.lastFailure], [true, 5, ['k'], ['s'], undefined], 'anything else is ignored');
}

// A cleanup failure keeps its reason in the console
{
  use('a');
  globalThis.fetch = (async (url: string, init: RequestInit = {}) => {
    if (init.method === 'POST') return new Response(JSON.stringify({ id: 'new' }));
    if (url.includes('fields=id,trashed')) return new Response(JSON.stringify({ trashed: false }));
    return new Response('boom', { status: 500 });
  }) as typeof fetch;
  const { runBackup } = await import('../src/backup.ts');
  await local.set({ driveToken: { token: 't', exp: Date.now() + 1e9 }, driveFolderId: 'f', backupMeta: { driveConnected: true, last: 0 }, state: emptyState() });
  const warn = console.warn;
  const seen: unknown[][] = [];
  console.warn = (...args: unknown[]) => void seen.push(args);
  try {
    await runBackup({ force: true });
  } finally {
    console.warn = warn;
  }
  assert.equal(seen.length, 1);
  assert.equal(seen[0][0], 'Cleanup failed:');
  assert.match(String(seen[0][1]), /500/);
}

// Restoring or importing a backup keeps this device's backup schedule
{
  use('a');
  const here = emptyState();
  here.settings.backupFrequency = 'daily';
  here.settings.backupKeep = 10;
  await store.saveState(here);
  const file = emptyState();
  Object.assign(file.settings, { backupFrequency: 'monthly', backupKeep: 5, columns: 9 });
  await store.replaceAll({ state: file, thumbs: {}, bg: null });
  const after = (await store.loadState()).settings;
  assert.deepEqual([after.backupFrequency, after.backupKeep], ['daily', 10], 'schedule stays as on this device');
  assert.equal(after.columns, 9, 'the other settings come from the file');
  assert.deepEqual([file.settings.backupFrequency, file.settings.backupKeep], ['monthly', 5], 'the parsed file is not mutated');
}

// "Back up now" while Drive is not connected: skipped without any Drive call, so the page can say so instead of "saved"
{
  use('a');
  let calls = 0;
  globalThis.fetch = (async () => {
    calls++;
    return new Response('{}');
  }) as typeof fetch;
  const { runBackup } = await import('../src/backup.ts');
  await local.set({ backupMeta: { driveConnected: false, last: 0 }, state: emptyState() });
  assert.deepEqual(await runBackup({ force: true }), { skipped: 'not connected' });
  assert.deepEqual(await runBackup(), { skipped: 'not connected' });
  assert.equal(calls, 0, 'no Drive call while disconnected');
  assert.equal((await store.loadMeta()).error ?? null, null, 'a skip is not an error');
}

// "Delete them" during a running backup waits for it and then deletes only the ids the user confirmed
{
  use('a');
  const { runBackup, deleteSurplus } = await import('../src/backup.ts');
  const deletes: string[] = [];
  globalThis.fetch = (async (url: string, init: RequestInit = {}) => {
    const json = (v: unknown) => new Response(JSON.stringify(v));
    if (init.method === 'POST') return json({ id: 'new' });
    if (init.method === 'DELETE') {
      deletes.push(url.split('/').pop()!);
      await new Promise((r) => setTimeout(r, 30));
      return json({});
    }
    const files = Array.from({ length: 12 }, (_, i) => ({ id: 'f' + i, name: 'n', size: '1', createdTime: 'x', appProperties: { dials: '3' } }));
    return json(url.includes('fields=id,trashed') ? { trashed: false } : { files });
  }) as typeof fetch;
  const base = emptyState();
  await local.set({
    driveToken: { token: 't', exp: Date.now() + 1e9 },
    driveFolderId: 'f',
    backupMeta: { driveConnected: true, last: 0, surplus: ['f10', 'f11'], surplusKeep: 5 },
    state: { ...base, settings: { ...base.settings, backupKeep: 5 } },
  });
  const run = runBackup({ force: true });
  await new Promise((r) => setTimeout(r, 10)); // the run is now waiting for its DELETE
  const { failed } = await deleteSurplus(['f10', 'f11']);
  await run;
  assert.equal(failed, 0);
  assert.deepEqual(deletes, ['f5', 'f10', 'f11'], 'the run removes its pushed-out copy first, then only the confirmed ids go');
  const meta = await store.loadMeta();
  assert.deepEqual(meta.surplus, ['f6', 'f7', 'f8', 'f9'], 'what the run recorded and the user did not confirm stays in the notice');
}

// A failing DELETE of the pushed-out copy is also only a cleanup failure; the next clean run clears the note
{
  use('a');
  let deleteStatus = 500;
  globalThis.fetch = (async (url: string, init: RequestInit = {}) => {
    const json = (v: unknown) => new Response(JSON.stringify(v));
    if (init.method === 'POST') return json({ id: 'new' });
    if (init.method === 'DELETE') return deleteStatus === 200 ? json({}) : new Response('nope', { status: deleteStatus });
    const files = Array.from({ length: 3 }, (_, i) => ({ id: 'f' + i, name: 'n', size: '1', createdTime: 'x', appProperties: { dials: '3' } }));
    return json(url.includes('fields=id,trashed') ? { trashed: false } : { files });
  }) as typeof fetch;
  const { runBackup } = await import('../src/backup.ts');
  await local.set({
    driveToken: { token: 't', exp: Date.now() + 1e9 },
    driveFolderId: 'f',
    backupMeta: { driveConnected: true, last: 0 },
    state: emptyState(),
  });
  await runBackup({ force: true });
  let meta = await store.loadMeta();
  assert.equal(meta.cleanupFailed, true, 'the failed delete is a cleanup failure');
  assert.ok(meta.last! > Date.now() - 5000, 'the backup is saved');
  assert.deepEqual([meta.error, meta.needsAuth, meta.lastFailure ?? 0], [null, false, 0], 'no red state, no retry wait');
  deleteStatus = 200;
  await runBackup({ force: true });
  meta = await store.loadMeta();
  assert.equal(meta.cleanupFailed, false, 'a clean run clears the note');
}

// Follow-ups (task-0016)

// Rotation: a 404 on the pushed-out copy means another device already removed it: not a cleanup failure
{
  use('a');
  globalThis.fetch = (async (url: string, init: RequestInit = {}) => {
    const json = (v: unknown) => new Response(JSON.stringify(v));
    if (init.method === 'POST') return json({ id: 'new' });
    if (init.method === 'DELETE') return new Response('Not Found', { status: 404 });
    const files = Array.from({ length: 3 }, (_, i) => ({ id: 'f' + i, name: 'n', size: '1', createdTime: 'x', appProperties: { dials: '3' } }));
    return json(url.includes('fields=id,trashed') ? { trashed: false } : { files });
  }) as typeof fetch;
  const { runBackup } = await import('../src/backup.ts');
  await local.set({ driveToken: { token: 't', exp: Date.now() + 1e9 }, driveFolderId: 'f', backupMeta: { driveConnected: true, last: 0 }, state: emptyState() });
  await runBackup({ force: true });
  assert.equal((await store.loadMeta()).cleanupFailed, false, 'an already deleted copy is not a cleanup failure');
}

// "Delete them" reports how many confirmed ids were protected, so the page can say why they did not go
{
  use('a');
  const { deleteSurplus } = await import('../src/backup.ts');
  const deletes: string[] = [];
  globalThis.fetch = (async (url: string, init: RequestInit = {}) => {
    const json = (v: unknown) => new Response(JSON.stringify(v));
    if (init.method === 'DELETE') {
      deletes.push(url.split('/').pop()!);
      return json({});
    }
    const files = Array.from({ length: 8 }, (_, i) => ({ id: 'f' + i, name: 'n', size: '1', createdTime: 'x', appProperties: { dials: '3' } }));
    return json(url.includes('fields=id,trashed') ? { trashed: false } : { files });
  }) as typeof fetch;
  const base = emptyState();
  await local.set({
    driveToken: { token: 't', exp: Date.now() + 1e9 },
    driveFolderId: 'f',
    // f1 is inside the newest 2, f4 was marked kept meanwhile (another page), f6 and f7 are deletable
    backupMeta: { driveConnected: true, last: 0, kept: ['f4'], surplus: ['f1', 'f4', 'f6', 'f7'], surplusKeep: 2 },
    state: { ...base, settings: { ...base.settings, backupKeep: 2 } },
  });
  const result = await deleteSurplus(['f1', 'f4', 'f6', 'f7']);
  assert.deepEqual(result, { failed: 0, protectedCount: 2 }, 'the two protected ids are counted');
  assert.deepEqual(deletes, ['f6', 'f7'], 'only the unprotected ones are deleted');
  assert.deepEqual((await store.loadMeta()).surplus, [], 'protected ids leave the notice');
}

// Connecting (possibly another account) clears the previous account's backup state
{
  use('a');
  const { connected } = await import('../src/backup.ts');
  await local.set({ backupMeta: { driveConnected: false, last: 12345, surplus: ['a'], surplusKeep: 5, warning: 'old warning', kept: ['k'], needsAuth: true, error: 'e', lastFailure: 9 } });
  await connected();
  const meta = await store.loadMeta();
  assert.deepEqual([meta.last, meta.surplus, meta.surplusKeep, meta.warning], [0, [], undefined, null], 'last, surplus and warning are reset');
  assert.deepEqual([meta.driveConnected, meta.needsAuth, meta.error, meta.lastFailure], [true, false, null, 0]);
  assert.deepEqual(meta.kept, ['k'], 'kept ids stay: the next run drops the ones not on this account');
}

// A Drive request that never answers is aborted by a timeout, and the worker queue goes on
{
  use('a');
  const realTimeout = AbortSignal.timeout.bind(AbortSignal);
  const timeouts: number[] = [];
  AbortSignal.timeout = (ms: number) => {
    timeouts.push(ms);
    return realTimeout(50);
  };
  globalThis.fetch = ((url: string, init: RequestInit = {}) =>
    init.method === 'POST' || url.includes('fields=id,trashed')
      ? new Promise((_, reject) => init.signal!.addEventListener('abort', () => reject(init.signal!.reason)))
      : Promise.resolve(new Response(JSON.stringify({ files: [] })))) as typeof fetch;
  const { runBackup, keepSurplus } = await import('../src/backup.ts');
  await local.set({ driveToken: { token: 't', exp: Date.now() + 1e9 }, driveFolderId: 'f', backupMeta: { driveConnected: true, last: 0, surplus: ['x'], surplusKeep: 2 }, state: emptyState() });
  const alive = setInterval(() => {}, 10); // AbortSignal.timeout timers are unref'd: keep node running while they fire
  const hung = runBackup({ force: true });
  const next = keepSurplus(['x']);
  await assert.rejects(hung, (e: Error) => e.message === 'msg.driveTimeout', 'the hung request fails with a plain message instead of waiting forever');
  assert.equal((await store.loadMeta()).error, 'msg.driveTimeout', 'the notice shows the plain message');
  await next;
  assert.deepEqual((await store.loadMeta()).kept, ['x'], 'the request queued behind it still ran');
  assert.ok(timeouts.includes(20_000), 'ordinary requests time out after 20 s');
  clearInterval(alive);
  AbortSignal.timeout = realTimeout;
}

// An upload gets the longer timeout
{
  use('a');
  const realTimeout = AbortSignal.timeout.bind(AbortSignal);
  const timeouts: number[] = [];
  AbortSignal.timeout = (ms: number) => {
    timeouts.push(ms);
    return realTimeout(ms);
  };
  globalThis.fetch = (async (url: string, init: RequestInit = {}) => {
    const json = (v: unknown) => new Response(JSON.stringify(v));
    if (init.method === 'POST') return json({ id: 'new' });
    return json(url.includes('fields=id,trashed') ? { trashed: false } : { files: [] });
  }) as typeof fetch;
  const { runBackup } = await import('../src/backup.ts');
  await local.set({ driveToken: { token: 't', exp: Date.now() + 1e9 }, driveFolderId: 'f', backupMeta: { driveConnected: true, last: 0 }, state: emptyState() });
  await runBackup({ force: true });
  assert.ok(timeouts.includes(60_000), 'the upload waits up to 60 s');
  AbortSignal.timeout = realTimeout;
}

// A hung response body (headers arrived, the rest never does) shows the same plain message; a download gets the long timeout
{
  use('a');
  const realTimeout = AbortSignal.timeout.bind(AbortSignal);
  const timeouts: number[] = [];
  AbortSignal.timeout = (ms: number) => {
    timeouts.push(ms);
    return realTimeout(50);
  };
  globalThis.fetch = (async (_url: string, init: RequestInit = {}) =>
    new Response(new ReadableStream({ start: (c) => init.signal!.addEventListener('abort', () => c.error(init.signal!.reason)) }))) as typeof fetch;
  const drive = await import('../src/drive.ts');
  await local.set({ driveToken: { token: 't', exp: Date.now() + 1e9 } });
  const alive = setInterval(() => {}, 10);
  await assert.rejects(drive.download('x'), (e: Error) => e.message === 'msg.driveTimeout', 'a hung body read maps to the plain message');
  assert.deepEqual(timeouts, [60_000], 'a download waits up to 60 s');
  clearInterval(alive);
  AbortSignal.timeout = realTimeout;
}

// "Delete them" and "Keep them" refuse a message whose ids are not a list
{
  use('a');
  const { deleteSurplus, keepSurplus } = await import('../src/backup.ts');
  let deletes = 0;
  globalThis.fetch = (async (url: string, init: RequestInit = {}) => {
    if (init.method === 'DELETE') deletes++;
    const files = Array.from({ length: 8 }, (_, i) => ({ id: 'f' + i, name: 'n', size: '1', createdTime: 'x', appProperties: { dials: '3' } }));
    return new Response(JSON.stringify(url.includes('fields=id,trashed') ? { trashed: false } : { files }));
  }) as typeof fetch;
  const base = emptyState();
  await local.set({
    driveToken: { token: 't', exp: Date.now() + 1e9 },
    driveFolderId: 'f',
    backupMeta: { driveConnected: true, last: 0, surplus: ['f6', 'f7'], surplusKeep: 2 },
    state: { ...base, settings: { ...base.settings, backupKeep: 2 } },
  });
  // a string has .includes(), so "f6" would have matched as a substring
  await assert.rejects(deleteSurplus('f6' as never), /ids must be a list/);
  await assert.rejects(keepSurplus('f6' as never), /ids must be a list/);
  await assert.rejects(deleteSurplus({ includes: () => true } as never), /ids must be a list/);
  assert.equal(deletes, 0, 'nothing was deleted');
  assert.deepEqual([(await store.loadMeta()).surplus, (await store.loadMeta()).kept ?? []], [['f6', 'f7'], []], 'nothing was kept either');
}

// The wipe-guard warning is stored as a key the page translates, and the quota error as a key plus the size
{
  use('a');
  globalThis.fetch = (async (url: string, init: RequestInit = {}) => {
    if (init.method === 'POST') return new Response(JSON.stringify({ id: 'new' }));
    const files = [{ id: 'new', name: 'n', size: '1', createdTime: 'x', appProperties: { dials: '0' } }, { id: 'old', name: 'n', size: '1', createdTime: 'w', appProperties: { dials: '30' } }];
    return new Response(JSON.stringify(url.includes('fields=id,trashed') ? { trashed: false } : { files }));
  }) as typeof fetch;
  const { runBackup } = await import('../src/backup.ts');
  await local.set({ driveToken: { token: 't', exp: Date.now() + 1e9 }, driveFolderId: 'f', backupMeta: { driveConnected: true, last: 0 }, state: emptyState() });
  await runBackup({ force: true });
  assert.equal((await store.loadMeta()).warning, 'msg.backupShrunk', 'the wipe-guard warning is a key, not English prose');

  const big = emptyState();
  for (let i = 0; i < 700; i++) big.dials.push({ id: uid(), groupId: big.groups[0].id, title: 'Tile ' + i, url: `https://site${i}.example/some/long/path/${i}`, visits: i, createdAt: 1 });
  await local.set({ state: big, syncMeta: {} });
  await sync.push();
  const quota = (await local.get('syncMeta')).syncMeta;
  assert.equal(quota.error, 'msg.syncQuota', 'the quota error is a key');
  assert.ok(quota.bytes > 90 * 1024, 'bytes is set in the same write, so the page can fill {used}');
}

// The first group of an empty board is named in the Zemolu language, not the browser one, and a first run follows the browser
{
  use('b');
  const firstGroup = async () => (await store.loadState()).groups[0].title;
  await local.remove('state');
  assert.equal(await firstGroup(), 'Home', 'browser en-US: English name');
  uiLanguage = 'de-DE';
  assert.equal(await firstGroup(), 'Start', 'fresh install on a German browser');
  uiLanguage = 'pt-PT';
  assert.equal(await firstGroup(), 'Início', 'pt-PT follows pt-BR');
  await local.set({ state: { groups: [], dials: [], settings: { language: 'ja' } } });
  assert.equal(await firstGroup(), 'ホーム', 'the setting wins over the browser language when groups are recovered');
  await local.set({ state: { groups: [], dials: [], settings: { language: 'xx' } } });
  assert.equal(await firstGroup(), 'Início', 'a junk setting behaves as auto');
  await local.set({ state: { groups: [{ id: 'g', title: 'Mine' }], dials: [], settings: { language: 'ja' } } });
  assert.equal(await firstGroup(), 'Mine', 'a group the user named is never renamed');
  uiLanguage = 'en-US';
}

// A board that arrives from browser sync with no groups gets its first group named in its own Zemolu language, like store.loadState does
{
  const arrive = async (remote: object, device: string) => {
    const json = JSON.stringify(remote);
    syncArea.reset();
    await syncArea.set({ 'sd:meta': { chunks: 1, length: json.length, device, at: 1 }, 'sd:0': json });
  };
  use('a');
  await local.remove('state');
  await local.remove('syncMeta');
  await arrive({ groups: [], dials: [], settings: { language: 'ja' } }, 'other-device');
  assert.equal(await sync.restoreIfEmpty(), true);
  assert.equal((await store.loadState()).groups[0].title, 'ホーム', 'restore after a reinstall names the first group in the board language');
  const { chunksSize, toChunks } = await import('../src/format.ts');
  const appliedBytes = async () => ((await local.get('syncMeta')).syncMeta as { bytes?: number }).bytes;
  const restoredJson = JSON.stringify({ groups: [], dials: [], settings: { language: 'ja' } });
  assert.equal(await appliedBytes(), chunksSize(toChunks(restoredJson)), 'restore records the size of the board it applied');

  uiLanguage = 'de-DE';
  await store.saveState(emptyState());
  await arrive({ groups: [], dials: [], settings: { language: 'auto' } }, 'another-device');
  await sync.pull();
  assert.equal((await store.loadState()).groups[0].title, 'Start', 'a pull of a board with no groups follows the browser language on auto');
  assert.equal(await appliedBytes(), chunksSize(toChunks(JSON.stringify({ groups: [], dials: [], settings: { language: 'auto' } }))), 'pull records the size of the board it applied');
  uiLanguage = 'en-US';
}

// The one resolved setting language (wantedLang) that the menu name, the empty-grid text and the import default names read
{
  (globalThis as any).matchMedia = () => ({ matches: false, addEventListener() {} });
  const { board, wantedLang } = await import('../src/state.ts');
  const withLanguage = (language: 'auto' | 'ja' | 'de') => (board.value = { ...emptyState(), settings: { ...emptyState().settings, language } });
  uiLanguage = 'de-DE';
  withLanguage('ja');
  assert.equal(wantedLang.value, 'ja', 'the setting wins over the browser language');
  withLanguage('auto');
  assert.equal(wantedLang.value, 'de', 'auto follows the browser language');
  withLanguage('de');
  uiLanguage = 'ja-JP';
  assert.equal(wantedLang.value, 'de', 'an explicit setting is not changed by the browser');
  uiLanguage = 'en-US';
}

// migrateMeta on update: a 0.9.x flag is cleared together with its refusal text, 0.10.x gets the sentence, 0.10.2 is left alone
{
  use('a');
  const { migrateMeta } = await import('../src/backup.ts');
  const { SIGN_IN_AGAIN } = await import('../src/drive.ts');
  const run = async (version: string) => {
    await store.patchMeta({ needsAuth: true, error: 'interaction_required' });
    await migrateMeta(version);
    const { needsAuth, error } = await store.loadMeta();
    return { needsAuth, error };
  };
  assert.deepEqual(await run('0.9.5'), { needsAuth: false, error: null }, 'no banner after the update, so no error text either');
  assert.deepEqual(await run('0.10.1'), { needsAuth: true, error: SIGN_IN_AGAIN }, 'banner stays, text becomes the sentence');
  assert.deepEqual(await run('0.10.2'), { needsAuth: true, error: 'interaction_required' }, 'already current: untouched');
  await store.patchMeta({ needsAuth: true, error: 'Google needs you to sign in again.' });
  await migrateMeta('0.10.2');
  assert.equal((await store.loadMeta()).error, SIGN_IN_AGAIN, 'the English sentence stored by 0.10.2 becomes the key');
}

// remoteIncomplete: another device's board that did not fully arrive, judged only once 5 minutes have passed
{
  const MIN = 60 * 1000;
  const now = 10_000_000_000_000;
  const remote = (chunks: string[], at: number, device = 'other', length = chunks.join('').length) => ({
    'sd:meta': { chunks: chunks.length, length, device, at },
    ...Object.fromEntries(chunks.map((c, i) => [('sd:' + i), c])),
  });
  const gap = (all: Record<string, unknown>, i: number) => (delete all['sd:' + i], all);
  const old = now - 10 * MIN;

  assert.deepEqual(sync.remoteIncomplete({ 'sd:meta': { chunks: 3, length: 9, device: 'other', at: old } }, 'me', now), { at: old, wait: 0 }, 'meta only');
  assert.deepEqual(sync.remoteIncomplete(gap(remote(['aaa', 'bbb', 'ccc'], old), 1), 'me', now), { at: old, wait: 0 }, 'middle chunk missing');
  assert.deepEqual(sync.remoteIncomplete(remote(['aaa', 'bbb', 'cc'], old, 'other', 9), 'me', now), { at: old, wait: 0 }, 'joined length differs from the meta');
  assert.equal(sync.remoteIncomplete(gap(remote(['aaa', 'bbb', 'ccc'], old, 'me'), 1), 'me', now), null, 'own board is never reported');
  assert.equal(sync.remoteIncomplete(remote(['aaa', 'bbb', 'ccc'], old), 'me', now), null, 'complete board');
  assert.equal(sync.remoteIncomplete({}, 'me', now), null, 'no meta');

  const fresh = sync.remoteIncomplete(gap(remote(['aaa', 'bbb', 'ccc'], now - MIN), 1), 'me', now)!;
  assert.equal(fresh.wait, sync.INCOMPLETE_AFTER - MIN, 'within 5 minutes: wait for the rest of them');
  assert.equal(sync.remoteIncomplete(gap(remote(['aaa', 'bbb', 'ccc'], now - sync.INCOMPLETE_AFTER), 1), 'me', now)!.wait, 0, 'exactly 5 minutes: incomplete');
  assert.equal(sync.remoteIncomplete(gap(remote(['aaa', 'bbb', 'ccc'], now + 60 * MIN), 1), 'me', now)!.wait, sync.INCOMPLETE_AFTER, 'a sender clock in the future only re-arms the timer in steps of at most 5 minutes (the 5 minutes count from the sender meta.at)');
}

// The near-full warning starts at 80% of the quota and stays below the 95% push error, so the two never overlap
{
  const { SYNC_QUOTA, SYNC_WARN_BYTES } = await import('../src/format.ts');
  assert.equal(SYNC_WARN_BYTES, 80 * 1024, '80% of the 100 KB quota');
  assert.ok(SYNC_WARN_BYTES < SYNC_QUOTA * 0.95, 'below the push error threshold');
}

console.log('sync tests passed');
