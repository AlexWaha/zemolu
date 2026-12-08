import { t } from '../i18n/index.ts';
import { dialEditor, settings, settingsOpen } from '../state.ts';
import { IconButton } from '../ui/Button.tsx';
import './Fab.css';

/** Round "+" in the corner: adds a tile. Same glass look as the groups bar buttons, only bigger. */
export const Fab = () =>
  settings.value.addTile === 'corner' ? <IconButton id="addTile" class="fab" inert={settingsOpen.value} icon="plus" title={t('fab.addTile')} onClick={() => (dialEditor.value = { dial: null })} /> : null;
