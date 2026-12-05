import { runBackup } from './js/backup.js';
import { hostOf, uid, urlMatches } from './js/format.js';
import { loadState, loadThumbs, saveState, setThumb } from './js/store.js';
import * as browserSync from './js/sync.js';

const PREVIEW_WIDTH = 480;
const REFRESH_AFTER = 14 * 24 * 3600 * 1000;

const checkBackup = () => runBackup().catch((e) => console.warn('Backup failed:', e.message));
const warn = (what) => (e) => console.warn(what, e.message);

chrome.runtime.onInstalled.addListener(async () => {
  chrome.contextMenus.create({ id: 'add-page', title: 'Add page to Zemolu', contexts: ['page'] });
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
let pushTimer;
let pullTimer;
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

function toBase64(buf) {
  let s = '';
  const bytes = new Uint8Array(buf);
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

async function capture(windowId) {
  const shot = await chrome.tabs.captureVisibleTab(windowId, { format: 'png' });
  const bmp = await createImageBitmap(await (await fetch(shot)).blob());
  const h = Math.round((bmp.height * PREVIEW_WIDTH) / bmp.width);
  const canvas = new OffscreenCanvas(PREVIEW_WIDTH, h);
  canvas.getContext('2d').drawImage(bmp, 0, 0, PREVIEW_WIDTH, h);
  const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.82 });
  return 'data:image/jpeg;base64,' + toBase64(await blob.arrayBuffer());
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Store a screenshot of the tab for the given dials, if the tab is still showing the same page. */
async function captureFor(tab, dialIds) {
  await sleep(1200); // let late content paint
  const now = await chrome.tabs.get(tab.id).catch(() => null);
  if (!now || !now.active || now.url !== tab.url) return;
  const image = await capture(tab.windowId);
  const state = await loadState();
  for (const id of dialIds) {
    const d = state.dials.find((x) => x.id === id);
    if (!d || d.thumb === 'custom') continue;
    await setThumb(id, image);
    d.thumb = 'capture';
    d.thumbAt = Date.now();
  }
  await saveState(state);
}

// Visiting a dial's site refreshes its preview when it is missing or old.
chrome.tabs.onUpdated.addListener(async (tabId, info, tab) => {
  if (info.status !== 'complete' || !tab.active || !/^https?:/.test(tab.url || '')) return;
  if (pendingRefresh.has(tabId)) return;
  const state = await loadState();
  const thumbs = await loadThumbs(state.dials.map((d) => d.id));
  const ids = state.dials
    .filter((d) => d.thumb !== 'custom')
    .filter((d) =>
      thumbs[d.id]
        ? Date.now() - (d.thumbAt || 0) > REFRESH_AFTER && urlMatches(d.url, tab.url)
        : urlMatches(d.url, tab.url, true))
    .map((d) => d.id);
  if (ids.length) captureFor(tab, ids).catch((e) => console.warn('Capture failed:', e.message));
});

// "Refresh preview": open the site, capture it, close the tab.
const pendingRefresh = new Set();

async function refreshPreview(dialId) {
  const state = await loadState();
  const dial = state.dials.find((d) => d.id === dialId);
  if (!dial) return;
  const [opener] = await chrome.tabs.query({ active: true, currentWindow: true });
  const tab = await chrome.tabs.create({ url: dial.url, active: true });
  pendingRefresh.add(tab.id);
  try {
    await new Promise((resolve) => {
      const done = (id, info) => {
        if (id === tab.id && info.status === 'complete') {
          chrome.tabs.onUpdated.removeListener(done);
          resolve();
        }
      };
      chrome.tabs.onUpdated.addListener(done);
      setTimeout(resolve, 20_000);
    });
    const loaded = await chrome.tabs.get(tab.id);
    if (dial.thumb === 'custom') {
      dial.thumb = undefined;
      await saveState(state);
    }
    await captureFor(loaded, [dialId]);
  } finally {
    pendingRefresh.delete(tab.id);
    await chrome.tabs.remove(tab.id).catch(() => {});
    if (opener) chrome.tabs.update(opener.id, { active: true }).catch(() => {});
  }
}

chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
  if (msg.type !== 'refreshPreview') return;
  refreshPreview(msg.dialId).then(() => reply(true), () => reply(false));
  return true;
});

// ---------- context menu ----------

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId !== 'add-page' || !/^https?:/.test(tab.url || '')) return;
  const state = await loadState();
  const groupId = state.groups.some((g) => g.id === state.settings.lastGroup) ? state.settings.lastGroup : state.groups[0].id;
  const dial = { id: uid(), groupId, title: tab.title || hostOf(tab.url), url: tab.url, visits: 0, createdAt: Date.now() };
  state.dials.push(dial);
  await saveState(state);
  captureFor(tab, [dial.id]).catch(() => {});
});
