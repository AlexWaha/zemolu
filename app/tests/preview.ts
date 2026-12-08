// node tests/preview.ts - "Refresh preview" in the worker never removes or replaces a tile's current image unless a new screenshot was taken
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
const data: Data = {};
const keysOf = (keys: string | string[] | null) => (keys == null ? Object.keys(data) : typeof keys === 'string' ? [keys] : keys);
const local = {
  async get(keys: string | string[] | null) { return Object.fromEntries(keysOf(keys).filter((k) => k in data).map((k) => [k, structuredClone(data[k])])); },
  async set(items: Data) { Object.assign(data, structuredClone(items)); },
  async remove(keys: string | string[]) { for (const k of keysOf(keys)) delete data[k]; },
};

// What the fake browser does when the worker opens the tile's site in its own window
const site = { tab: 'closed' as 'closed' | 'loaded', capture: 'fails' as 'fails' | 'works' | 'hangs', hasOgImage: true, reachable: true, status: 200, active: true, url: 'https://a.example/', probeDelay: 0, userFocused: true, restoreFails: false };
const noop = { addListener() {}, removeListener() {} };
// background.ts registers its visit listener first; settled() adds and removes short-lived ones after it
const tabListeners: Array<(id: number, info: object, tab: object) => unknown> = [];
const onUpdated = { addListener: (f: (typeof tabListeners)[number]) => tabListeners.push(f), removeListener: (f: (typeof tabListeners)[number]) => void tabListeners.splice(tabListeners.indexOf(f), 1) };
const opened: chrome.windows.CreateData[] = [];
const events: string[] = []; // what the worker did to windows and the shot, in order
const USER_WINDOW = 7;
let onMessage: (msg: unknown, sender: unknown, reply: (r: unknown) => void) => unknown = () => {};
(globalThis as any).chrome = {
  i18n: { getUILanguage: () => 'en-US' },
  storage: { local, sync: {}, onChanged: noop },
  runtime: { onInstalled: noop, onStartup: noop, onMessage: { addListener: (f: typeof onMessage) => (onMessage = f) } },
  alarms: { get: async () => ({ periodInMinutes: 15 }), create() {}, onAlarm: noop },
  tabs: {
    onUpdated,
    get: async () => {
      if (site.tab === 'closed') throw new Error('No tab with id');
      return { id: 10, status: 'complete', url: site.url, title: 'A', active: site.active, windowId: 1 };
    },
    captureVisibleTab: async () => {
      events.push('capture');
      if (site.capture === 'fails') throw new Error('Cannot capture');
      if (site.capture === 'hangs') return new Promise<string>(() => {});
      return 'data:image/png;base64,AAAA';
    },
    create() {},
  },
  windows: {
    getLastFocused: async () => ({ id: USER_WINDOW, focused: site.userFocused }),
    create: async (o: chrome.windows.CreateData) => (opened.push(o), events.push('create'), { id: 1, tabs: [{ id: 10 }] }),
    update: async (id: number) => {
      events.push(id === USER_WINDOW ? 'focus user' : 'focus capture window');
      if (id === USER_WINDOW && site.restoreFails) throw new Error('No window with id');
    },
    remove: async () => void events.push('remove'),
  },
  action: { onClicked: noop },
  contextMenus: { create() {}, removeAll: async () => {}, onClicked: noop },
};
globalThis.fetch = (async (url: string) => {
  if (url.startsWith('data:') || url.endsWith('.png')) return new Response(new Blob(['x'], { type: 'image/png' }));
  if (site.probeDelay) await new Promise((r) => setTimeout(r, site.probeDelay));
  if (!site.reachable) throw new TypeError('fetch failed');
  const html = site.hasOgImage ? '<head><meta property="og:image" content="/og.png"></head>' : '<head><title>A</title></head>';
  return new Response(html, { status: site.status, headers: { 'content-type': 'text/html' } });
}) as typeof fetch;
(globalThis as any).createImageBitmap = async () => ({ width: 100, height: 50 });
(globalThis as any).OffscreenCanvas = class {
  getContext() { return { drawImage() {} }; }
  async convertToBlob({ type }: { type: string }) { return new Blob(['new'], { type }); }
};

await import('../src/background.ts');
const { emptyState } = await import('../src/format.ts');
const store = await import('../src/store.ts');

const OLD = 'data:image/png;base64,OLD';
async function seed(extra: Record<string, unknown>, image?: string) {
  const s = emptyState();
  s.dials.push({ id: 'a', groupId: s.groups[0].id, title: 'A', url: 'https://a.example/', visits: 0, createdAt: 1, ...extra });
  await store.saveState(s);
  if (image) await store.setThumb('a', image);
  else await store.removeThumb('a');
}
const refresh = (type: 'refreshPreview' | 'ogPreview' = 'refreshPreview') => new Promise<unknown>((done) => onMessage({ type, dialId: 'a' }, {}, done));
const dial = async () => (await store.loadState()).dials[0];
const stored = async () => (await store.loadThumbs(['a'])).a;

// The site cannot be captured (window closed, bot check, timeout) and has a share image: the old image stays
for (const thumb of ['capture', 'og', 'icon', 'custom'] as const) {
  await seed({ thumb, thumbAt: 5 }, OLD);
  assert.equal(await refresh(), false, thumb);
  assert.equal(await stored(), OLD, `failed refresh keeps the ${thumb} image`);
  assert.equal((await dial()).thumb, thumb, `failed refresh keeps the ${thumb} look`);
}
await seed({ thumb: 'emoji', emoji: '\u{1F680}' });
assert.equal(await refresh(), false);
assert.equal((await dial()).thumb, 'emoji', 'failed refresh keeps the emoji look');
assert.equal((await dial()).emoji, '\u{1F680}');
assert.equal(await stored(), undefined, 'and does not give an emoji tile a share image');
await seed({ image: 'https://cdn.example/i.png' });
assert.equal(await refresh(), false);
assert.equal((await dial()).image, 'https://cdn.example/i.png', 'an imported image URL is kept too');
assert.equal(await stored(), undefined);

// A tile with no image at all still falls back to the share image
await seed({});
assert.equal(await refresh(), true);
assert.equal((await dial()).thumb, 'og');
assert.ok(await stored(), 'share image stored for a tile that had none');

// The window opened but the screenshot call failed
site.tab = 'loaded';
await seed({ thumb: 'icon' }, OLD);
assert.equal(await refresh(), false);
assert.equal(await stored(), OLD, 'icon survives a failed screenshot call');
assert.equal((await dial()).thumb, 'icon');

// A screenshot that was taken replaces whatever the tile had, whatever its look
site.capture = 'works';
opened.length = 0;
events.length = 0;
await seed({ thumb: 'capture' }, OLD);
assert.equal(await refresh(), true);
assert.equal(opened[0]?.focused, false, 'the capture window loads unfocused');
assert.deepEqual(events, ['create', 'focus capture window', 'capture', 'remove', 'focus user'], 'in front only for the shot, then the user gets focus back');
await seed({ thumb: 'emoji', emoji: '\u{1F680}', image: 'https://cdn.example/i.png' }, OLD);
assert.equal(await refresh(), true);
assert.equal((await dial()).thumb, 'capture');
assert.equal((await dial()).emoji, undefined);
assert.equal((await dial()).image, undefined);
assert.notEqual(await stored(), OLD, 'the new screenshot replaced the old image');

// Chrome stopped painting the window and captureVisibleTab never answers: the old image stays, the window closes, the user gets focus back
{
  const realSetTimeout = globalThis.setTimeout;
  globalThis.setTimeout = ((f: () => void, ms?: number, ...a: unknown[]) => realSetTimeout(f, ms === 5000 ? 20 : ms, ...a)) as typeof setTimeout; // the 5 s capture timeout, shortened
  site.capture = 'hangs';
  events.length = 0;
  await seed({ thumb: 'capture' }, OLD);
  assert.equal(await refresh(), false);
  assert.equal(await stored(), OLD, 'a hung capture keeps the old image');
  assert.deepEqual(events, ['create', 'focus capture window', 'capture', 'remove', 'focus user']);
  globalThis.setTimeout = realSetTimeout;
  site.capture = 'works';
}

// A refresh that never reaches the shot (tab never loaded) never touches focus
site.tab = 'closed';
events.length = 0;
await seed({ thumb: 'capture' }, OLD);
assert.equal(await refresh(), false);
assert.deepEqual(events, ['create', 'remove']);
site.tab = 'loaded';

// The user's window was not focused (another app was in front): the flash does not hand focus to it afterwards
site.userFocused = false;
events.length = 0;
await seed({ thumb: 'capture' }, OLD);
assert.equal(await refresh(), true);
assert.deepEqual(events, ['create', 'focus capture window', 'capture', 'remove']);
site.userFocused = true;

// The user's window is gone when focus is handed back: nothing throws and the new screenshot is still saved
site.restoreFails = true;
await seed({ thumb: 'capture' }, OLD);
assert.equal(await refresh(), true);
assert.notEqual(await stored(), OLD, 'a failed focus restore does not lose the screenshot');
site.restoreFails = false;

// Two refreshes at once run one after the other: never two capture windows open together
events.length = 0;
await seed({ thumb: 'capture' }, OLD);
assert.deepEqual(await Promise.all([refresh(), refresh()]), [true, true]);
assert.deepEqual(events.filter((e) => e === 'create' || e === 'remove'), ['create', 'remove', 'create', 'remove']);

// The tab shows Chrome's error page (the site does not answer): it looks loaded, but the old image stays
site.reachable = false;
await seed({ thumb: 'capture' }, OLD);
assert.equal(await refresh(), false);
assert.equal(await stored(), OLD, 'an unreachable site never replaces the image with the error page');
assert.equal((await dial()).thumb, 'capture');

// An HTTP error status is a page that rendered: the screenshot is real
site.reachable = true;
site.status = 503;
await seed({ thumb: 'capture' }, OLD);
assert.equal(await refresh(), true);
assert.notEqual(await stored(), OLD);
site.status = 200;

// The visit-triggered share image (ogPreview) never takes over a look the user picked
site.hasOgImage = true;
await seed({ thumb: 'icon' }, OLD);
await refresh('ogPreview');
assert.equal(await stored(), OLD);
assert.equal((await dial()).thumb, 'icon');

// The user visits the site: the worker captures the tab in place (captureFor)
const visit = tabListeners[0];
const visitSite = async () => {
  await visit(10, { status: 'complete' }, { id: 10, status: 'complete', url: 'https://a.example/', title: 'A', active: true, windowId: 1 });
  await new Promise((r) => setTimeout(r, 2200)); // the tab must stay loaded for 1.5 s before the shot
};
site.tab = 'loaded';
site.capture = 'works';
site.reachable = false;
await seed({ thumb: 'capture', thumbAt: 5 }, OLD);
await visitSite();
assert.equal(await stored(), OLD, 'visiting an unreachable site keeps the old capture');
assert.equal((await dial()).thumbAt, 5);

site.reachable = true;
await seed({ thumb: 'capture', thumbAt: 5 }, OLD);
await visitSite();
assert.notEqual(await stored(), OLD, 'visiting a reachable site replaces the old capture');
assert.ok((await dial()).thumbAt! > 5);

// the probe is slower than the settle wait, and the user switches tabs while it is still running
site.probeDelay = 3000;
await seed({ thumb: 'capture', thumbAt: 5 }, OLD);
setTimeout(() => (site.active = false), 2300);
await visitSite();
await new Promise((r) => setTimeout(r, 1500));
assert.equal(await stored(), OLD, 'a tab the user switched away from during the probe is not captured');
site.active = true;
site.probeDelay = 0;

site.url = 'https://b.example/'; // the tab ended up on another site
await seed({ thumb: 'capture', thumbAt: 5 }, OLD);
await visitSite();
assert.equal(await stored(), OLD, 'a tab on another site is not captured');
site.url = 'https://a.example/';

console.log('preview tests passed');
