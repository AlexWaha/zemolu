import type { JSX } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { loadCloudList, resetSettings } from '../../actions.ts';
import { type Key, t } from '../../i18n/index.ts';
import { backupMeta, previewKind, settingsOpen, settingsTab } from '../../state.ts';
import { Button, GhostButton } from '../../ui/Button.tsx';
import { Icon, type IconName } from '../../ui/Icon.tsx';
import { cx } from '../../ui/util.ts';
import { BackupPane } from './BackupPane.tsx';
import { LayoutPane } from './LayoutPane.tsx';
import { LookPane } from './LookPane.tsx';
import './SettingsPanel.css';
import { TilesPane } from './TilesPane.tsx';

const TABS: { id: string; label: Key; icon: IconName; Pane: () => JSX.Element }[] = [
  { id: 'layout', label: 'settings.tabLayout', icon: 'layout', Pane: LayoutPane },
  { id: 'tiles', label: 'settings.tabTiles', icon: 'tiles', Pane: TilesPane },
  { id: 'look', label: 'settings.tabLook', icon: 'look', Pane: LookPane },
  { id: 'backup', label: 'settings.tabBackup', icon: 'backup', Pane: BackupPane },
];

/** Shows the BETA badge next to the name. Set to false for the 1.0 release. */
const BETA = true;

export const closeSettings = () => {
  settingsOpen.value = false;
  previewKind.value = null;
};

/** Side panel with all settings. Every change is saved right away. */
export function SettingsPanel() {
  const open = settingsOpen.value;
  const tab = settingsTab.value;
  const { Pane } = TABS.find((x) => x.id === tab)!;

  useEffect(() => {
    if (open && backupMeta.value.driveConnected && !backupMeta.value.needsAuth) loadCloudList();
  }, [open]);
  useEffect(() => {
    // Escape belongs to an open dialog (a confirm opened from here) or to whoever already handled it
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented && !document.querySelector('dialog[open]')) closeSettings();
    };
    addEventListener('keydown', esc);
    return () => removeEventListener('keydown', esc);
  }, []);
  // The page behind the panel is inert while it is open, and the panel is inert while it is closed, so focus never has
  // anywhere to stay through the swap: move it in on open, and back to the gear on close.
  const wasOpen = useRef(false);
  useEffect(() => {
    if (open) document.getElementById('closeSettings')!.focus({ preventScroll: true });
    else if (wasOpen.current) {
      const at = document.activeElement;
      if (!at || at === document.body || at.closest('#settings')) document.getElementById('openSettings')!.focus({ preventScroll: true });
    }
    wasOpen.current = open;
  }, [open]);

  return (
    <>
      <div id="scrim" class={cx('scrim', open && 'open')} inert={!open} onClick={closeSettings} />
      <aside id="settings" class={cx('panel', open && 'open')} aria-hidden={!open} inert={!open}>
        <div class="panel-head">
          <img class="logo" src="/logo.svg" alt="" />
          <h2>{t('settings.title')}</h2>
          <span class="spacer" />
          <GhostButton id="closeSettings" icon="close" title={t('common.close')} onClick={closeSettings} />
        </div>

        <div class="tabs" role="tablist">
          {TABS.map((x) => (
            <button key={x.id} class={cx('tab', x.id === tab && 'active')} data-tab={x.id} onClick={() => (settingsTab.value = x.id)}>
              <Icon name={x.icon} />{t(x.label)}
            </button>
          ))}
        </div>

        <div class="panel-body">
          <section key={tab} class="pane active" data-pane={tab}><Pane /></section>
        </div>

        <footer class="panel-foot">
          <img class="logo" src="/logo.svg" alt="" />
          <div class="about">
            <b>Zemolu {BETA && <span id="betaBadge" class="beta">{t('settings.beta')}</span>} <span id="appVersion">{chrome.runtime.getManifest().version}</span></b>
            <small>{t('settings.tagline')} {t('settings.by')} <a href="https://zemolu.alexwaha.com" target="_blank" rel="noopener">Alex Vakhovski</a></small>
          </div>
          <Button id="resetSettings" small onClick={resetSettings}>{t('settings.reset')}</Button>
          <a id="kofiLink" class="btn kofi" href="https://ko-fi.com/alexwaha" target="_blank" rel="noopener">
            <Icon name="cup" />{t('settings.kofi')}
          </a>
        </footer>
      </aside>
    </>
  );
}
