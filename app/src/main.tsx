// Must stay the first import: installs the chrome.* mock under `npm run dev` before anything reads it.
import './dev/chrome-mock.ts';
import { render } from 'preact';
import { followStorage, loadAll } from './state.ts';
import './styles/base.css';
import { followPageKeys } from './pageKeys.ts';
import { restoreIfEmpty } from './sync.ts';
import { App } from './views/App.tsx';
import { applyTheme } from './views/theme.ts';

await restoreIfEmpty().catch(() => {});
await loadAll();
followStorage();
applyTheme();
followPageKeys();
render(<App />, document.body);
