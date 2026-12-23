import { dialEditor, groupEditor } from '../state.ts';
import { ConfirmHost } from '../ui/Confirm.tsx';
import { MenuHost } from '../ui/Menu.tsx';
import { Background } from './Background.tsx';
import { Banner } from './Banner.tsx';
import { Fab } from './Fab.tsx';
import { GroupEditor } from './GroupEditor.tsx';
import { GroupsBar } from './GroupsBar.tsx';
import { Grid } from './Grid.tsx';
import { useLenses } from './lens.ts';
import { SettingsPanel } from './settings/SettingsPanel.tsx';
import { TileEditor } from './TileEditor.tsx';

export function App() {
  useLenses();
  const tile = dialEditor.value;
  const group = groupEditor.value;
  return (
    <>
      <Background />
      <GroupsBar />
      <Banner />
      <Grid />
      <Fab />
      <MenuHost />
      {tile && <TileEditor dial={tile.dial} onClose={() => (dialEditor.value = null)} />}
      {group && <GroupEditor group={group.group} onClose={() => (groupEditor.value = null)} />}
      <ConfirmHost />
      <SettingsPanel />
    </>
  );
}
