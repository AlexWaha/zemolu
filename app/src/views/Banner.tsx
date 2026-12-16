import { connectDrive, dismissSyncNotice, dismissWarning, openBackupSettings } from '../actions.ts';
import { FOLDER_NAME } from '../drive.ts';
import { t, tMsg } from '../i18n/index.ts';
import { backupMeta, maskedAccount, partialAt, settingsOpen, syncDismissed, syncMeta, syncNearFull } from '../state.ts';
import { Button } from '../ui/Button.tsx';
import './Banner.css';

/** Backup problems the user should act on, shown above the tiles. */
export function Banner() {
  const m = backupMeta.value;
  const inert = settingsOpen.value;
  const account = maskedAccount.value;
  const partial = partialAt.value;
  const dismissed = syncDismissed.value;
  // The incomplete board comes first: tiles are missing now, and the Drive sign-in banner cannot be dismissed
  if (partial !== null) {
    // A device that never synced cannot dismiss: its edits would be replaced when the remote board arrives
    const canDismiss = !!syncMeta.value.lastJson;
    if (!canDismiss || dismissed.partial !== partial) {
      return (
        <div id="banner" class="banner" inert={inert}>
          <span>{t('backup.syncPartialText')}</span>
          <Button onClick={openBackupSettings}>{t('banner.openBackup')}</Button>
          {canDismiss && <Button onClick={() => dismissSyncNotice('partial')}>{t('banner.dismiss')}</Button>}
        </div>
      );
    }
  }
  if (m.driveConnected && m.needsAuth) {
    return <div id="banner" class="banner" inert={inert}><span>{account ? t('banner.driveExpiredAccount', { account }) : t('banner.driveExpired')}</span><Button onClick={connectDrive}>{t('common.reconnect')}</Button></div>;
  }
  if (m.warning) {
    return <div id="banner" class="banner" inert={inert}><span>{tMsg(m.warning, { folder: FOLDER_NAME })}</span><Button onClick={dismissWarning}>{t('banner.dismiss')}</Button></div>;
  }
  if (syncNearFull.value && !dismissed.full) {
    return <div id="banner" class="banner" inert={inert}><span>{t('backup.syncNearFull')}</span><Button onClick={openBackupSettings}>{t('banner.openBackup')}</Button><Button onClick={() => dismissSyncNotice('full')}>{t('banner.dismiss')}</Button></div>;
  }
  return null;
}
