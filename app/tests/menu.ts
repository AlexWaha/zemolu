// node tests/menu.ts - the worker's right-click menu follows the Zemolu language: built on worker start, rebuilt when the stored state changes the items, never rebuilt for nothing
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

let uiLanguage = 'en-US';
let removeAllFails = false;
let removeAllDelay = 0;
const calls: string[] = []; // what the worker asked of chrome.contextMenus, in order
const noop = { addListener() {} };
let onChanged: (changes: Record<string, { newValue?: unknown }>, area: string) => void = () => {};
(globalThis as any).chrome = {
  i18n: { getUILanguage: () => uiLanguage },
  storage: { local, sync: {}, onChanged: { addListener: (f: typeof onChanged) => (onChanged = f) } },
  runtime: { onInstalled: noop, onStartup: noop, onMessage: noop },
  alarms: { get: async () => ({ periodInMinutes: 15 }), create() {}, onAlarm: noop },
  tabs: { onUpdated: noop },
  action: { onClicked: noop },
  contextMenus: {
    async removeAll() {
      calls.push('removeAll');
      if (removeAllDelay) await new Promise((r) => setTimeout(r, removeAllDelay));
      if (removeAllFails) throw new Error('the menu is busy');
    },
    create: (item: { id: string; title: string }) => void calls.push(`create ${item.id} ${item.title}`),
    onClicked: noop,
  },
};

const warned: string[] = [];
console.warn = (...args: unknown[]) => void warned.push(args.join(' '));
const unhandled: unknown[] = [];
process.on('unhandledRejection', (reason) => void unhandled.push(reason));

const { WORKER_STRINGS } = await import('../src/i18n/lang.ts');
const { emptyState } = await import('../src/format.ts');
const { saveState } = await import('../src/store.ts');
type State = ReturnType<typeof emptyState>;

// A few macrotask hops let the worker's promise chains (storage read, removeAll, create) run to the end
const settle = async () => {
  for (let i = 0; i < 8; i++) await new Promise((r) => setImmediate(r));
};
const take = () => calls.splice(0);
const stateWith = (language: string, extraGroups = 0): State => {
  const s = emptyState();
  s.settings.language = language as never;
  for (let i = 1; i <= extraGroups; i++) s.groups.push({ id: 'g' + i, title: 'Group ' + i });
  return s;
};
// What the page, a browser-sync pull or a restore does: write `state` to local storage; Chrome tells the worker
const change = (s: State, area = 'local') => onChanged({ state: { newValue: structuredClone(s) } }, area);
const single = (title: string) => ['removeAll', `create add-page ${title}`];

// Worker start on a fresh install: the first menu is in the browser language
uiLanguage = 'de-DE';
const WORKER = new URL('../src/background.ts', import.meta.url).href;
await import(WORKER);
await settle();
assert.deepEqual(take(), single(WORKER_STRINGS.de.ctxAddPage), 'worker start builds the menu in the browser language while the setting is auto');

// A language switch in settings rebuilds the whole menu with the new title
change(stateWith('ja'));
await settle();
assert.deepEqual(take(), single(WORKER_STRINGS.ja.ctxAddPage), 'switching to ja removes the old menu and creates it in ja');

// The same items again, and a state change that does not touch the items, do not rebuild
change(stateWith('ja'));
{
  const busy = stateWith('ja');
  busy.settings.columns = 7;
  busy.dials.push({ id: 'd1', groupId: busy.groups[0].id, title: 'A tile', url: 'https://a.example/', visits: 0, createdAt: 1 });
  change(busy);
}
await settle();
assert.deepEqual(take(), [], 'an unchanged items JSON does not touch chrome.contextMenus');

// Only the local area counts
change(stateWith('ko'), 'sync');
await settle();
assert.deepEqual(take(), [], 'a change in another storage area is ignored');

// A browser-sync pull or a restore that brings another language writes state to local storage: the same listener covers it
change(stateWith('ko'));
await settle();
assert.deepEqual(take(), single(WORKER_STRINGS.ko.ctxAddPage), 'a language that arrives through storage rebuilds the menu');

// With 2 or more groups the item is a submenu of them, rebuilt in the current language when the groups change
{
  const two = stateWith('ko', 1);
  change(two);
  await settle();
  assert.deepEqual(
    take(),
    ['removeAll', `create add-page ${WORKER_STRINGS.ko.ctxAddPage}`, `create add-page:${two.groups[0].id} Home`, 'create add-page:g1 Group 1'],
    'two groups: the parent item plus one child per group',
  );
  const nameless = stateWith('ko', 1);
  nameless.groups[1].title = ' ';
  change(nameless);
  await settle();
  assert.equal(take()[3], `create add-page:g1 ${WORKER_STRINGS.ko.groupFallback}`, 'a nameless group is titled in the Zemolu language');
}

// With the setting auto the menu follows the browser, with the pt-PT fallback of resolveLang and English for an unsupported language
uiLanguage = 'pt-PT';
change(stateWith('auto'));
await settle();
assert.deepEqual(take(), single(WORKER_STRINGS['pt-BR'].ctxAddPage), 'auto on a pt-PT browser gives pt-BR');
uiLanguage = 'nb';
change(stateWith('auto'));
await settle();
assert.deepEqual(take(), single(WORKER_STRINGS.en.ctxAddPage), 'a browser language without a table gives English');
change(stateWith('xx'));
await settle();
assert.deepEqual(take(), [], 'a junk setting behaves as auto: the items are the same, so nothing is rebuilt');

// Two quick changes are serialized: the first rebuild ends before the second one starts
removeAllDelay = 15;
change(stateWith('fr'));
change(stateWith('it'));
await new Promise((r) => setTimeout(r, 120));
removeAllDelay = 0;
assert.deepEqual(take(), [...single(WORKER_STRINGS.fr.ctxAddPage), ...single(WORKER_STRINGS.it.ctxAddPage)], 'removeAll, create, removeAll, create: never interleaved');

// A failed rebuild is logged, never an unhandled rejection, and the next trigger with the same items rebuilds
removeAllFails = true;
change(stateWith('pl'));
await settle();
assert.deepEqual(take(), ['removeAll'], 'a rejected removeAll stops the rebuild before any create');
assert.equal(warned.length, 1);
assert.match(warned[0], /Menu rebuild failed:.*the menu is busy/, 'the failure is logged with warn');
removeAllFails = false;
change(stateWith('pl'));
await settle();
assert.deepEqual(take(), single(WORKER_STRINGS.pl.ctxAddPage), 'the failed rebuild reset the key, so the same items are built on the next trigger');
change(stateWith('pl'));
await settle();
assert.deepEqual(take(), [], 'and then they stay quiet again');
assert.deepEqual(unhandled, [], 'no unhandled rejection');

// A worker restart (browser start, extension update, Chrome stopping the idle worker) starts with an empty last-built key:
// the menu is recreated from the stored state, in the stored language, whatever the browser language is
await saveState(stateWith('tr', 1));
uiLanguage = 'en-US';
await import(`${WORKER}?restart`);
await settle();
{
  const rebuilt = take();
  assert.equal(rebuilt[0], 'removeAll');
  assert.equal(rebuilt[1], `create add-page ${WORKER_STRINGS.tr.ctxAddPage}`, 'after a restart the title is the one of the stored language');
  assert.equal(rebuilt.length, 4, 'with its group submenu');
}
await saveState(stateWith('auto'));
uiLanguage = 'zh-TW';
await import(`${WORKER}?restart2`);
await settle();
assert.deepEqual(take(), single(WORKER_STRINGS['zh-CN'].ctxAddPage), 'a restart with auto on a zh-TW browser gives zh-CN');
assert.deepEqual(unhandled, [], 'no unhandled rejection after the restarts');

console.log('menu tests passed');
// background.ts armed its sync push timer on every state change above; the process has nothing else to wait for
process.exit(0);
