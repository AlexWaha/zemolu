// node tests/drive.ts - the backup list order must not depend on what Drive returns; sign-in refusals read as a sentence
import assert from 'node:assert/strict';

// drive.ts reads the sign-in token and folder id from chrome.storage.local
const store: Record<string, unknown> = { driveToken: { token: 't', exp: Date.now() + 1e9 }, driveFolderId: 'f' };
const keys = (k: string | string[]) => (Array.isArray(k) ? k : [k]);
const ACCOUNT = 'a+b@example.test';
const flows: { url: URL; options: Record<string, unknown> }[] = [];
let flow: () => Promise<string | undefined> = async () => undefined;
(globalThis as any).chrome = {
  storage: {
    local: {
      get: async (k: string | string[]) => Object.fromEntries(keys(k).filter((x) => x in store).map((x) => [x, store[x]])),
      set: async (o: Record<string, unknown>) => void Object.assign(store, o),
      remove: async (k: string | string[]) => void keys(k).forEach((x) => delete store[x]),
    },
  },
  identity: {
    getRedirectURL: () => 'https://x.test/',
    launchWebAuthFlow: async (o: { url: string } & Record<string, unknown>) => {
      flows.push({ url: new URL(o.url), options: o });
      return flow();
    },
  },
};

const { newestFirst, list, connect, disconnect, REFUSALS, SIGN_IN_AGAIN } = await import('../src/drive.ts');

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

// Sign-in: a silent refusal reads as a sentence, an interactive error keeps Google's own text
{
  const SENTENCE = SIGN_IN_AGAIN;
  const expire = () => (store.driveToken = { token: 'old', exp: 0 });
  const fresh = 'https://x.test/#access_token=new&expires_in=3600';
  const realWarn = console.warn;
  const warns: unknown[][] = [];
  console.warn = (...args: unknown[]) => void warns.push(args);

  // interactive: prompt=select_account; silent: prompt=none, no authuser, no extra options
  flows.length = 0;
  flow = async () => fresh;
  globalThis.fetch = (async (url: string) => (url.includes('/about') ? new Response(JSON.stringify({ user: { emailAddress: ACCOUNT } })) : new Response(JSON.stringify({ trashed: false, files: [] })))) as typeof fetch;
  store.driveAccount = 'previous@example.test';
  await connect();
  assert.equal(store.driveAccount, ACCOUNT, 'email stored after connect');
  assert.equal(flows[0].url.searchParams.has('login_hint'), false, 'interactive request never carries a hint');
  assert.equal(flows[0].url.searchParams.get('prompt'), 'select_account');
  assert.equal(flows[0].options.interactive, true);
  expire();
  flows.length = 0;
  await list();
  const silent = flows[0];
  assert.equal(silent.options.interactive, false);
  assert.equal(silent.url.searchParams.get('prompt'), 'none');
  assert.equal(silent.url.searchParams.has('authuser'), false);
  assert.equal(silent.url.searchParams.get('login_hint'), ACCOUNT, 'silent request asks for the connected account');
  assert.ok(silent.url.search.includes('login_hint=a%2Bb%40example.test'), 'the + and @ are percent-encoded in the raw query');
  assert.deepEqual(Object.keys(silent.options).sort(), ['interactive', 'url']);

  // every silent refusal becomes the sentence and stays a real sign-in expiry
  const signIn = async (answer: () => Promise<string | undefined>) => {
    expire();
    flow = answer;
    return list().then(() => assert.fail('list must reject'), (e: Error & { expired: boolean }) => e);
  };
  for (const code of REFUSALS) {
    const e = await signIn(async () => 'https://x.test/#error=' + code);
    assert.equal(e.message, SENTENCE, code);
    assert.equal(e.expired, true, code);
    assert.equal(warns.length, 1, 'one warning per silent refusal: ' + code);
    assert.deepEqual(warns[0], ['Silent sign-in refused:', code]);
    warns.length = 0;
  }
  const chromeRefusal = await signIn(async () => {
    throw new Error('User interaction required.');
  });
  assert.equal(chromeRefusal.message, SENTENCE);
  assert.equal(chromeRefusal.expired, true);
  assert.equal(warns.length, 1, "one warning for Chrome's refusal");
  warns.length = 0;

  // other silent failures keep their own text and are not an expiry
  const offline = await signIn(async () => {
    throw new Error('Authorization page could not be loaded.');
  });
  assert.equal(offline.message, 'Authorization page could not be loaded.');
  assert.equal(offline.expired, false);
  const other = await signIn(async () => 'https://x.test/#error=server_error');
  assert.equal(other.message, 'server_error');
  assert.equal(other.expired, false);

  // interactive: Cancel on the consent screen keeps Google's own text, still an expiry flag as before
  flow = async () => 'https://x.test/#error=access_denied';
  const denied = await connect().then(() => assert.fail('connect must reject'), (e: Error & { expired: boolean }) => e);
  assert.equal(denied.message, 'access_denied');
  assert.equal(denied.expired, true);
  assert.equal(warns.length, 0, 'an interactive refusal is not logged');

  // a second 401 from Drive reads as the sentence too
  store.driveToken = { token: 'x', exp: Date.now() + 1e9 };
  globalThis.fetch = (async () => new Response('', { status: 401 })) as typeof fetch;
  flow = async () => fresh;
  const refused401 = await list().then(() => assert.fail('list must reject'), (e: Error & { expired: boolean }) => e);
  assert.equal(refused401.message, SENTENCE);
  assert.equal(refused401.expired, true);
  assert.deepEqual(warns, [['Google Drive answered 401 twice']], 'one warning for the double 401');
  warns.length = 0;

  // the folder check rethrows a sign-in problem instead of swallowing it: one silent sign-in per call
  store.driveFolderId = 'f';
  expire();
  flows.length = 0;
  flow = async () => 'https://x.test/#error=interaction_required';
  globalThis.fetch = (async () => new Response('{}')) as typeof fetch;
  await list().then(() => assert.fail('list must reject'), () => {});
  assert.equal(flows.length, 1);
  warns.length = 0;

  // the account lookup fails: connect still resolves, the old email is gone, silent requests go without a hint
  for (const [aboutFails, logged] of [
    [async () => new Response('', { status: 403 }), ['Account lookup failed:', 403]],
    [async () => Promise.reject(new Error('offline')), ['Account lookup failed:', 'offline']],
    [async () => new Response(JSON.stringify({ user: { emailAddress: '' } })), undefined],
  ] as const) {
    store.driveAccount = ACCOUNT;
    flow = async () => fresh;
    globalThis.fetch = (async (url: string) => (url.includes('/about') ? aboutFails() : new Response(JSON.stringify({ trashed: false, files: [] })))) as typeof fetch;
    warns.length = 0;
    await connect();
    assert.equal(store.driveAccount, undefined, 'no email stored');
    assert.deepEqual(warns, logged ? [logged] : [], 'the status or message is logged, never the email or token');
    warns.length = 0;
    expire();
    flows.length = 0;
    await list();
    assert.equal(flows[0].url.searchParams.has('login_hint'), false);
  }

  // a cancelled Reconnect keeps the old email hint
  store.driveAccount = ACCOUNT;
  flow = async () => 'https://x.test/#error=access_denied';
  await connect().then(() => assert.fail('connect must reject'), () => {});
  assert.equal(store.driveAccount, ACCOUNT, 'cancelled interactive sign-in keeps the stored account');

  // disconnect forgets the token and the account
  store.driveToken = { token: 'x', exp: Date.now() + 1e9 };
  store.driveAccount = ACCOUNT;
  globalThis.fetch = (async () => new Response('')) as typeof fetch;
  await disconnect();
  assert.equal(store.driveToken, undefined);
  assert.equal(store.driveAccount, undefined);
  assert.equal(store.driveFolderId, undefined);
  console.warn = realWarn;
}

console.log('drive tests passed');
