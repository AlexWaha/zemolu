import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { backupNow, connectDrive, deleteSurplus, disconnectDrive, exportBoard, importFile, keepSurplus, restoreCloud } from '../../actions.ts';
import { surplusFor } from '../../backup.ts';
import * as drive from '../../drive.ts';
import { BACKUP_KEEP_OPTIONS, type BackupKeep, SYNC_QUOTA } from '../../format.ts';
import { formatLocale, type Key, t, tMsg } from '../../i18n/index.ts';
import { backupMeta, cloudList, maskedAccount, partialAt, setSetting, settings, syncMeta, syncNearFull } from '../../state.ts';
import { Button } from '../../ui/Button.tsx';
import { Hint } from '../../ui/Field.tsx';
import { FileButton } from '../../ui/FileButton.tsx';
import { Icon, type IconName } from '../../ui/Icon.tsx';
import { Row, Section } from '../../ui/List.tsx';
import { Seg } from '../../ui/Seg.tsx';
import './BackupPane.css';
import { SegRow } from './controls.tsx';

const fmtDate = (when: number | string) => new Date(when).toLocaleString(formatLocale(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const fmtSize = (b: number) =>
  b > 1048576
    ? new Intl.NumberFormat(formatLocale(), { style: 'unit', unit: 'megabyte', maximumFractionDigits: 1 }).format(b / 1048576)
    : new Intl.NumberFormat(formatLocale(), { style: 'unit', unit: 'kilobyte' }).format(Math.max(1, Math.round(b / 1024)));

const BACKUP_HINTS: Record<'daily' | 'weekly' | 'monthly' | 'off', Key> = {
  daily: 'backup.hintDaily',
  weekly: 'backup.hintWeekly',
  monthly: 'backup.hintMonthly',
  off: 'backup.hintOff',
};

/** The gap between two sentences that each end with their own full stop: what toast.join has after its stop (a space, nothing in Japanese and Chinese). */
const gap = () => t('toast.join').replace(/^\S+/, '');

/** `now` adds the pointer to "Back up now", only for the card that has that button. The folder name is never translated. */
const backupHint = (now = false) => {
  const { backupFrequency, backupKeep } = settings.value;
  const off = now && backupFrequency === 'off' ? gap() + t('backup.hintUseNow', { button: t('backup.backUpNow') }) : '';
  return `${t(BACKUP_HINTS[backupFrequency], { folder: drive.FOLDER_NAME })}${off}${gap()}${t('backup.keepNewest', { count: backupKeep })}`;
};

/** Card with an icon, a name and a status line with a colored dot. */
function Card({ id, icon, name, status, dot, children }: { id: string; icon: IconName; name: string; status: string; dot: '' | 'ok' | 'bad'; children: ComponentChildren }) {
  return (
    <div id={id} class="drive-card">
      <div class="drive-head">
        <div class="drive-icon"><Icon name={icon} /></div>
        <div><b>{name}</b><small><span class={'dot ' + dot} />{status}</small></div>
      </div>
      {children}
    </div>
  );
}

function SyncCard() {
  const m = syncMeta.value;
  const partial = partialAt.value !== null;
  return (
    <Card id="syncBox" icon="sync" name={t('backup.syncName')} dot={partial || m.error ? 'bad' : m.last ? 'ok' : ''}
      status={partial ? t('backup.syncPartial') : m.error ? t('backup.syncFailed') : m.last ? t('backup.syncDone', { date: fmtDate(m.last) }) : t('backup.syncWaiting')}>
      {partial && <p class="drive-error">{t('backup.syncPartialText')}</p>}
      {syncNearFull.value && <p class="drive-warn">{t('backup.syncNearFull')}</p>}
      {m.error && <p class="drive-error">{tMsg(m.error, { used: fmtSize(m.bytes ?? 0), total: fmtSize(SYNC_QUOTA) })}</p>}
      <Hint>
        {t('backup.syncHint')}
        {m.bytes ? gap() + t('backup.syncUsage', { used: fmtSize(m.bytes), total: fmtSize(SYNC_QUOTA) }) : ''}
      </Hint>
    </Card>
  );
}

function DriveCard() {
  const m = backupMeta.value;
  const list = cloudList.value;
  const surplus = surplusFor(m, settings.value.backupKeep);
  const [busy, setBusy] = useState(false);
  const [surplusBusy, setSurplusBusy] = useState(false);
  // Buttons stay disabled while the request is queued or running, so a double click cannot open the confirm twice.
  const surplusAction = (act: () => Promise<unknown>) => async () => {
    setSurplusBusy(true);
    try {
      await act();
    } finally {
      setSurplusBusy(false);
    }
  };

  if (!drive.isConfigured()) {
    return <Card id="driveBox" icon="cloud" name="Google Drive" status={t('backup.driveNotConfigured')} dot="">
      <Hint>Set GOOGLE_CLIENT_ID in src/config.ts to enable cloud backup.</Hint>
    </Card>;
  }
  if (!m.driveConnected) {
    return <Card id="driveBox" icon="cloud" name="Google Drive" status={t('backup.driveNotConnected')} dot="">
      <Hint>{backupHint()}</Hint>
      <div class="btn-row"><Button variant="primary" onClick={connectDrive}>{t('backup.driveConnect')}</Button></div>
    </Card>;
  }
  return (
    <Card id="driveBox" icon="cloud" name="Google Drive" status={m.last ? t('backup.driveLast', { date: fmtDate(m.last) }) : t('backup.driveNone')} dot={m.needsAuth || m.error ? 'bad' : 'ok'}>
      {maskedAccount.value && <Hint>{t('backup.driveAccount', { account: maskedAccount.value })}</Hint>}
      {m.error && <p class="drive-error">{tMsg(m.error, m.errorParams)}</p>}
      {m.warning && <p class="drive-warn">{tMsg(m.warning, { folder: drive.FOLDER_NAME })}</p>}
      {m.cleanupFailed && <p class="drive-warn">{t('backup.cleanupFailed')}</p>}
      {!!surplus.length && <>
        <p class="drive-warn">{t('backup.surplusNotice', { count: surplus.length })}</p>
        <div class="btn-row surplus-actions"><Button variant="danger" disabled={surplusBusy} onClick={surplusAction(deleteSurplus)}>{t('backup.deleteThem')}</Button><Button disabled={surplusBusy} onClick={surplusAction(keepSurplus)}>{t('backup.keepThem')}</Button></div>
      </>}
      {list && (
        <ul class="backup-list">
          {list.length
            ? list.map((f, i) => (
              <li key={f.id}>
                <span><span class="when">{fmtDate(f.createdTime)}{i === 0 && <small class="latest"><i class="dot accent" />{t('backup.latest')}</small>}</span><small>{t('backup.fileInfo', { count: f.dials, size: fmtSize(f.size) })}</small></span>
                <Button onClick={() => restoreCloud(f)}>{t('backup.restore')}</Button>
              </li>
            ))
            : <li><small>{t('backup.cloudEmpty')}</small></li>}
        </ul>
      )}
      <div class="btn-row">
        {m.needsAuth
          ? <Button variant="primary" onClick={connectDrive}>{t('common.reconnect')}</Button>
          : <Button variant="primary" disabled={busy} onClick={async () => {
            setBusy(true);
            await backupNow();
            setBusy(false);
          }}>{t('backup.backUpNow')}</Button>}
        <Button onClick={disconnectDrive}>{t('backup.disconnect')}</Button>
      </div>
    </Card>
  );
}

function AutoBackupSection() {
  if (!drive.isConfigured() || !backupMeta.value.driveConnected) return null;
  return (
    <>
      <Section title={t('backup.sectionAuto')}>
        <SegRow k="backupFrequency" label={t('backup.frequency')} stack options={[
          { value: 'daily', label: t('backup.freqDaily') },
          { value: 'weekly', label: t('backup.freqWeekly') },
          { value: 'monthly', label: t('backup.freqMonthly') },
          { value: 'off', label: t('backup.freqOff') },
        ]} />
        <Row label={t('backup.keepLabel')} hint={t('backup.keepHint')}>
          <Seg setting="backupKeep" value={String(settings.value.backupKeep)}
            options={BACKUP_KEEP_OPTIONS.map((n) => ({ value: String(n), label: String(n) }))}
            onValue={(v) => setSetting('backupKeep', Number(v) as BackupKeep)} />
        </Row>
      </Section>
      <Hint>{backupHint(!backupMeta.value.needsAuth)}</Hint>
    </>
  );
}

export const BackupPane = () => (
  <>
    <SyncCard />
    <DriveCard />
    <AutoBackupSection />
    <Section title={t('backup.sectionFile')}>
      <Row label={t('backup.exportLabel')} hint={t('backup.exportHint')}>
        <Button id="exportBtn" onClick={exportBoard}>{t('backup.exportButton')}</Button>
      </Row>
      <Row label={t('backup.importLabel')} hint={t('backup.importHint')}>
        <FileButton id="importBtn" inputId="importFile" accept="application/json,.json" onFile={importFile}>{t('backup.importButton')}</FileButton>
      </Row>
    </Section>
  </>
);
