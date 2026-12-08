// Must stay the first import: installs the chrome.* mock under `npm run dev` before anything reads it.
import './dev/chrome-mock.ts';
import { computed, effect } from '@preact/signals';
import { render } from 'preact';
import { active, resolveLang, setLanguage, t } from './i18n/index.ts';
import { board, followStorage, loadAll } from './state.ts';
import './styles/base.css';
import { followPageKeys } from './pageKeys.ts';
import { restoreIfEmpty } from './sync.ts';
import { App } from './views/App.tsx';
import { applyTheme } from './views/theme.ts';

await restoreIfEmpty().catch(() => {});
await loadAll();
followStorage();
// Not awaited: the first frame is English, the chosen language replaces it when its chunk has loaded.
const wanted = computed(() => resolveLang(board.value.settings.language, chrome.i18n.getUILanguage()));
effect(() => void setLanguage(wanted.value));
// Runs in the same step as the table write, so the tab title and the font language never lag behind the text.
effect(() => {
  document.documentElement.lang = active.value.lang;
  document.title = t('app.tabTitle');
});
applyTheme();
followPageKeys();
render(<App />, document.body);
