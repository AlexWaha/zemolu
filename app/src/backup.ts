// Weekly Google Drive backup, keeps the 2 newest. Shared by the background worker and the page.
import * as drive from './drive.ts';
import { buildBackup, planRotation } from './format.ts';
import { collectAll, loadMeta, patchMeta } from './store.ts';

export const WEEK = 7 * 24 * 3600 * 1000;
const KEEP = 2;

const stamp = () => new Date().toISOString().slice(0, 19).replace('T', '_').replaceAll(':', '-');

export async function runBackup({ force = false } = {}) {
  const meta = await loadMeta();
  if (!meta.driveConnected || !drive.isConfigured()) return { skipped: 'not connected' };
  if (!force && Date.now() - (meta.last || 0) < WEEK) return { skipped: 'not due' };

  try {
    const data = await collectAll();
    const json = JSON.stringify(buildBackup(data));
    await drive.upload(`zemolu-${stamp()}.json`, json, data.state.dials.length);
    const { remove, suspicious } = planRotation(await drive.list(), KEEP);
    for (const f of remove) await drive.remove(f.id);
    return await patchMeta({
      last: Date.now(),
      error: null,
      needsAuth: false,
      warning: suspicious ? 'Last backup has far fewer tiles than the previous one. Older backups were kept.' : null,
    });
  } catch (e) {
    await patchMeta({ error: (e as Error).message, needsAuth: e instanceof drive.AuthError });
    throw e;
  }
}
