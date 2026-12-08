import { useEffect, useLayoutEffect, useRef } from 'preact/hooks';
import { groupDials, moveDial, sortDials } from '../actions.ts';
import { t } from '../i18n/index.ts';
import { WORKER_STRINGS } from '../i18n/lang.ts';
import { useSortable } from '../sortable.ts';
import { backupMeta, board, currentGroupId, dialEditor, settingsOpen, wantedLang } from '../state.ts';
import { Icon } from '../ui/Icon.tsx';
import './Grid.css';
import { Tile } from './Tile.tsx';

const MIN_TILE = 110;

/** "Fit to screen": pick columns and tile width so the whole group fits the window, tiles not narrower than MIN_TILE. */
function fitGrid(grid: HTMLElement) {
  grid.style.removeProperty('max-width');
  const s = board.value.settings;
  const n = grid.querySelectorAll('.tile, .add-tile').length;
  if (!s.fitScreen || !n) {
    grid.style.removeProperty('--cols');
    return;
  }

  const board_ = getComputedStyle(grid.parentElement!);
  const banner = document.getElementById('banner');
  const availW = grid.clientWidth;
  const bar = document.querySelector<HTMLElement>('.top')!.getBoundingClientRect().height; // in the page flow, top or bottom
  const availH = innerHeight - bar - (banner ? banner.offsetHeight + 8 : 0)
    - parseFloat(board_.paddingTop) - parseFloat(board_.paddingBottom);
  const [rw, rh] = s.ratio.split('/').map(Number);
  // what a tile has below its picture: the gap and the title, measured (layout sizes, so the tiles' enter animation does not matter)
  const first = grid.querySelector<HTMLElement>('.tile');
  // shown or hidden comes from the setting; a tile with an empty title measures 0, so take the first label that has a line
  const label = s.showTitles ? [...grid.querySelectorAll<HTMLElement>('.tile-title')].find((l) => l.offsetHeight) : undefined;
  const lineHeight = label ? Math.ceil(parseFloat(getComputedStyle(label).lineHeight) || label.offsetHeight) : 0;
  const title = first && s.showTitles ? lineHeight + parseFloat(getComputedStyle(first).rowGap) : 0;
  // Grid.css caps the columns on narrow windows (--max-cols) and shrinks the gap: ask the grid, so the numbers live in one place
  const style = getComputedStyle(grid);
  const cap = parseInt(style.getPropertyValue('--max-cols'), 10) || 12;
  const g = parseFloat(style.columnGap) || 0;
  for (let c = Math.min(Math.max(Math.round(Number(s.columns)) || 2, 1), cap); c <= cap; c++) {
    const rows = Math.ceil(n / c);
    const byWidth = (availW - (c - 1) * g) / c;
    const byHeight = ((availH - (rows - 1) * g) / rows - title) * (rw / rh);
    const w = Math.min(byWidth, byHeight);
    // done when it fits, or when more columns would only make tiles too narrow
    if (w >= MIN_TILE || byWidth < MIN_TILE * 1.2 || c === cap) {
      // tiles that cannot reach MIN_TILE even at the most columns the window allows: the page scrolls, so use the full width
      const tile = c === cap && w < MIN_TILE ? byWidth : Math.max(w, Math.min(MIN_TILE, byWidth));
      grid.style.setProperty('--cols', String(c));
      grid.style.maxWidth = c * tile + (c - 1) * g + 'px';
      return;
    }
  }
}

/** Tiles of the current group. Drag to reorder, or onto a group tab to move. */
export function Grid() {
  const grid = useRef<HTMLDivElement>(null);
  const shownGroup = useRef<string | null>(null);
  const groupId = currentGroupId.value;
  const s = board.value.settings;
  const dials = groupDials(groupId);
  // the empty-grid sentence is one translated string; the icon and the menu name replace {menu} in the middle
  const menu = WORKER_STRINGS[wantedLang.value].ctxAddPage;
  const [before, after = ''] = t(s.addTile === 'corner' ? 'grid.emptyCorner' : 'grid.emptyMenuOnly').split('{menu}');
  // animate tiles in only when switching groups, not on every save
  const enter = shownGroup.current !== groupId;
  shownGroup.current = groupId;

  useSortable(grid, {
    items: '.tile',
    canSort: () => board.value.settings.sortBy === 'manual',
    dropTargets: '.group-tab[data-id]',
    accepts: (target) => target.dataset.id !== currentGroupId.value,
    onSort: (_id, order) => sortDials(order),
    onDropOnTarget: (id, target) => moveDial(id, target.dataset.id!),
  });

  useLayoutEffect(() => fitGrid(grid.current!));
  // the banner above the grid comes and goes with the backup state; it renders in its own pass, so refit once that has settled
  useEffect(() => fitGrid(grid.current!), [backupMeta.value]);
  useEffect(() => {
    let frame = 0;
    const onResize = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => fitGrid(grid.current!));
    };
    addEventListener('resize', onResize);
    return () => removeEventListener('resize', onResize);
  }, []);

  return (
    <main id="board" class={s.centered ? 'board centered' : 'board'} inert={settingsOpen.value}>
      <div id="grid" class={enter ? 'grid enter' : 'grid'} ref={grid}>
        {dials.map((d, i) => <Tile key={d.id} dial={d} index={i} newTab={s.openInNewTab} />)}
        {s.addTile === 'grid' ? (
          <button type="button" id="addTile" class="add-tile" title={t('fab.addTile')} onClick={() => (dialEditor.value = { dial: null })}>
            <span class="thumb"><Icon name="plus" /></span>
          </button>
        ) : !dials.length && (
          <div class="empty">{before}<img class="empty-icon" src="icons/16.png" alt="" width="16" height="16" />{menu}{after}</div>
        )}
      </div>
    </main>
  );
}
