// Things the user can do that touch more than one component: tiles, groups, previews, backup.
import { surplusFor } from './backup.ts';
import * as drive from './drive.ts';
import { buildBackup, DEFAULT_SETTINGS, type Dial, type Group, isAuto, parseImport } from './format.ts';
import { shrinkImage } from './image.ts';
import { fetchIcon } from './site.ts';
import { backupMeta, bgData, board, cloudList, currentGroupId, groupBgs, loadAll, setBg, setGroupBg, setThumb, thumbs, update } from './state.ts';
import * as store from './store.ts';
import { confirm } from './ui/Confirm.tsx';
import { toast } from './ui/toast.ts';

export const normalizeUrl = (raw: string) => {
  const s = raw.trim();
  return /^[a-z][a-z0-9+.-]*:/i.test(s) ? s : 'https://' + s;
};

export const faviconUrl = (url: string) => `${chrome.runtime.getURL('/_favicon/')}?pageUrl=${encodeURIComponent(url)}&size=64`;

export function groupDials(groupId: string) {
  const { dials, settings } = board.value;
  const list = dials.filter((d) => d.groupId === groupId);
  if (settings.sortBy === 'name') return list.sort((a, b) => a.title.localeCompare(b.title));
  if (settings.sortBy === 'visits') return list.sort((a, b) => (b.visits || 0) - (a.visits || 0));
  return list;
}

// ---------- tiles ----------

export const countVisit = (id: string) =>
  update((s) => {
    const d = s.dials.find((x) => x.id === id);
    if (d) d.visits = (d.visits || 0) + 1;
  });

export async function deleteDial(d: Dial) {
  if (!(await confirm(`Delete "${d.title}"?`, 'Delete'))) return;
  await update((s) => {
    s.dials = s.dials.filter((x) => x.id !== d.id);
  });
  await setThumb(d.id, null);
}

export async function refreshPreview(d: Dial) {
  toast('Opening the site to take a preview...');
  const ok = await chrome.runtime.sendMessage({ type: 'refreshPreview', dialId: d.id }).catch(() => false);
  if (!ok) toast('Could not take a preview');
}

export async function refreshIcon(d: Dial) {
  const data = await fetchIcon(d.url);
  if (!data) return toast('The site has no icon we can use');
  await setThumb(d.id, data);
}

/** Drag and drop inside a group: `order` is the new order of that group's tiles. */
export const sortDials = (order: string[]) =>
  update((s) => {
    const groupId = currentGroupId.value;
    const byId = new Map(s.dials.map((d) => [d.id, d]));
    const sorted = order.map((id) => byId.get(id)!);
    let i = 0;
    s.dials = s.dials.map((d) => (d.groupId === groupId ? sorted[i++] : d));
  });

/** A tile dropped on another group's tab goes to the end of that group. */
export function moveDial(id: string, groupId: string) {
  const group = board.value.groups.find((g) => g.id === groupId)!;
  toast(`Moved to ${group.title}`);
  return update((s) => {
    const dial = s.dials.find((d) => d.id === id)!;
    s.dials = s.dials.filter((d) => d !== dial);
    dial.groupId = groupId;
    s.dials.push(dial);
  });
}

// ---------- groups ----------

export const selectGroup = (id: string) =>
  update((s) => {
    s.settings.lastGroup = id;
  });

export const sortGroups = (order: string[]) =>
  update((s) => {
    const byId = new Map(s.groups.map((g) => [g.id, g]));
    s.groups = order.map((id) => byId.get(id)!);
  });

export async function deleteGroup(g: Group) {
  if (board.value.groups.length < 2) return toast('The last group cannot be deleted');
  const dials = board.value.dials.filter((d) => d.groupId === g.id);
  const text = dials.length ? `Delete group "${g.title}" and its ${dials.length} tiles?` : `Delete group "${g.title}"?`;
  if (!(await confirm(text, 'Delete'))) return;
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
  if (!(await confirm('Reset all settings to their defaults? Tiles and groups stay as they are.', 'Reset'))) return;
  const lastGroup = currentGroupId.value;
  await update((s) => void (s.settings = { ...DEFAULT_SETTINGS, lastGroup }));
  await setBg(null);
  toast('Settings reset');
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

export async function importFile(file: File) {
  try {
    await applyImport(JSON.parse(await file.text()));
  } catch (e) {
    toast('Import failed: ' + (e as Error).message);
  }
}

export async function restoreCloud(f: drive.CloudFile) {
  try {
    await applyImport(await drive.download(f.id));
  } catch (e) {
    toast('Restore failed: ' + (e as Error).message);
    if (drive.needsSignIn(e)) await inWorker({ type: 'meta', patch: { error: (e as Error).message, needsAuth: true } });
  }
}

async function applyImport(json: unknown) {
  const data = parseImport(json);
  const groups = data.state.groups.length;
  const dials = data.state.dials.length;
  if (!(await confirm(`Replace the current board with ${dials} tiles in ${groups} groups?`, 'Replace'))) return;
  await store.replaceAll(data);
  await loadAll();
  toast('Imported');
  await refreshMissing();
}

/** Backups carry no images: offer to take screenshots and fetch icons again, one tile at a time. */
async function refreshMissing() {
  const todo = board.value.dials.filter((d) => !thumbs.value[d.id] && (d.thumb === 'icon' || (isAuto(d) && !d.image)));
  if (!todo.length) return;
  if (!(await confirm(`Refresh previews for ${todo.length} tiles? Each site opens for a moment in its own window.`, 'Refresh'))) return;
  let failed = 0;
  for (const d of todo) {
    const icon = d.thumb === 'icon' ? await fetchIcon(d.url) : null;
    if (icon) await setThumb(d.id, icon);
    const ok = d.thumb === 'icon' ? !!icon : await chrome.runtime.sendMessage({ type: 'refreshPreview', dialId: d.id }).catch(() => false);
    if (!ok) failed++;
  }
  toast(failed ? `Previews refreshed, ${failed} failed` : 'Previews refreshed');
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
    return toast('Google sign-in failed: ' + (e as Error).message);
  }
  const connected = await inWorker({ type: 'connected' });
  if (connected.error) return toast('Could not finish connecting: ' + connected.error);
  backupMeta.value = await store.loadMeta();
  const first = await inWorker({ type: 'backup', force: false });
  if (first.error) toast('Backup failed: ' + first.error);
  loadCloudList();
}

export async function disconnectDrive() {
  const { error } = await inWorker({ type: 'disconnect' });
  if (error) toast('Disconnect failed: ' + error);
  backupMeta.value = await store.loadMeta();
  cloudList.value = null;
}

export const CLEANUP_FAILED = 'Backup saved; older copies could not be cleaned up';

type WorkerReply = { error?: string; skipped?: string; failed?: number; protectedCount?: number };

/** Backups, "Keep them" and "Delete them" run in the service worker, so its one-at-a-time queue covers the page, the alarm and start-up. */
async function inWorker(message: object): Promise<WorkerReply> {
  const reply = await chrome.runtime.sendMessage(message).catch((e: Error) => ({ error: e.message }));
  return reply && typeof reply === 'object' ? reply : { error: 'The extension did not answer' };
}

export async function backupNow() {
  const { error, skipped } = await inWorker({ type: 'backup', force: true });
  backupMeta.value = await store.loadMeta();
  if (error) toast('Backup failed: ' + error);
  else if (skipped) toast('Google Drive is not connected, nothing was backed up');
  else toast(backupMeta.value.cleanupFailed ? CLEANUP_FAILED : 'Backup saved to Google Drive');
  loadCloudList();
}

export async function dismissWarning() {
  const { error } = await inWorker({ type: 'meta', patch: { warning: null } });
  if (error) toast('Could not dismiss the warning: ' + error);
}

/** The files the notice is showing right now: the worker acts on these ids only. */
const shownSurplus = () => surplusFor(backupMeta.value, board.value.settings.backupKeep);

export async function keepSurplus() {
  const { error } = await inWorker({ type: 'keepSurplus', ids: shownSurplus() });
  if (error) toast('Could not save the choice: ' + error);
}

export async function deleteSurplus() {
  const ids = shownSurplus();
  const count = ids.length;
  const question = count === 1 ? 'Delete 1 older backup from Google Drive?' : `Delete ${count} older backups from Google Drive?`;
  if (!(await confirm(question, 'Delete'))) return;
  const { error, failed = 0, protectedCount = 0 } = await inWorker({ type: 'deleteSurplus', ids });
  if (error) toast('Delete failed: ' + error);
  else {
    const notes = [];
    if (failed) notes.push(failed === 1 ? '1 older backup could not be deleted' : `${failed} older backups could not be deleted`);
    if (protectedCount) notes.push(protectedCount === 1 ? '1 backup was kept because it is protected' : `${protectedCount} backups were kept because they are protected`);
    if (notes.length) toast(notes.join('. '));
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
