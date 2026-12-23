import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { deleteGroup, selectGroup, sortGroups } from '../actions.ts';
import { t } from '../i18n/index.ts';
import { useSortable } from '../sortable.ts';
import { board, currentGroupId, groupEditor, settingsOpen } from '../state.ts';
import { IconButton } from '../ui/Button.tsx';
import { Icon } from '../ui/Icon.tsx';
import { showMenu } from '../ui/Menu.tsx';
import { cx } from '../ui/util.ts';
import './GroupsBar.css';

/** Ids of the tabs that fit next to the "more" button: the active one always, then the others in order. */
function fitTabs(nav: HTMLElement, active: string): string[] | null {
  const top = nav.parentElement!;
  const cs = getComputedStyle(top);
  const gap = parseFloat(cs.columnGap) || 0;
  let room = top.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  for (const el of top.children as HTMLCollectionOf<HTMLElement>) {
    if (el === nav || getComputedStyle(el).position === 'absolute' || getComputedStyle(el).display === 'none') continue;
    room -= gap + (el.classList.contains('spacer') ? 0 : el.offsetWidth);
  }
  const ns = getComputedStyle(nav);
  const tabGap = parseFloat(ns.columnGap) || 0;
  room -= parseFloat(ns.paddingLeft) + parseFloat(ns.paddingRight);
  const tabs = [...nav.querySelectorAll<HTMLElement>('.group-tab[data-id]')];
  const width = (el: HTMLElement) => el.getBoundingClientRect().width;
  if (tabs.reduce((sum, el) => sum + width(el) + tabGap, -tabGap) <= room) return null;

  room -= width(nav.querySelector<HTMLElement>('.more')!) + tabGap;
  const first = tabs.find((el) => el.dataset.id === active) || tabs[0];
  room -= width(first);
  const shown = [first.dataset.id!];
  for (const el of tabs) {
    if (el === first) continue;
    if (width(el) + tabGap > room) break;
    room -= width(el) + tabGap;
    shown.push(el.dataset.id!);
  }
  return shown;
}

/** Group tabs (drag to reorder, tiles can be dropped on them), add group, settings. Tabs that do not fit go to a menu. */
export function GroupsBar() {
  const nav = useRef<HTMLElement>(null);
  const [shown, setShown] = useState<string[] | null>(null);
  const [, resized] = useState(0);
  const active = currentGroupId.value;
  const groups = board.value.groups;
  useSortable(nav, { items: '.group-tab[data-id]:not(.over)', canSort: () => true, onSort: (id, order) => sortGroups(id, order) });
  const edit = (group: (typeof groups)[number] | null) => (groupEditor.value = { group });
  const label = (g: (typeof groups)[number]) => (g.emoji ? g.emoji + ' ' : '') + g.title;

  // every tab is rendered (the hidden ones invisibly) so their widths can be measured
  useLayoutEffect(() => {
    const next = fitTabs(nav.current!, active);
    if (String(next) !== String(shown)) setShown(next);
  });
  useLayoutEffect(() => {
    const ro = new ResizeObserver(() => resized((n) => n + 1));
    ro.observe(nav.current!.parentElement!);
    return () => ro.disconnect();
  }, []);

  const hidden = shown ? groups.filter((g) => !shown.includes(g.id)) : [];
  return (
    <header class="top" inert={settingsOpen.value}>
      <nav id="groups" class="groups" ref={nav}>
        {groups.map((g) => (
          <button key={g.id} class={cx('group-tab', g.id === active && 'active', shown && !shown.includes(g.id) && 'over')} data-id={g.id} title={g.title}
            onClick={() => selectGroup(g.id)}
            onDblClick={() => edit(g)}
            onContextMenu={(e) => showMenu(e, [[t('common.edit'), () => edit(g)], [t('common.delete'), () => deleteGroup(g), 'danger']])}>
            {g.emoji && <span class="group-emoji">{g.emoji}</span>}
            {g.title}
          </button>
        ))}
        <button type="button" id="moreGroups" class={cx('group-tab more', !hidden.length && 'over')} title={t('groups.more')}
          onClick={(e) => {
            e.stopPropagation();
            showMenu(e.currentTarget, hidden.map((g) => [label(g), () => selectGroup(g.id)]));
          }}>
          <Icon name="menu" />
        </button>
      </nav>
      <IconButton id="addGroup" icon="plus" title={t('groups.add')} onClick={() => edit(null)} />
      <div class="spacer" />
      <IconButton id="openSettings" icon="gear" title={t('groups.settings')} onClick={() => (settingsOpen.value = !settingsOpen.value)} />
    </header>
  );
}
