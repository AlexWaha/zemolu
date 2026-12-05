import { connectDrive, dismissWarning } from '../actions.ts';
import { backupMeta } from '../state.ts';
import { Button } from '../ui/Button.tsx';
import './Banner.css';

/** Backup problems the user should act on, shown above the tiles. */
export function Banner() {
  const m = backupMeta.value;
  if (m.driveConnected && m.needsAuth) {
    return <div id="banner" class="banner"><span>Google Drive backup is paused: sign-in expired.</span><Button onClick={connectDrive}>Reconnect</Button></div>;
  }
  if (m.warning) {
    return <div id="banner" class="banner"><span>{m.warning}</span><Button onClick={dismissWarning}>Dismiss</Button></div>;
  }
  return null;
}
