// node tests/drive.ts - the backup list order must not depend on what Drive returns
import assert from 'node:assert/strict';

// drive.ts reads the sign-in token and folder id from chrome.storage.local
const store: Record<string, unknown> = { driveToken: { token: 't', exp: Date.now() + 1e9 }, driveFolderId: 'f' };
(globalThis as any).chrome = { storage: { local: { get: async (k: string) => (k in store ? { [k]: store[k] } : {}), set: async () => {}, remove: async () => {} } } };

const { newestFirst, list } = await import('../src/drive.ts');

const file = (id: string, createdTime: string) => ({ id, name: id, size: 1, createdTime, dials: 1 });

// Files arrive in mixed order: the newest must come first, whatever order the API used
{
  const mixed = [
    file('b', '2026-12-02T10:00:00.000Z'),
    file('c', '2026-12-05T08:30:00.000Z'),
    file('a', '2026-11-28T23:59:59.000Z'),
    file('d', '2026-12-03T00:00:00.000Z'),
  ];
  assert.deepEqual(newestFirst(mixed).map((f) => f.id), ['c', 'd', 'b', 'a']);
  assert.deepEqual(mixed.map((f) => f.id), ['b', 'c', 'a', 'd'], 'input is not mutated');
}

// Already sorted, reversed, one file and none
{
  assert.deepEqual(newestFirst([file('x', '2026-12-05T00:00:00Z'), file('y', '2026-12-01T00:00:00Z')]).map((f) => f.id), ['x', 'y']);
  assert.deepEqual(newestFirst([file('y', '2026-12-01T00:00:00Z'), file('x', '2026-12-05T00:00:00Z')]).map((f) => f.id), ['x', 'y']);
  assert.deepEqual(newestFirst([file('only', '2026-12-01T00:00:00Z')]).map((f) => f.id), ['only']);
  assert.deepEqual(newestFirst([]), []);
}

// Compared as instants, not as text: an offset spelling of a later moment still wins
{
  const files = [file('utc', '2026-12-05T10:00:00Z'), file('offset', '2026-12-05T12:30:00+02:00')];
  assert.deepEqual(newestFirst(files).map((f) => f.id), ['offset', 'utc'], '12:30+02:00 is 10:30Z, later than 10:00Z');
}

// A missing or invalid createdTime sorts last instead of scrambling the order
{
  const files = [file('bad', 'not a date'), file('new', '2026-12-05T00:00:00Z'), file('none', ''), file('old', '2026-11-01T00:00:00Z')];
  assert.deepEqual(newestFirst(files).map((f) => f.id).slice(0, 2), ['new', 'old']);
  assert.deepEqual(newestFirst(files).map((f) => f.id).slice(2).sort(), ['bad', 'none']);
}

// list() against a fake Drive that answers in the wrong order: the page still gets the newest backup first
{
  const driveFile = (id: string, createdTime: string, dials: string) => ({ id, name: id, size: '2048', createdTime, appProperties: { dials } });
  const requested: string[] = [];
  globalThis.fetch = (async (url: string) => {
    requested.push(url);
    const json = (v: unknown) => new Response(JSON.stringify(v));
    if (url.includes('fields=id,trashed')) return json({ trashed: false });
    return json({
      files: [
        driveFile('mid', '2026-12-02T09:15:00.000Z', '40'),
        driveFile('old', '2026-11-20T18:00:00.000Z', '12'),
        driveFile('new', '2026-12-06T07:45:30.000Z', '57'),
      ],
    });
  }) as typeof fetch;

  const files = await list();
  assert.deepEqual(files.map((f) => f.id), ['new', 'mid', 'old']);
  assert.deepEqual(files.map((f) => [f.size, f.dials]), [[2048, 57], [2048, 40], [2048, 12]], 'size and dials are numbers');
  assert.ok(requested.some((u) => u.includes('orderBy=createdTime desc')), 'Drive is still asked for newest first');
}

console.log('drive tests passed');
