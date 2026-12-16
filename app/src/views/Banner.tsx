import { connectDrive, dismissWarning } from '../actions.ts';
import { FOLDER_NAME } from '../drive.ts';
import { t, tMsg } from '../i18n/index.ts';
import { backupMeta, maskedAccount, settingsOpen } from '../state.ts';
import { Button } from '../ui/Button.tsx';
import './Banner.css';

/** Backup problems the user should act on, shown above the tiles. */
export function Banner() {
  const m = backupMeta.value;
  const inert = settingsOpen.value;
  const account = maskedAccount.value;
  if (m.driveConnected && m.needsAuth) {
    return <div id="banner" class="banner" inert={inert}><span>{account ? t('banner.driveExpiredAccount', { account }) : t('banner.driveExpired')}</span><Button onClick={connectDrive}>{t('common.reconnect')}</Button></div>;
  }
  if (m.warning) {
    return <div id="banner" class="banner" inert={inert}><span>{tMsg(m.warning, { folder: FOLDER_NAME })}</span><Button onClick={dismissWarning}>{t('banner.dismiss')}</Button></div>;
  }
  return null;
}
