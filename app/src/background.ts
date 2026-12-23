import { connected, deleteSurplus, disconnect, keepSurplus, migrateMeta, runBackup, updateMeta } from './backup.ts';
import { ADD_PAGE, addPageGroup, addPageMenu, adoptPreview, type Dial, hasLook, hostOf, isAuto, isInterstitial, type MsgError, older, type RawState, type State, uid, urlMatches } from './format.ts';
import { resolveLang, WORKER_STRINGS } from './i18n/lang.ts';
import { fetchOgImage, PREVIEW_WIDTH, resizeImage } from './site.ts';
import { type BackupMeta, loadState, loadThumbs, normalizeStored, saveState, setThumb } from './store.ts';
import * as browserSync from './sync.ts';

const REFRESH_AFTER = 14 * 24 * 3600 * 1000;

// The due check is cheap (no Drive call unless a backup is due), so it runs often: a daily backup then
// happens within minutes of the 24 h mark instead of hours after it.
const BACKUP_CHECK_MINUTES = 15;

// A `msg.*` key says little alone, so the console line carries its params too.
const errorText = (e: Error) => ((e as MsgError).params ? `${e.message} ${JSON.stringify((e as MsgError).params)}` : e.message);
const checkBackup = () => runBackup().catch((e) => console.warn('Backup failed:', errorText(e)));
const warn = (what: string) => (e: Error) => console.warn(what, errorText(e));

chrome.runtime.onInstalled.addListener(async ({ reason, previousVersion }) => {
  // before 0.8.1 screenshots were stored 480 px wide: let the next visit to each site take a sharp one
  if (reason === 'update' && previousVersion && older(previousVersion, '0.8.1')) {
    const state = await loadState();
    for (const d of state.dials) if (d.thumb === 'capture') d.thumbAt = 0;
    await saveState(state);
  }
  if (reason === 'update') migrateMeta(previousVersion).catch(warn('Backup meta migration failed:'));
  await browserSync.restoreIfEmpty().catch(warn('Sync restore failed:'));
  // chunks are smaller since 0.11.2: re-upload the board once, on the update from an older version
  if (reason === 'update' && previousVersion && older(previousVersion, '0.11.2')) browserSync.push(true).catch(warn('Sync push failed:'));
  checkBackup();
});
// Chrome may drop alarms when the browser restarts, and installs from before this version have a 6 h one.
chrome.alarms.get('backup').then((a) => {
  if (a?.periodInMinutes !== BACKUP_CHECK_MINUTES) chrome.alarms.create('backup', { periodInMinutes: BACKUP_CHECK_MINUTES });
});
chrome.runtime.onStartup.addListener(() => {
  browserSync.pull().catch(warn('Sync pull failed:'));
  checkBackup();
});
chrome.alarms.onAlarm.addListener((a) => a.name === 'backup' && checkBackup());

// Browser sync: push local edits (debounced), pull edits made on other devices.
let pushTimer: ReturnType<typeof setTimeout> | undefined;
let pullTimer: ReturnType<typeof setTimeout> | undefined;
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.state) {
    syncMenu(normalizeStored(changes.state.newValue as RawState));
    clearTimeout(pushTimer);
    pushTimer = setTimeout(() => browserSync.push().catch(warn('Sync push failed:')), 3000);
  }
  if (area === 'sync' && Object.keys(changes).some((k) => k.startsWith('sd:'))) {
    clearTimeout(pullTimer);
    pullTimer = setTimeout(() => browserSync.pull().catch(warn('Sync pull failed:')), 1000);
  }
});

// ---------- previews ----------

const CAPTURE_TIMEOUT = 5000; // captureVisibleTab never answers for a window Chrome has stopped painting
const FLASH_MS = 250; // how long the capture window is in front before the shot: enough frames for the page to paint (a blank frame was seen at 0 ms, 50 ms was enough in measurements, the rest is margin for slower machines)

async function capture(windowId: number): Promise<string> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => (timer = setTimeout(() => reject(new Error('Capture timed out')), CAPTURE_TIMEOUT)));
  const shot = await Promise.race([chrome.tabs.captureVisibleTab(windowId, { format: 'png' }), timeout]).finally(() => clearTimeout(timer));
  return resizeImage(await (await fetch(shot)).blob(), PREVIEW_WIDTH, 'image/jpeg');
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const SETTLE_QUIET = 1500; // the tab must stay loaded this long before the shot
const SETTLE_MAX = 30_000; // bot checks and preloaders may take a while, but the wait is bounded

/**
 * Wait until the tab has really settled: loaded, on a real page (not a bot check) and not navigating
 * for SETTLE_QUIET. A reload or redirect after the first "complete" restarts the wait.
 * Returns the tab as it finally is, or null on timeout or a closed tab.
 */
async function settled(tabId: number): Promise<chrome.tabs.Tab | null> {
  let quietSince = Date.now();
  const restart = (id: number, info: chrome.tabs.OnUpdatedInfo) => {
    if (id === tabId && info.status === 'loading') quietSince = Date.now();
  };
  chrome.tabs.onUpdated.addListener(restart);
  try {
    for (const end = Date.now() + SETTLE_MAX; Date.now() < end; await sleep(250)) {
      const tab = await chrome.tabs.get(tabId).catch(() => null);
      if (!tab) return null;
      if (tab.status !== 'complete' || !/^https?:/.test(tab.url || '') || isInterstitial(tab.title, tab.url)) quietSince = Date.now();
      else if (Date.now() - quietSince >= SETTLE_QUIET) return tab;
    }
    return null;
  } finally {
    chrome.tabs.onUpdated.removeListener(restart);
  }
}

/**
 * Store a new preview. Tiles whose look the user picked themselves are skipped, unless the user asked
 * for this very refresh (`force`).
 */
async function savePreview(dialIds: string[], image: string, kind: 'capture' | 'og', force = false) {
  const state = await loadState();
  for (const id of dialIds) {
    const d = state.dials.find((x) => x.id === id);
    if (!d || !adoptPreview(d, kind, force)) continue;
    await setThumb(id, image);
  }
  await saveState(state);
}

/**
 * Does the site answer at all? A tab on Chrome's error page (net::ERR_*) looks loaded and reports the site's own URL,
 * so only a network-level request tells a real page from an error page. HTTP error statuses count as reachable:
 * that page rendered. Known limitation: reachable by fetch but blocked in the tab.
 */
const reachable = (url: string) =>
  fetch(new URL(url).origin, { credentials: 'omit', signal: AbortSignal.timeout(SETTLE_MAX) }).then(
    (res) => (res.body?.cancel().catch(() => {}), true),
    () => false,
  );

const capturing = new Set<number>();

/**
 * Screenshot the user's tab for the given dials once it has settled, if it still shows the same site.
 * Sites redirect after loading (site.com -> www.site.com), so the host is compared where the tab ended up.
 */
async function captureFor(tab: chrome.tabs.Tab, dialIds: string[]): Promise<boolean> {
  if (capturing.has(tab.id!)) return false;
  capturing.add(tab.id!);
  try {
    const up = reachable(tab.url!);
    const settledTab = await settled(tab.id!);
    // the probe can outlast the settle wait: look at the tab again right before the shot
    const now = settledTab && (await up) ? await chrome.tabs.get(tab.id!).catch(() => null) : null;
    if (!now?.active || hostOf(now.url!) !== hostOf(tab.url!)) return false;
    await savePreview(dialIds, await capture(now.windowId), 'capture');
    return true;
  } finally {
    capturing.delete(tab.id!);
  }
}

// Visiting a dial's site refreshes its preview when it is missing, an og:image or old.
chrome.tabs.onUpdated.addListener(async (tabId, info, tab) => {
  if (info.status !== 'complete' || !tab.active || !/^https?:/.test(tab.url || '') || isInterstitial(tab.title, tab.url)) return;
  if (pendingRefresh.has(tabId)) return;
  const state = await loadState();
  const thumbs = await loadThumbs(state.dials.map((d) => d.id));
  const ids = state.dials
    .filter(isAuto)
    .filter((d) =>
      thumbs[d.id] && d.thumb === 'capture'
        ? Date.now() - (d.thumbAt || 0) > REFRESH_AFTER && urlMatches(d.url, tab.url!)
        : urlMatches(d.url, tab.url!, true))
    .map((d) => d.id);
  if (ids.length) captureFor(tab, ids).catch((e) => console.warn('Capture failed:', e.message));
});

// "Refresh preview": open the site in its own window, capture it, close the window.
// A separate window leaves the user's tabs alone and gives every preview the same size.
// The window loads unfocused, behind the user's window. Chrome stops painting a covered window and captureVisibleTab
// then hangs, so the window comes to the front only for the shot (FLASH_MS) and the user's window gets focus back.
// Falls back to the page's og:image.
const pendingRefresh = new Set<number>();

// One capture window at a time: two refreshes would otherwise open two windows that cover each other.
let refreshQueue: Promise<unknown> = Promise.resolve();
function refreshPreview(dialId: string): Promise<boolean> {
  const run = refreshQueue.then(() => captureWindow(dialId));
  refreshQueue = run.catch(() => {});
  return run;
}

async function captureWindow(dialId: string): Promise<boolean> {
  const state = await loadState();
  const dial = state.dials.find((d) => d.id === dialId);
  if (!dial || !/^https?:/.test(dial.url)) return false;
  // an existing image or picked look is only replaced by a new screenshot: og:image is a fallback for a tile that has none
  const had = hasLook(dial, (await loadThumbs([dialId]))[dialId]);
  const up = reachable(dial.url);
  let user: chrome.windows.Window | null = null; // the focused window the flash covered, set only when a flash happens
  const win = (await chrome.windows.create({ url: dial.url, type: 'popup', width: 1280, height: 800, focused: false }))!;
  const tab = win.tabs![0];
  pendingRefresh.add(tab.id!);
  let image: string | undefined;
  try {
    // The window is ours, so wherever the site finally settles is what gets captured.
    if ((await settled(tab.id!)) && (await up)) {
      const last = await chrome.windows.getLastFocused().catch(() => null);
      if (last?.focused) user = last;
      await chrome.windows.update(win.id!, { focused: true });
      await sleep(FLASH_MS);
      image = await capture(win.id!);
    }
  } catch (e) {
    console.warn('Capture failed:', (e as Error).message);
  } finally {
    pendingRefresh.delete(tab.id!);
    await chrome.windows.remove(win.id!).catch(() => {});
    if (user?.id != null) await chrome.windows.update(user.id, { focused: true }).catch(() => {}); // the window may be gone
  }
  let ok = false;
  if (image) {
    try {
      await savePreview([dialId], image, 'capture', true);
      ok = true;
    } catch (e) {
      console.warn('Capture failed:', (e as Error).message);
    }
  }
  return ok || (!had && ogPreview(dialId));
}

async function ogPreview(dialId: string): Promise<boolean> {
  const dial = (await loadState()).dials.find((d) => d.id === dialId);
  const image = dial && (await fetchOgImage(dial.url));
  if (!image) return false;
  await savePreview([dialId], image, 'og');
  return true;
}

type Message =
  | { type: 'refreshPreview' | 'ogPreview'; dialId: string }
  | { type: 'backup'; force: boolean }
  | { type: 'keepSurplus' | 'deleteSurplus'; ids: string[] }
  | { type: 'connected' | 'disconnect' }
  | { type: 'meta'; patch: BackupMeta };

chrome.runtime.onMessage.addListener((msg: Message, _sender, reply) => {
  // The page asks instead of touching Drive itself: backups, "Keep them" and "Delete them" then all go through
  // the worker's one-at-a-time queue, and so does every other write to backupMeta.
  const fail = (e: Error) => reply({ error: e.message, errorParams: (e as MsgError).params });
  if (msg.type === 'backup') {
    runBackup({ force: msg.force }).then((r) => reply('skipped' in r ? { skipped: r.skipped } : {}), fail);
    return true;
  }
  if (msg.type === 'keepSurplus') {
    keepSurplus(msg.ids).then(() => reply({}), fail);
    return true;
  }
  if (msg.type === 'connected' || msg.type === 'disconnect' || msg.type === 'meta') {
    (msg.type === 'meta' ? updateMeta(msg.patch) : msg.type === 'connected' ? connected() : disconnect()).then(() => reply({}), fail);
    return true;
  }
  if (msg.type === 'deleteSurplus') {
    deleteSurplus(msg.ids).then(reply, fail);
    return true;
  }
  if (msg.type !== 'refreshPreview' && msg.type !== 'ogPreview') return;
  const run = msg.type === 'refreshPreview' ? refreshPreview : ogPreview;
  run(msg.dialId).then(reply, () => reply(false));
  return true;
});

// Toolbar button: open Zemolu in a new tab.
chrome.action.onClicked.addListener(() => chrome.tabs.create({}));

// ---------- context menu ----------

// With 2 or more groups the item is a submenu of them, so it is rebuilt whenever the groups change.
let menuKey = '';
let menuQueue = Promise.resolve();
function syncMenu(state: State) {
  const w = WORKER_STRINGS[resolveLang(state.settings.language, chrome.i18n.getUILanguage())];
  const items = addPageMenu(state.groups, w.ctxAddPage, w.groupFallback);
  if (JSON.stringify(items) === menuKey) return;
  menuKey = JSON.stringify(items);
  menuQueue = menuQueue.then(async () => {
    await chrome.contextMenus.removeAll();
    for (const item of items) chrome.contextMenus.create({ ...item, contexts: ['page'] });
  }).catch((e: Error) => {
    console.warn('Menu rebuild failed:', e.message);
    menuKey = ''; // the next state change rebuilds
  });
}
loadState().then(syncMenu);

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (!tab?.url || !String(info.menuItemId).startsWith(ADD_PAGE) || !/^https?:/.test(tab.url)) return;
  const state = await loadState();
  const groupId = addPageGroup(info.menuItemId, state);
  const dial: Dial = { id: uid(), groupId, title: tab.title || hostOf(tab.url), url: tab.url, visits: 0, createdAt: Date.now() };
  state.dials.push(dial);
  state.settings.lastGroup = groupId; // the page opens on the group the tile went to
  await saveState(state);
  await chrome.storage.local.set({ added: dial.id }); // the page highlights this tile once
  captureFor(tab, [dial.id]).catch(() => {});
});
