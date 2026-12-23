// Must stay the first import: installs the chrome.* mock under `npm run dev` before anything reads it.
import './dev/chrome-mock.ts';
import { effect } from '@preact/signals';
import { render } from 'preact';
import { active, setLanguage, t } from './i18n/index.ts';
import { followStorage, loadAll, wantedLang } from './state.ts';
import './styles/base.css';
import { followPageKeys } from './pageKeys.ts';
import { restoreIfEmpty } from './sync.ts';
import { App } from './views/App.tsx';
import { applyTheme } from './views/theme.ts';
// One stylesheet per board style, after the structure the views import.
import './styles/boards/classic.css';
import './styles/boards/glass.css';
import './styles/boards/calm.css';
import './styles/boards/brutal.css';
import './styles/boards/tactile.css';
import './styles/boards/terminal.css';

await restoreIfEmpty().catch(() => {});
await loadAll();
followStorage();
// Not awaited: the first frame is English, the chosen language replaces it when its chunk has loaded.
effect(() => void setLanguage(wantedLang.value));
// Runs in the same step as the table write, so the tab title and the font language never lag behind the text.
effect(() => {
  document.documentElement.lang = active.value.lang;
  document.title = t('app.tabTitle');
});
applyTheme();
followPageKeys();
render(<App />, document.body);
