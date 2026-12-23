// App state for the new tab page, held in signals. chrome.storage.local stays the source of truth:
// the page, the service worker, browser sync and other open tabs all write there, and every change
// comes back through storage.onChanged into these signals. Components read `.value` and redraw
// on their own when what they read changes.
import { batch, computed, signal } from '@preact/signals';
import type { CloudFile } from './drive.ts';
import { type Dial, emptyState, type Group, maskEmail, type RawState, type Settings, SYNC_WARN_BYTES, type State, type Thumbs } from './format.ts';
import { resolveLang } from './i18n/lang.ts';
import { dragging } from './sortable.ts';
import * as store from './store.ts';
import { remoteIncomplete } from './sync.ts';

export type SyncMeta = { lastJson?: string; last?: number; bytes?: number; error?: string | null };
/** Sync banners the user closed: `partial` is the `at` of the incomplete remote board it was closed for. */
export type SyncDismissed = { partial?: number; full?: true };
export type Kind = 'light' | 'dark';

export const board = signal<State>(emptyState());
export const thumbs = signal<Thumbs>({});
export const bgData = signal<string | null>(null);
/** Groups' own uploaded background images by group id. */
export const groupBgs = signal<Record<string, string>>({});
export const backupMeta = signal<store.BackupMeta>({});
export const syncMeta = signal<SyncMeta>({});
export const syncDismissed = signal<SyncDismissed>({});
/** `at` of another device's board that reached browser sync only partly, once it has been incomplete for 5 minutes. */
export const partialAt = signal<number | null>(null);
/** The connected Google account, already masked: the raw address never reaches page state. '' when unknown. */
export const maskedAccount = signal('');
export const cloudList = signal<CloudFile[] | null>(null);
/** The tile just added from the context menu, highlighted for a moment. */
export const addedDial = signal<string | null>(null);

// page-only UI state
export const settingsOpen = signal(false);
export const settingsTab = signal('layout');
/** In Auto mode, the theme kind last touched in settings is shown until the panel closes. */
export const previewKind = signal<Kind | null>(null);
export const dialEditor = signal<{ dial: Dial | null } | null>(null);
export const groupEditor = signal<{ group: Group | null } | null>(null);
/** The group being edited, so its theme shows on the page while the editor is open. */
export const groupPreview = signal<Group | null>(null);

const darkQuery = matchMedia('(prefers-color-scheme: dark)');
export const systemDark = signal(darkQuery.matches);
darkQuery.addEventListener('change', (e) => (systemDark.value = e.matches));

export const settings = computed(() => board.value.settings);
/** Browser sync is close to its limit, so a new device may not get the whole board. The 95% error replaces this warning. */
export const syncNearFull = computed(() => syncMeta.value.error !== 'msg.syncQuota' && (syncMeta.value.bytes ?? 0) >= SYNC_WARN_BYTES);
/** The language the Zemolu setting asks for, resolved against the browser: the page, the menu item name and the first group name all follow it. */
export const wantedLang = computed(() => resolveLang(board.value.settings.language, chrome.i18n.getUILanguage()));
export const currentGroupId = computed(() => {
  const { groups, settings } = board.value;
  return groups.some((g) => g.id === settings.lastGroup) ? settings.lastGroup! : groups[0].id;
});

/** The newest board that arrived during a drag and is not on screen yet. */
let arrived: State | undefined;

/** The one way to change the board: edit a copy, publish it, save it. The copy is of the newest board, so a drop does not
 *  undo what was written while it was dragged. */
export function update(edit: (draft: State) => void) {
  const next = structuredClone(arrived ?? board.value);
  edit(next);
  arrived = undefined; // only now: an edit that throws must not lose it
  board.value = next;
  return store.saveState(next);
}

export const setSetting = <K extends keyof Settings>(key: K, value: Settings[K]) =>
  update((s) => {
    s.settings[key] = value;
  });

export async function setThumb(id: string, data: string | null | undefined) {
  const next = { ...thumbs.value };
  if (data) next[id] = data;
  else delete next[id];
  thumbs.value = next;
  await (data ? store.setThumb(id, data) : store.removeThumb(id));
}

export async function setBg(data: string | null) {
  bgData.value = data;
  await store.setBg(data);
}

export async function setGroupBg(id: string, data: string | null) {
  const next = { ...groupBgs.value };
  if (data) next[id] = data;
  else delete next[id];
  groupBgs.value = next;
  await store.setGroupBg(id, data);
}

export async function loadAll() {
  const state = await store.loadState();
  const [t, bg, gbs, meta, { syncMeta: sm, syncDismissed: sd, added, driveAccount }] = await Promise.all([
    store.loadThumbs(state.dials.map((d) => d.id)),
    store.loadBg(),
    store.loadGroupBgs(state.groups.map((g) => g.id)),
    store.loadMeta(),
    chrome.storage.local.get<{ syncMeta?: SyncMeta; syncDismissed?: SyncDismissed; added?: string; driveAccount?: string }>(['syncMeta', 'syncDismissed', 'added', 'driveAccount']),
  ]);
  batch(() => {
    board.value = state;
    thumbs.value = t;
    bgData.value = bg;
    groupBgs.value = gbs;
    backupMeta.value = meta;
    syncMeta.value = sm || {};
    syncDismissed.value = sd || {};
    maskedAccount.value = maskEmail(driveAccount);
  });
  if (added) showAdded(added);
  void refreshPartial();
}

let partialTimer: ReturnType<typeof setTimeout> | undefined;
let partialRun = 0;

/**
 * Look at the remote board in browser sync and set `partialAt`. While another device's board is still within its
 * 5 minutes, one timer looks again when they are over; every call replaces it, and a stale read is dropped.
 */
async function refreshPartial() {
  const run = ++partialRun;
  clearTimeout(partialTimer);
  const [all, { deviceId }] = await Promise.all([chrome.storage.sync.get(null), chrome.storage.local.get<{ deviceId?: string }>('deviceId')]);
  if (run !== partialRun) return;
  const found = remoteIncomplete(all, deviceId ?? '');
  partialAt.value = found && found.wait === 0 ? found.at : null;
  if (found && found.wait > 0) partialTimer = setTimeout(refreshPartial, found.wait);
}

/** Highlight a tile added from the context menu once, then clear the signal so a redraw does not replay it. */
function showAdded(id: string) {
  if (document.hidden) return; // a background page keeps `added` for the next page that shows
  chrome.storage.local.remove('added');
  addedDial.value = id;
  setTimeout(() => {
    if (addedDial.value === id) addedDial.value = null;
  }, 1500);
}

/** Follow writes made by the service worker, browser sync and other tabs. */
export function followStorage() {
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'sync') return void refreshPartial();
    if (area !== 'local') return;
    if (changes.state) arrived = store.normalizeStored(changes.state.newValue as RawState);
    const apply = () => {
      // a redraw in the middle of a drag would fight the pointer; try again when it ends
      if (dragging) return void setTimeout(apply, 200);
      batch(() => {
        for (const [key, { newValue }] of Object.entries(changes)) {
          // unset: a drop has built on it, or a newer one is already on screen
          if (key === 'state') {
            if (arrived) board.value = arrived;
            arrived = undefined;
          } else if (key === 'added') newValue && showAdded(newValue as string);
          else if (key === 'bg') bgData.value = (newValue as string) || null;
          else if (key === 'backupMeta') backupMeta.value = (newValue as store.BackupMeta) || {};
          else if (key === 'syncMeta') syncMeta.value = (newValue as SyncMeta) || {};
          else if (key === 'syncDismissed') syncDismissed.value = (newValue as SyncDismissed) || {};
          else if (key === 'driveAccount') maskedAccount.value = maskEmail(newValue);
          else if (key.startsWith('gb:')) {
            const next = { ...groupBgs.value };
            if (newValue) next[key.slice(3)] = newValue as string;
            else delete next[key.slice(3)];
            groupBgs.value = next;
          } else if (key.startsWith('t:')) {
            const next = { ...thumbs.value };
            if (newValue) next[key.slice(2)] = newValue as string;
            else delete next[key.slice(2)];
            thumbs.value = next;
          }
        }
      });
    };
    apply();
  });
}
