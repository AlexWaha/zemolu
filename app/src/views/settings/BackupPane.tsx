import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { backupNow, CLEANUP_FAILED, connectDrive, deleteSurplus, disconnectDrive, exportBoard, importFile, keepSurplus, restoreCloud } from '../../actions.ts';
import { surplusFor } from '../../backup.ts';
import * as drive from '../../drive.ts';
import { BACKUP_KEEP_OPTIONS, type BackupKeep } from '../../format.ts';
import { backupMeta, cloudList, setSetting, settings, syncMeta } from '../../state.ts';
import { Button } from '../../ui/Button.tsx';
import { Hint } from '../../ui/Field.tsx';
import { FileButton } from '../../ui/FileButton.tsx';
import { Icon, type IconName } from '../../ui/Icon.tsx';
import { Row, Section } from '../../ui/List.tsx';
import { Seg } from '../../ui/Seg.tsx';
import './BackupPane.css';
import { SegRow } from './controls.tsx';

const fmtDate = (t: number | string) => new Date(t).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const fmtSize = (b: number) => (b > 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

const BACKUP_HINTS = {
  daily: 'Automatic daily backup to a "Zemolu Backups" folder.',
  weekly: 'Automatic weekly backup to a "Zemolu Backups" folder.',
  monthly: 'Automatic monthly backup to a "Zemolu Backups" folder.',
  off: 'Automatic backup is off.',
};

/** `now` adds the pointer to "Back up now", only for the card that has that button. */
const backupHint = (now = false) => {
  const { backupFrequency, backupKeep } = settings.value;
  const off = now && backupFrequency === 'off' ? ' Use "Back up now" to save a copy.' : '';
  return `${BACKUP_HINTS[backupFrequency]}${off} The ${backupKeep} newest backups are kept.`;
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
  return (
    <Card id="syncBox" icon="sync" name="Browser sync" dot={m.error ? 'bad' : m.last ? 'ok' : ''}
      status={m.error ? 'Not syncing' : m.last ? 'Synced ' + fmtDate(m.last) : 'Waiting for first sync'}>
      {m.error && <p class="drive-error">{m.error}</p>}
      <Hint>
        Tiles, groups and settings follow your browser account and come back after a reinstall. Previews are not synced.
        {m.bytes ? ` Using ${Math.round(m.bytes / 1024)} KB of 100 KB.` : ''}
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
    return <Card id="driveBox" icon="cloud" name="Google Drive" status="Not configured" dot="">
      <Hint>Set GOOGLE_CLIENT_ID in src/config.ts to enable cloud backup.</Hint>
    </Card>;
  }
  if (!m.driveConnected) {
    return <Card id="driveBox" icon="cloud" name="Google Drive" status="Not connected" dot="">
      <Hint>{backupHint()}</Hint>
      <div class="btn-row"><Button variant="primary" onClick={connectDrive}>Connect Google Drive</Button></div>
    </Card>;
  }
  return (
    <Card id="driveBox" icon="cloud" name="Google Drive" status={m.last ? 'Last backup ' + fmtDate(m.last) : 'No backups yet'} dot={m.needsAuth || m.error ? 'bad' : 'ok'}>
      {m.error && <p class="drive-error">{m.error}</p>}
      {m.warning && <p class="drive-warn">{m.warning}</p>}
      {m.cleanupFailed && <p class="drive-warn">{CLEANUP_FAILED}</p>}
      {!!surplus.length && <>
        <p class="drive-warn">{surplus.length === 1 ? '1 older backup is over your Keep limit.' : `${surplus.length} older backups are over your Keep limit.`}</p>
        <div class="btn-row surplus-actions"><Button variant="danger" disabled={surplusBusy} onClick={surplusAction(deleteSurplus)}>Delete them</Button><Button disabled={surplusBusy} onClick={surplusAction(keepSurplus)}>Keep them</Button></div>
      </>}
      {list && (
        <ul class="backup-list">
          {list.length
            ? list.map((f, i) => (
              <li key={f.id}>
                <span><span class="when">{fmtDate(f.createdTime)}{i === 0 && <small class="latest"><i class="dot accent" />Latest</small>}</span><small>{f.dials} tiles, {fmtSize(f.size)}</small></span>
                <Button onClick={() => restoreCloud(f)}>Restore</Button>
              </li>
            ))
            : <li><small>No backups in the cloud yet</small></li>}
        </ul>
      )}
      <div class="btn-row">
        {m.needsAuth
          ? <Button variant="primary" onClick={connectDrive}>Reconnect</Button>
          : <Button variant="primary" disabled={busy} onClick={async () => {
            setBusy(true);
            await backupNow();
            setBusy(false);
          }}>Back up now</Button>}
        <Button onClick={disconnectDrive}>Disconnect</Button>
      </div>
    </Card>
  );
}

function AutoBackupSection() {
  if (!drive.isConfigured() || !backupMeta.value.driveConnected) return null;
  return (
    <>
      <Section title="Automatic backup">
        <SegRow k="backupFrequency" label="Frequency" options={[
          { value: 'daily', label: 'Daily' },
          { value: 'weekly', label: 'Weekly' },
          { value: 'monthly', label: 'Monthly' },
          { value: 'off', label: 'Off' },
        ]} />
        <Row label="Keep" hint="Newest backups">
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
    <Section title="File">
      <Row label="Export" hint="Save tiles, groups and settings to a JSON file in Downloads">
        <Button id="exportBtn" onClick={exportBoard}>Export</Button>
      </Row>
      <Row label="Import" hint="This extension's backups or Speed Dial 2 exports">
        <FileButton id="importBtn" inputId="importFile" accept="application/json,.json" onFile={importFile}>Import</FileButton>
      </Row>
    </Section>
  </>
);
