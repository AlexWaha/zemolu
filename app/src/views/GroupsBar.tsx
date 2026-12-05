import { useRef } from 'preact/hooks';
import { deleteGroup, selectGroup, sortGroups } from '../actions.ts';
import { useSortable } from '../sortable.ts';
import { board, currentGroupId, groupEditor, settingsOpen } from '../state.ts';
import { IconButton } from '../ui/Button.tsx';
import { showMenu } from '../ui/Menu.tsx';
import { cx } from '../ui/util.ts';
import './GroupsBar.css';

/** Group tabs (drag to reorder, tiles can be dropped on them), add group, settings. */
export function GroupsBar() {
  const nav = useRef<HTMLElement>(null);
  const active = currentGroupId.value;
  useSortable(nav, { items: '.group-tab', canSort: () => true, onSort: (_id, order) => sortGroups(order) });
  const edit = (group: (typeof board.value.groups)[number] | null) => (groupEditor.value = { group });

  return (
    <header class="top">
      <nav id="groups" class="groups" ref={nav}>
        {board.value.groups.map((g) => (
          <button key={g.id} class={cx('group-tab', g.id === active && 'active')} data-id={g.id} title={g.title}
            onClick={() => selectGroup(g.id)}
            onDblClick={() => edit(g)}
            onContextMenu={(e) => showMenu(e, [['Edit', () => edit(g)], ['Delete', () => deleteGroup(g), 'danger']])}>
            {g.emoji && <span class="group-emoji">{g.emoji}</span>}
            {g.title}
          </button>
        ))}
      </nav>
      <IconButton id="addGroup" icon="plus" title="Add group" onClick={() => edit(null)} />
      <div class="spacer" />
      <IconButton id="openSettings" icon="gear" title="Settings" onClick={() => (settingsOpen.value = !settingsOpen.value)} />
    </header>
  );
}
