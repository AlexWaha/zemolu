import { dialEditor, settings } from '../state.ts';
import { IconButton } from '../ui/Button.tsx';
import './Fab.css';

/** Round "+" in the corner: adds a tile. Same glass look as the groups bar buttons, only bigger. */
export const Fab = () =>
  settings.value.addTile === 'corner' ? <IconButton id="addTile" class="fab" icon="plus" title="Add tile" onClick={() => (dialEditor.value = { dial: null })} /> : null;
