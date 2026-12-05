import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { backupNow, connectDrive, disconnectDrive, exportBoard, importFile, restoreCloud } from '../../actions.ts';
import * as drive from '../../drive.ts';
import { backupMeta, cloudList, syncMeta } from '../../state.ts';
import { Button } from '../../ui/Button.tsx';
import { Hint } from '../../ui/Field.tsx';
import { FileButton } from '../../ui/FileButton.tsx';
import { Icon, type IconName } from '../../ui/Icon.tsx';
import { Row, Section } from '../../ui/List.tsx';
import './BackupPane.css';

const fmtDate = (t: number | string) => new Date(t).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const fmtSize = (b: number) => (b > 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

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
  const [busy, setBusy] = useState(false);

  if (!drive.isConfigured()) {
    return <Card id="driveBox" icon="cloud" name="Google Drive" status="Not configured" dot="">
      <Hint>Set GOOGLE_CLIENT_ID in src/config.ts to enable cloud backup.</Hint>
    </Card>;
  }
  if (!m.driveConnected) {
    return <Card id="driveBox" icon="cloud" name="Google Drive" status="Not connected" dot="">
      <Hint>Automatic weekly backup to a "Zemolu Backups" folder. The 2 newest backups are kept.</Hint>
      <div class="btn-row"><Button variant="primary" onClick={connectDrive}>Connect Google Drive</Button></div>
    </Card>;
  }
  return (
    <Card id="driveBox" icon="cloud" name="Google Drive" status={m.last ? 'Last backup ' + fmtDate(m.last) : 'No backups yet'} dot={m.needsAuth || m.error ? 'bad' : 'ok'}>
      {m.error && <p class="drive-error">{m.error}</p>}
      {m.warning && <p class="drive-warn">{m.warning}</p>}
      {list && (
        <ul class="backup-list">
          {list.length
            ? list.map((f) => (
              <li key={f.id}>
                <span>{fmtDate(f.createdTime)}<small>{f.dials} tiles, {fmtSize(f.size)}</small></span>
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

export const BackupPane = () => (
  <>
    <SyncCard />
    <DriveCard />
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
