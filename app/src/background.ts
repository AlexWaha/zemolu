import { runBackup } from './backup.ts';
import { type Dial, hostOf, uid, urlMatches } from './format.ts';
import { fetchOgImage, PREVIEW_WIDTH, resizeImage } from './site.ts';
import { loadState, loadThumbs, saveState, setThumb } from './store.ts';
import * as browserSync from './sync.ts';

const REFRESH_AFTER = 14 * 24 * 3600 * 1000;

const checkBackup = () => runBackup().catch((e) => console.warn('Backup failed:', e.message));
const warn = (what: string) => (e: Error) => console.warn(what, e.message);

/** Is version `v` lower than `than` (x.y.z)? */
const older = (v: string, than: string) => {
  const a = v.split('.').map(Number);
  const b = than.split('.').map(Number);
  const i = a.findIndex((n, k) => n !== b[k]);
  return i >= 0 && a[i] < b[i];
};

chrome.runtime.onInstalled.addListener(async ({ reason, previousVersion }) => {
  chrome.contextMenus.create({ id: 'add-page', title: 'Add page to Zemolu', contexts: ['page'] });
  // before 0.8.1 screenshots were stored 480 px wide: let the next visit to each site take a sharp one
  if (reason === 'update' && previousVersion && older(previousVersion, '0.8.1')) {
    const state = await loadState();
    for (const d of state.dials) if (d.thumb === 'capture') d.thumbAt = 0;
    await saveState(state);
  }
  chrome.alarms.create('backup', { periodInMinutes: 360 });
  await browserSync.restoreIfEmpty().catch(warn('Sync restore failed:'));
  checkBackup();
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
    clearTimeout(pushTimer);
    pushTimer = setTimeout(() => browserSync.push().catch(warn('Sync push failed:')), 3000);
  }
  if (area === 'sync' && Object.keys(changes).some((k) => k.startsWith('sd:'))) {
    clearTimeout(pullTimer);
    pullTimer = setTimeout(() => browserSync.pull().catch(warn('Sync pull failed:')), 1000);
  }
});

// ---------- previews ----------

/** Tiles whose look the user picked themselves are never replaced by screenshots. */
const isAuto = (d: Dial) => !d.thumb || d.thumb === 'capture' || d.thumb === 'og';

async function capture(windowId: number): Promise<string> {
  const shot = await chrome.tabs.captureVisibleTab(windowId, { format: 'png' });
  return resizeImage(await (await fetch(shot)).blob(), PREVIEW_WIDTH, 'image/jpeg');
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const originOf = (url = '') => {
  try {
    return new URL(url).origin;
  } catch {
    return undefined;
  }
};

async function savePreview(dialIds: string[], image: string, kind: 'capture' | 'og') {
  const state = await loadState();
  for (const id of dialIds) {
    const d = state.dials.find((x) => x.id === id);
    if (!d || !isAuto(d)) continue;
    await setThumb(id, image);
    d.thumb = kind;
    d.thumbAt = Date.now();
  }
  await saveState(state);
}

/**
 * Screenshot the tab for the given dials if it still shows the same site.
 * Sites often rewrite the URL right after loading, so only the origin has to match.
 */
async function captureFor(tab: chrome.tabs.Tab, dialIds: string[]): Promise<boolean> {
  await sleep(1200); // let late content paint
  const now = await chrome.tabs.get(tab.id!).catch(() => null);
  if (!now?.active || originOf(now.url) !== originOf(tab.url)) return false;
  await savePreview(dialIds, await capture(tab.windowId), 'capture');
  return true;
}

// Visiting a dial's site refreshes its preview when it is missing, an og:image or old.
chrome.tabs.onUpdated.addListener(async (tabId, info, tab) => {
  if (info.status !== 'complete' || !tab.active || !/^https?:/.test(tab.url || '')) return;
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
// Falls back to the page's og:image.
const pendingRefresh = new Set<number>();

async function refreshPreview(dialId: string): Promise<boolean> {
  const state = await loadState();
  const dial = state.dials.find((d) => d.id === dialId);
  if (!dial) return false;
  if (!isAuto(dial)) {
    dial.thumb = undefined;
    await saveState(state);
  }
  const win = (await chrome.windows.create({ url: dial.url, type: 'popup', width: 1280, height: 800, focused: true }))!;
  const tab = win.tabs![0];
  pendingRefresh.add(tab.id!);
  let ok = false;
  try {
    await new Promise<void>((resolve) => {
      const done = (id: number, info: chrome.tabs.OnUpdatedInfo) => {
        if (id === tab.id && info.status === 'complete') {
          chrome.tabs.onUpdated.removeListener(done);
          resolve();
        }
      };
      chrome.tabs.onUpdated.addListener(done);
      setTimeout(resolve, 20_000);
    });
    ok = await captureFor(await chrome.tabs.get(tab.id!), [dialId]).catch((e) => {
      console.warn('Capture failed:', e.message);
      return false;
    });
  } finally {
    pendingRefresh.delete(tab.id!);
    await chrome.windows.remove(win.id!).catch(() => {});
  }
  return ok || ogPreview(dialId);
}

async function ogPreview(dialId: string): Promise<boolean> {
  const dial = (await loadState()).dials.find((d) => d.id === dialId);
  const image = dial && (await fetchOgImage(dial.url));
  if (!image) return false;
  await savePreview([dialId], image, 'og');
  return true;
}

type Message = { type: 'refreshPreview' | 'ogPreview'; dialId: string };

chrome.runtime.onMessage.addListener((msg: Message, _sender, reply) => {
  const run = msg.type === 'refreshPreview' ? refreshPreview : msg.type === 'ogPreview' ? ogPreview : null;
  if (!run) return;
  run(msg.dialId).then(reply, () => reply(false));
  return true;
});

// Toolbar button: open Zemolu in a new tab.
chrome.action.onClicked.addListener(() => chrome.tabs.create({}));

// ---------- context menu ----------

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (!tab?.url || info.menuItemId !== 'add-page' || !/^https?:/.test(tab.url)) return;
  const state = await loadState();
  const last = state.settings.lastGroup;
  const groupId = last && state.groups.some((g) => g.id === last) ? last : state.groups[0].id;
  const dial: Dial = { id: uid(), groupId, title: tab.title || hostOf(tab.url), url: tab.url, visits: 0, createdAt: Date.now() };
  state.dials.push(dial);
  await saveState(state);
  captureFor(tab, [dial.id]).catch(() => {});
});
