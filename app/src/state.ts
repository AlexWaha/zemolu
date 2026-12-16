// App state for the new tab page, held in signals. chrome.storage.local stays the source of truth:
// the page, the service worker, browser sync and other open tabs all write there, and every change
// comes back through storage.onChanged into these signals. Components read `.value` and redraw
// on their own when what they read changes.
import { batch, computed, signal } from '@preact/signals';
import type { CloudFile } from './drive.ts';
import { type Dial, emptyState, type Group, maskEmail, type RawState, type Settings, type State, type Thumbs } from './format.ts';
import { resolveLang } from './i18n/lang.ts';
import { dragging } from './sortable.ts';
import * as store from './store.ts';

export type SyncMeta = { last?: number; bytes?: number; error?: string | null };
export type Kind = 'light' | 'dark';

export const board = signal<State>(emptyState());
export const thumbs = signal<Thumbs>({});
export const bgData = signal<string | null>(null);
/** Groups' own uploaded background images by group id. */
export const groupBgs = signal<Record<string, string>>({});
export const backupMeta = signal<store.BackupMeta>({});
export const syncMeta = signal<SyncMeta>({});
/** The connected Google account, already masked: the raw address never reaches page state. '' when unknown. */
export const maskedAccount = signal('');
export const cloudList = signal<CloudFile[] | null>(null);
/** The tile just added from the context menu, highlighted for a moment. */
export const addedDial = signal<string | null>(null);

// page-only UI state
export const settingsOpen = signal(false);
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
/** The language the Zemolu setting asks for, resolved against the browser: the page, the menu item name and the first group name all follow it. */
export const wantedLang = computed(() => resolveLang(board.value.settings.language, chrome.i18n.getUILanguage()));
export const currentGroupId = computed(() => {
  const { groups, settings } = board.value;
  return groups.some((g) => g.id === settings.lastGroup) ? settings.lastGroup! : groups[0].id;
});

/** The one way to change the board: edit a copy, publish it, save it. */
export function update(edit: (draft: State) => void) {
  const next = structuredClone(board.value);
  edit(next);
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
  const [t, bg, gbs, meta, { syncMeta: sm, added, driveAccount }] = await Promise.all([
    store.loadThumbs(state.dials.map((d) => d.id)),
    store.loadBg(),
    store.loadGroupBgs(state.groups.map((g) => g.id)),
    store.loadMeta(),
    chrome.storage.local.get<{ syncMeta?: SyncMeta; added?: string; driveAccount?: string }>(['syncMeta', 'added', 'driveAccount']),
  ]);
  batch(() => {
    board.value = state;
    thumbs.value = t;
    bgData.value = bg;
    groupBgs.value = gbs;
    backupMeta.value = meta;
    syncMeta.value = sm || {};
    maskedAccount.value = maskEmail(driveAccount);
  });
  if (added) showAdded(added);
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
    if (area !== 'local') return;
    const apply = () => {
      // a redraw in the middle of a drag would fight the pointer; try again when it ends
      if (dragging) return void setTimeout(apply, 200);
      batch(() => {
        for (const [key, { newValue }] of Object.entries(changes)) {
          if (key === 'state') board.value = store.normalizeStored(newValue as RawState);
          else if (key === 'added') newValue && showAdded(newValue as string);
          else if (key === 'bg') bgData.value = (newValue as string) || null;
          else if (key === 'backupMeta') backupMeta.value = (newValue as store.BackupMeta) || {};
          else if (key === 'syncMeta') syncMeta.value = (newValue as SyncMeta) || {};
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
