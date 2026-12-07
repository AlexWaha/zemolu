// Automatic Google Drive backup (frequency and number kept come from settings). Runs in the background worker; the page asks it by message.
import * as drive from './drive.ts';
import { isBackupDue, planRotation, serializeBackup } from './format.ts';
import { type BackupMeta, loadMeta, loadState, patchMeta } from './store.ts';

/** After a failed attempt the automatic backup waits this long before it tries again. */
const RETRY_AFTER = 3600 * 1000;

const stamp = () => new Date().toISOString().slice(0, 19).replace('T', '_').replaceAll(':', '-');

/** The files waiting for "Delete them" / "Keep them": none once the Keep setting differs from the one they were found under. */
export const surplusFor = (meta: BackupMeta, keep: number): string[] => (meta.surplusKeep === keep ? (meta.surplus ?? []) : []);

async function run({ force = false } = {}) {
  const meta = await loadMeta();
  if (!meta.driveConnected || !drive.isConfigured()) return { skipped: 'not connected' };

  try {
    const state = await loadState();
    if (!force) {
      if (!isBackupDue(state.settings.backupFrequency, meta.last, Date.now())) return { skipped: 'not due' };
      if (meta.needsAuth) return { skipped: 'needs sign-in' };
      if (meta.lastFailure && meta.lastFailure <= Date.now() && Date.now() - meta.lastFailure < RETRY_AFTER) return { skipped: 'retry later' };
    }

    await drive.upload(`zemolu-${stamp()}.json`, serializeBackup(state), state.dials.length);
    // From here the backup is saved: a failure while tidying up is not a failed backup.
    await patchMeta({ last: Date.now(), error: null, needsAuth: false, lastFailure: 0 });
    try {
      const files = await drive.list();
      // Read again: Keep may have been raised while the upload ran, and nothing inside the new window may go.
      const keep = (await loadState()).settings.backupKeep;
      const kept = (await loadMeta()).kept ?? [];
      const { remove, surplus, suspicious } = planRotation(files, keep, kept);
      for (const f of remove) await drive.remove(f.id);
      return await patchMeta({
        warning: suspicious ? 'Last backup has far fewer tiles than a previous one. Older backups were kept. Delete the older copies in the Zemolu Backups folder on Google Drive if the smaller board is intended.' : null,
        surplus: surplus.map((f) => f.id),
        surplusKeep: keep,
        kept: kept.filter((id) => files.some((f) => f.id === id)),
        cleanupFailed: false,
      });
    } catch (e) {
      console.warn('Cleanup failed:', (e as Error).message);
      return await patchMeta({ cleanupFailed: true });
    }
  } catch (e) {
    // Only a sign-in refusal sets needsAuth; only a successful sign-in or upload clears it.
    await patchMeta({ error: (e as Error).message, lastFailure: Date.now(), ...(drive.needsSignIn(e) && { needsAuth: true }) });
    throw e;
  }
}

// One thing at a time: backups, "Keep them" and "Delete them" all rewrite backupMeta, so they queue up here.
let tail: Promise<unknown> = Promise.resolve();
const exclusive = <T>(job: () => Promise<T>): Promise<T> => {
  const result = tail.then(job);
  tail = result.catch(() => {});
  return result;
};

let running: ReturnType<typeof run> | undefined;

/**
 * Start-up, install and the alarm can all fire together and must upload once: a call while a run is
 * waiting or running gets that run. A forced run ("Back up now") never takes the result of another one,
 * it queues behind it and uploads itself.
 */
export function runBackup(opts: { force?: boolean } = {}): ReturnType<typeof run> {
  if (running && !opts.force) return running;
  const mine: ReturnType<typeof run> = exclusive(() => run(opts)).finally(() => {
    if (running === mine) running = undefined;
  });
  return (running = mine);
}

const isGone = (e: unknown) => /^Google Drive 404/.test((e as Error).message);

/** The ids the user confirmed that are still in the notice. Refuses when Keep changed since the notice was recorded. */
async function confirmedSurplus(ids: string[]) {
  const meta = await loadMeta();
  const keep = (await loadState()).settings.backupKeep;
  if (meta.surplusKeep !== keep) throw new Error('Your Keep setting changed since this list was made, nothing was changed.');
  const surplus = meta.surplus ?? [];
  return { meta, keep, surplus, confirmed: surplus.filter((id) => ids.includes(id)) };
}

/**
 * "Delete them": removes the files the user confirmed, after listing Drive again and applying the rotation
 * protection to that list (never the newest `backupKeep`, a kept file, or a file the wipe guard protects).
 * A 404 counts as deleted; any other failure leaves the id in the notice. Returns how many could not be deleted.
 */
export const deleteSurplus = (ids: string[]) =>
  exclusive(async () => {
    const { meta, keep, surplus, confirmed } = await confirmedSurplus(ids);
    try {
      const plan = planRotation(await drive.list(), keep, meta.kept ?? []);
      const deletable = [...plan.remove, ...plan.surplus].map((f) => f.id);
      const left: string[] = [];
      let authError: Error | undefined;
      for (const id of confirmed.filter((x) => deletable.includes(x))) {
        if (authError) {
          left.push(id);
          continue;
        }
        try {
          await drive.remove(id);
        } catch (e) {
          if (isGone(e)) continue;
          left.push(id);
          if (drive.needsSignIn(e)) authError = e as Error;
        }
      }
      await patchMeta({ surplus: [...surplus.filter((id) => !confirmed.includes(id)), ...left], ...(authError && { error: authError.message, needsAuth: true }) });
      return left.length;
    } catch (e) {
      await patchMeta({ error: (e as Error).message, ...(drive.needsSignIn(e) && { needsAuth: true }) });
      throw e;
    }
  });

/** "Keep them": rotation never removes the confirmed files and they leave the notice. */
export const keepSurplus = (ids: string[]) =>
  exclusive(async () => {
    const { meta, surplus, confirmed } = await confirmedSurplus(ids);
    return patchMeta({ kept: [...new Set([...(meta.kept ?? []), ...confirmed])], surplus: surplus.filter((id) => !confirmed.includes(id)) });
  });

/** The fields the page legitimately patches; anything else in a `meta` message is ignored. */
const PAGE_FIELDS = ['warning', 'error', 'needsAuth'] as const;

/** Page-side writes to backupMeta go through the same queue, so a running backup cannot overwrite them. */
export const updateMeta = (patch: BackupMeta) =>
  exclusive(() => patchMeta(Object.fromEntries(PAGE_FIELDS.filter((k) => k in patch).map((k) => [k, patch[k]]))));

/** Signed in again: clears the sign-in and failure state so the next backup is not held back. */
export const connected = () => exclusive(() => patchMeta({ driveConnected: true, needsAuth: false, error: null, lastFailure: 0 }));

/** Disconnect keeps `kept` (the next run drops the ids no longer on Drive) and clears `last`, so another account backs up at once. */
export const disconnect = () =>
  exclusive(async () => {
    await drive.disconnect();
    return patchMeta({ driveConnected: false, needsAuth: false, error: null, warning: null, surplus: [], last: 0, cleanupFailed: false });
  });
