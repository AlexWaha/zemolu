// Things the user can do that touch more than one component: tiles, groups, previews, backup.
import { surplusFor } from './backup.ts';
import * as drive from './drive.ts';
import { buildBackup, DEFAULT_SETTINGS, type Dial, type Group, isAuto, moveIn, type MsgError, parseImport, shownOrder, toManualOrder } from './format.ts';
import { formatLocale, type Params, t, tMsg } from './i18n/index.ts';
import { WORKER_STRINGS } from './i18n/lang.ts';
import { shrinkImage } from './image.ts';
import { fetchIcon } from './site.ts';
import { backupMeta, bgData, board, cloudList, currentGroupId, groupBgs, loadAll, partialAt, setBg, setGroupBg, settingsOpen, settingsTab, setThumb, syncDismissed, thumbs, update, wantedLang } from './state.ts';
import * as store from './store.ts';
import { push as pushToSync } from './sync.ts';
import { confirm } from './ui/Confirm.tsx';
import { toast } from './ui/toast.ts';

export const normalizeUrl = (raw: string) => {
  const s = raw.trim();
  return /^[a-z][a-z0-9+.-]*:/i.test(s) ? s : 'https://' + s;
};

export const faviconUrl = (url: string) => `${chrome.runtime.getURL('/_favicon/')}?pageUrl=${encodeURIComponent(url)}&size=64`;

export function groupDials(groupId: string) {
  const { dials, settings } = board.value;
  return shownOrder(dials.filter((d) => d.groupId === groupId), settings.sortBy, formatLocale());
}

// ---------- tiles ----------

export const countVisit = (id: string) =>
  update((s) => {
    const d = s.dials.find((x) => x.id === id);
    if (d) d.visits = (d.visits || 0) + 1;
  });

export async function deleteDial(d: Dial) {
  if (!(await confirm(t('confirm.deleteDial', { title: d.title }), t('common.delete')))) return;
  await update((s) => {
    s.dials = s.dials.filter((x) => x.id !== d.id);
  });
  await setThumb(d.id, null);
}

export async function refreshPreview(d: Dial) {
  toast(t('toast.previewOpening'));
  const ok = await chrome.runtime.sendMessage({ type: 'refreshPreview', dialId: d.id }).catch(() => false);
  if (!ok) toast(t('toast.previewFailed'));
}

export async function refreshIcon(d: Dial) {
  const data = await fetchIcon(d.url);
  if (!data) return toast(t('toast.noIcon'));
  await setThumb(d.id, data);
}

/** A drag callback runs from a pointer event, nobody awaits it: a failed write is told to the user instead of ending as an unhandled rejection. */
const saveFailed = () => toast(t('toast.saveFailed'));

/** Drag and drop inside a group: tile `id` was dragged, `order` is the order of the tiles on screen at the drop. */
export const sortDials = (id: string, order: string[]) =>
  update((s) => {
    const groupId = currentGroupId.value;
    const sorted = moveIn(s.dials.filter((d) => d.groupId === groupId), id, order);
    let i = 0;
    s.dials = s.dials.map((d) => (d.groupId === groupId ? sorted[i++] : d));
  }).catch(saveFailed);

/** A drag over another tile was refused because Order is By name or By visits: offer to keep the order shown now as the manual one. */
export async function offerManualOrder() {
  const { sortBy } = board.value.settings;
  if (sortBy !== 'name' && sortBy !== 'visits') return;
  const key = sortBy === 'name' ? 'confirm.sortedByName' : 'confirm.sortedByVisits';
  if (!(await confirm(t(key), t('confirm.manualOrderButton')))) return;
  if (board.value.settings.sortBy === 'manual') return;
  await update((s) => toManualOrder(s, formatLocale())).catch(saveFailed);
}

/** A tile dropped on another group's tab goes to the end of that group. */
export function moveDial(id: string, groupId: string) {
  let movedTo: string | undefined;
  return update((s) => {
    const dial = s.dials.find((d) => d.id === id);
    const group = s.groups.find((g) => g.id === groupId);
    if (!dial || !group) return; // gone while it was dragged
    movedTo = group.title;
    s.dials = s.dials.filter((d) => d !== dial);
    dial.groupId = groupId;
    s.dials.push(dial);
  }).then(() => {
    if (movedTo !== undefined) toast(t('toast.movedToGroup', { group: movedTo }));
  }, saveFailed);
}

// ---------- groups ----------

export const selectGroup = (id: string) =>
  update((s) => {
    s.settings.lastGroup = id;
  });

export const sortGroups = (id: string, order: string[]) =>
  update((s) => {
    s.groups = moveIn(s.groups, id, order); // `order` names only the tabs in the bar, not those under "more"
  }).catch(saveFailed);

export async function deleteGroup(g: Group) {
  if (board.value.groups.length < 2) return toast(t('toast.lastGroup'));
  const dials = board.value.dials.filter((d) => d.groupId === g.id);
  const text = dials.length ? t('confirm.deleteGroupWithTiles', { title: g.title, count: dials.length }) : t('confirm.deleteGroup', { title: g.title });
  if (!(await confirm(text, t('common.delete')))) return;
  await update((s) => {
    s.dials = s.dials.filter((d) => d.groupId !== g.id);
    s.groups = s.groups.filter((x) => x.id !== g.id);
  });
  for (const d of dials) await setThumb(d.id, null);
  await setGroupBg(g.id, null);
}

// ---------- settings ----------

export async function setBgImage({ file, url }: { file?: string; url?: string }) {
  await setBg(file ? await shrinkImage(file, 2560) : null);
  if (url !== undefined) await update((s) => void (s.settings.bgImageUrl = url));
}

export async function resetSettings() {
  if (!(await confirm(t('confirm.resetSettings'), t('confirm.resetButton')))) return;
  const lastGroup = currentGroupId.value;
  await update((s) => void (s.settings = { ...DEFAULT_SETTINGS, lastGroup }));
  await setBg(null);
  toast(t('toast.settingsReset'));
}

// ---------- backup ----------

export async function exportBoard() {
  const blob = new Blob([JSON.stringify(buildBackup(await store.loadState()))], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `zemolu-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

/** An error as the user reads it: our own `msg.*` keys are translated, foreign text (Chrome, Google, JSON.parse) is shown as it is. */
const errorText = (e: unknown) => tMsg((e as Error).message, (e as MsgError).params);

export async function importFile(file: File) {
  try {
    await applyImport(JSON.parse(await file.text()));
  } catch (e) {
    toast(t('toast.importFailed', { error: errorText(e) }));
  }
}

export async function restoreCloud(f: drive.CloudFile) {
  try {
    await applyImport(await drive.download(f.id));
  } catch (e) {
    toast(t('toast.restoreFailed', { error: errorText(e) }));
    if (drive.needsSignIn(e)) await inWorker({ type: 'meta', patch: { error: (e as Error).message, needsAuth: true } });
  }
}

async function applyImport(json: unknown) {
  // The first group is named like the one a first run gets (store.loadState), a nameless group the same way, both in the Zemolu language.
  const { defaultGroup, groupFallback, restoredGroup } = WORKER_STRINGS[wantedLang.value];
  const data = parseImport(json, defaultGroup, groupFallback, board.value.settings.language, restoredGroup);
  const tiles = t('phrase.tiles', { count: data.state.dials.length });
  const groups = t('phrase.groups', { count: data.state.groups.length });
  if (!(await confirm(t('confirm.replaceBoard', { tiles, groups }), t('confirm.replaceButton')))) return;
  await store.replaceAll(data);
  await pushToSync(true, true).catch(() => {}); // the user chose this board: it replaces what browser sync holds
  await loadAll();
  await dismissSyncNotice('partial');
  toast(t('toast.imported'));
  await refreshMissing();
}

/** Backups carry no images: offer to take screenshots and fetch icons again, one tile at a time. */
async function refreshMissing() {
  const todo = board.value.dials.filter((d) => !thumbs.value[d.id] && (d.thumb === 'icon' || (isAuto(d) && !d.image)));
  if (!todo.length) return;
  if (!(await confirm(t('confirm.refreshPreviews', { count: todo.length }), t('confirm.refreshButton')))) return;
  let failed = 0;
  for (const d of todo) {
    const icon = d.thumb === 'icon' ? await fetchIcon(d.url) : null;
    if (icon) await setThumb(d.id, icon);
    const ok = d.thumb === 'icon' ? !!icon : await chrome.runtime.sendMessage({ type: 'refreshPreview', dialId: d.id }).catch(() => false);
    if (!ok) failed++;
  }
  toast(failed ? t('toast.previewsRefreshedFailed', { count: failed }) : t('toast.previewsRefreshed'));
}

export async function loadCloudList() {
  try {
    cloudList.value = await drive.list();
  } catch (e) {
    cloudList.value = null;
    await inWorker({ type: 'meta', patch: { error: (e as Error).message, ...(drive.needsSignIn(e) && { needsAuth: true }) } });
  }
}

export async function connectDrive() {
  try {
    await drive.connect();
  } catch (e) {
    return toast(t('toast.signInFailed', { error: errorText(e) }));
  }
  const connected = await inWorker({ type: 'connected' });
  if (connected.error) return toast(t('toast.connectFailed', { error: replyError(connected) }));
  backupMeta.value = await store.loadMeta();
  const first = await inWorker({ type: 'backup', force: false });
  if (first.error) toast(t('toast.backupFailed', { error: replyError(first) }));
  loadCloudList();
}

export async function disconnectDrive() {
  const reply = await inWorker({ type: 'disconnect' });
  if (reply.error) toast(t('toast.disconnectFailed', { error: replyError(reply) }));
  backupMeta.value = await store.loadMeta();
  cloudList.value = null;
}

/** What the service worker answers: an error is a `msg.*` key (with `errorParams`) or foreign text, like a stored one. */
type WorkerReply = { error?: string; errorParams?: Params; skipped?: string; failed?: number; protectedCount?: number };

const replyError = ({ error, errorParams }: WorkerReply) => tMsg(error!, errorParams);

/** Backups, "Keep them" and "Delete them" run in the service worker, so its one-at-a-time queue covers the page, the alarm and start-up. */
async function inWorker(message: object): Promise<WorkerReply> {
  const reply = await chrome.runtime.sendMessage(message).catch((e: Error) => ({ error: e.message }));
  return reply && typeof reply === 'object' ? reply : { error: 'msg.extensionNoAnswer' };
}

export async function backupNow() {
  const reply = await inWorker({ type: 'backup', force: true });
  backupMeta.value = await store.loadMeta();
  if (reply.error) toast(t('toast.backupFailed', { error: replyError(reply) }));
  else if (reply.skipped) toast(t('toast.backupNotConnected'));
  else toast(backupMeta.value.cleanupFailed ? t('backup.cleanupFailed') : t('toast.backupSaved'));
  loadCloudList();
}

export async function dismissWarning() {
  const reply = await inWorker({ type: 'meta', patch: { warning: null } });
  if (reply.error) toast(t('toast.dismissWarningFailed', { error: replyError(reply) }));
}

/** Close a sync banner. The page owns this key, so it writes storage itself; the change comes back through followStorage. */
export const dismissSyncNotice = (kind: 'partial' | 'full') =>
  chrome.storage.local.set({ syncDismissed: { ...syncDismissed.value, ...(kind === 'partial' ? { partial: partialAt.value ?? undefined } : { full: true }) } });

export function openBackupSettings() {
  settingsTab.value = 'backup';
  settingsOpen.value = true;
}

/** The files the notice is showing right now: the worker acts on these ids only. */
const shownSurplus = () => surplusFor(backupMeta.value, board.value.settings.backupKeep);

export async function keepSurplus() {
  const reply = await inWorker({ type: 'keepSurplus', ids: shownSurplus() });
  if (reply.error) toast(t('toast.saveChoiceFailed', { error: replyError(reply) }));
}

export async function deleteSurplus() {
  const ids = shownSurplus();
  if (!(await confirm(t('confirm.deleteOlderBackups', { count: ids.length }), t('common.delete')))) return;
  const reply = await inWorker({ type: 'deleteSurplus', ids });
  const { failed = 0, protectedCount = 0 } = reply;
  if (reply.error) toast(t('toast.deleteFailed', { error: replyError(reply) }));
  else {
    const notes = [];
    if (failed) notes.push(t('toast.deleteOlderFailed', { count: failed }));
    if (protectedCount) notes.push(t('toast.backupsProtected', { count: protectedCount }));
    if (notes.length) toast(notes.join(t('toast.join')));
  }
  loadCloudList();
}

export const currentGroup = () => board.value.groups.find((g) => g.id === currentGroupId.value)!;

/** The background image from Settings > Look: an uploaded one wins over a URL. */
export const globalBgImage = () => bgData.value || board.value.settings.bgImageUrl;

/** The background image to show: the current group's own, else the one from Settings. */
export const bgImage = () => {
  const g = currentGroup();
  return groupBgs.value[g.id] || g.bgImageUrl || globalBgImage();
};
