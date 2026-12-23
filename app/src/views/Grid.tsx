import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { currentGroup, groupDials, moveDial, offerManualOrder, sortDials } from '../actions.ts';
import { t } from '../i18n/index.ts';
import { WORKER_STRINGS } from '../i18n/lang.ts';
import { dragging, fadeIn, justDropped, reduced, slide, useSortable } from '../sortable.ts';
import { backupMeta, board, currentGroupId, dialEditor, maskedAccount, settingsOpen, wantedLang } from '../state.ts';
import { Icon } from '../ui/Icon.tsx';
import { cx } from '../ui/util.ts';
import { BoardStatus, BoardTitle } from './BoardExtras.tsx';
import './Grid.css';
import { Tile } from './Tile.tsx';

const MIN_TILE = 110;
// the entrance (tile-in in Grid.css) ends the class on animationend; this timer is only the safety net when no end event comes, and asks the running animations instead of copying their timing
const ENTER_RECHECK_MS = 100;
const ENTER_CEILING_MS = 2000;

const px = (value: string) => parseFloat(value) || 0;

/** The room a heading or status line takes in the page. */
function heightOf(el: HTMLElement | null) {
  if (!el) return 0;
  const style = getComputedStyle(el);
  return el.offsetHeight + px(style.marginTop) + px(style.marginBottom);
}

/** "Fit to screen": pick columns and tile width so the whole group fits the window, tiles not narrower than MIN_TILE. */
function fitGrid(grid: HTMLElement) {
  const board_ = grid.parentElement!;
  grid.style.removeProperty('max-width');
  board_.style.removeProperty('--grid-max');
  const s = board.value.settings;
  const n = grid.querySelectorAll('.tile, .add-tile').length;
  if (!s.fitScreen || !n) {
    grid.style.removeProperty('--cols');
    return;
  }

  const boardBox = getComputedStyle(board_);
  // a style may frame the grid with padding and borders
  const box = getComputedStyle(grid);
  const sideX = px(box.paddingLeft) + px(box.paddingRight);
  const insetX = sideX + px(box.borderLeftWidth) + px(box.borderRightWidth);
  const insetY = px(box.paddingTop) + px(box.paddingBottom) + px(box.borderTopWidth) + px(box.borderBottomWidth) + px(box.marginTop) + px(box.marginBottom);
  const banner = document.getElementById('banner');
  const availW = grid.clientWidth - sideX;
  const bar = document.querySelector<HTMLElement>('.top')!.getBoundingClientRect().height; // in the page flow, top or bottom
  const availH = innerHeight - bar - (banner ? banner.offsetHeight + 8 : 0)
    - px(boardBox.paddingTop) - px(boardBox.paddingBottom) - insetY
    - heightOf(board_.querySelector('.board-title')) - heightOf(document.querySelector('.board-status'));
  const [rw, rh] = s.ratio.split('/').map(Number);
  // what a tile has around its picture (title line, card padding, borders), measured: layout sizes, so the tiles' enter animation does not matter.
  // The largest wins: a tile with an empty title has less
  let extraX = 0;
  let extraY = 0;
  for (const tile of grid.querySelectorAll<HTMLElement>('.tile')) {
    const thumb = tile.querySelector<HTMLElement>('.thumb')!;
    extraX = Math.max(extraX, tile.offsetWidth - thumb.offsetWidth);
    extraY = Math.max(extraY, tile.offsetHeight - thumb.offsetHeight);
  }
  // Grid.css caps the columns on narrow windows (--max-cols) and shrinks the gap, also with the columns and the width: ask the grid, so the numbers live in one place
  const style = getComputedStyle(grid);
  const cap = parseInt(style.getPropertyValue('--max-cols'), 10) || 12;
  for (let c = Math.min(s.columns, cap); c <= cap; c++) {
    // the gap this count of columns gets: the grid's tracks are one column wide (the computed gap is a calc() with a percentage, not pixels)
    grid.style.setProperty('--cols', String(c));
    const g = Math.max(0, (availW - c * parseFloat(style.gridTemplateColumns)) / (c - 1));
    const rows = Math.ceil(n / c);
    const byWidth = (availW - (c - 1) * g) / c;
    // the tile width at which the rows fill the height; 1px less, as the offset sizes above are whole pixels
    const byHeight = ((availH - (rows - 1) * g) / rows - extraY - 1) * (rw / rh) + extraX;
    const w = Math.min(byWidth, byHeight);
    // done when it fits, or when more columns would only make tiles too narrow
    if (w >= MIN_TILE || byWidth < MIN_TILE * 1.2 || c === cap) {
      // tiles that cannot reach MIN_TILE even at the most columns the window allows: the page scrolls, so use the full width
      const tile = c === cap && w < MIN_TILE ? byWidth : Math.max(w, Math.min(MIN_TILE, byWidth));
      grid.style.setProperty('--cols', String(c));
      grid.style.maxWidth = c * tile + (c - 1) * g + insetX + 'px';
      board_.style.setProperty('--grid-max', grid.style.maxWidth); // the heading lines up with the grid
      return;
    }
  }
}

type Places = Map<string, readonly [x: number, y: number, width: number]>;

/** Tile positions by id: x in window coordinates (so a refit that moves the whole grid counts), y inside the grid, and the width, as laid out: the enter animation (tile-in) moves a tile's drawn box but not its layout (a hover lift is on .thumb). A tile in the middle of its own slide reports the x it is drawn at, so a second change continues from there. */
function tilePlaces(grid: HTMLElement): Places {
  const at: Places = new Map();
  const gridLeft = grid.getBoundingClientRect().left + grid.clientLeft; // the grid is the tiles' offset parent (Grid.css)
  for (const el of grid.querySelectorAll<HTMLElement>('.tile, .add-tile')) {
    // a tile in the middle of its own slide continues from where it is drawn; otherwise its layout x (the tile-in animation is not counted)
    const sliding = el.getAnimations().some((a) => mine.has(a) && (a.effect as KeyframeEffect).getKeyframes().some((k) => k.transform));
    const x = sliding ? el.getBoundingClientRect().left : gridLeft + el.offsetLeft;
    at.set(el.dataset.id ?? 'add', [x, el.offsetTop, el.offsetWidth]);
  }
  return at;
}

const oneRow = (at: Places) => [...at.values()].every(([, y], _, all) => Math.abs(y - all[0][1]) < 1);

/** The columns the grid lays out now: the setting or the Fit pick, capped for the window width (--max-cols in Grid.css). */
function columnsNow(grid: HTMLElement) {
  const style = getComputedStyle(grid);
  return Math.min(parseInt(style.getPropertyValue('--cols'), 10) || 12, parseInt(style.getPropertyValue('--max-cols'), 10) || 12);
}

/** The layout the tiles are drawn in: columns, the window cap, the gap and the grid width. The settings reach the CSS variables before the grid renders, so a slide compares this with the layout of the last commit. */
function layoutOf(grid: HTMLElement) {
  const style = getComputedStyle(grid);
  return [columnsNow(grid), style.getPropertyValue('--max-cols'), style.columnGap, style.maxWidth].join('/');
}

/** The slides and fades this grid started for a changed row; a drag's own slides are not in here. */
const mine = new WeakSet<Animation>();
const own = (a: Animation | undefined) => a && mine.add(a);

/** Cancel the slides and fades this grid started and that are still running, so no leftover offset plays over a new layout (other tiles, or columns, gap or width) and the layout can be measured. */
function settle(grid: HTMLElement) {
  for (const a of grid.getAnimations({ subtree: true })) if (mine.has(a)) a.cancel();
}

/** True while any tile of the grid still has a tile-in running or waiting to start. */
const tileInLive = (grid: HTMLElement) => grid.getAnimations({ subtree: true }).some((a) => (a as CSSAnimation).animationName === 'tile-in' && a.playState !== 'finished' && a.playState !== 'idle');

/** Tiles of the current group. Drag to reorder, or onto a group tab to move. */
export function Grid() {
  const grid = useRef<HTMLDivElement>(null);
  const shownGroup = useRef<string | null>(null);
  const [entering, setEntering] = useState<string | null>(null); // the group whose tiles are playing tile-in; state, so that clearing it renders and drops the enter class
  const dragged = useRef(false); // a tile drag began since the last group switch (any drag sets it, only a switch clears it): the class stays off for this group, and the state is cleared after the drag (a render during it would break the drag contract)
  const drawn = useRef<Places | null>(null); // where the tiles of a short single row are drawn now, read at the start of a render that changes the tiles
  const laidOut = useRef(''); // layoutOf at the last commit or refit
  const layoutChanged = useRef(false); // this commit changed the layout together with the tiles (Reset, restore): no slide
  const lastIds = useRef('');
  const groupId = currentGroupId.value;
  const s = board.value.settings;
  const dials = groupDials(groupId);
  const group = currentGroup();
  const name = group.emoji ? `${group.emoji} ${group.title}` : group.title;
  const paneTitle = `${name} (${dials.length})`;
  const items = dials.length + (s.addTile === 'grid' ? 1 : 0); // the grid items, for CSS to center a row shorter than the columns
  // the empty-grid sentence is one translated string; the icon and the menu name replace {menu} in the middle
  const menu = WORKER_STRINGS[wantedLang.value].ctxAddPage;
  const [before, after = ''] = t(s.addTile === 'corner' ? 'grid.emptyCorner' : 'grid.emptyMenuOnly').split('{menu}');
  // the tiles still show the old layout here (a resize or a refit included): the starting points of the slide below, a slide in flight continues from where it is drawn.
  // Only when the tiles of a short single row changed, and not for a drag: it put the DOM back before this render, so that layout was never painted
  const ids = dials.map((d) => d.id).join() + (s.addTile === 'grid' ? ',add' : '');
  drawn.current = null;
  const idsChanged = ids !== lastIds.current;
  if (idsChanged && grid.current) {
    const shortRow = grid.current.querySelectorAll('.tile, .add-tile').length <= columnsNow(grid.current);
    if (shortRow && shownGroup.current === groupId && !dragging && !justDropped) drawn.current = tilePlaces(grid.current);
    if (!dragging && !justDropped) settle(grid.current);
  }
  lastIds.current = ids;
  // animate tiles in only when switching to a group that has tiles (and motion is allowed), not on every save; the class stays until the entrance is over, so the render of the storage echo does not cancel it.
  // Tiles added, moved or removed while it runs end it: they would replay tile-in
  const switched = shownGroup.current !== groupId;
  if (switched) dragged.current = false;
  const enter = switched ? dials.length > 0 && !reduced() : entering === groupId && !idsChanged && !dragged.current;
  shownGroup.current = groupId;
  useLayoutEffect(() => {
    setEntering(enter ? groupId : null);
    grid.current?.classList.toggle('enter', enter); // onDragStart took the class off the DOM only: when this render computes it again, Preact sees no change and would not add it back
  });
  // safety net when no animationend arrives: end the entrance once no tile-in is running or waiting (Chrome can start the last ones late, screenshot tiles decode first), at the latest after ENTER_CEILING_MS; never during a drag
  useEffect(() => {
    if (!entering) return;
    const started = performance.now();
    let timer = 0;
    const check = () => {
      if (dragging || (grid.current && tileInLive(grid.current) && performance.now() - started < ENTER_CEILING_MS)) timer = window.setTimeout(check, ENTER_RECHECK_MS);
      else setEntering(null);
    };
    timer = window.setTimeout(check, ENTER_RECHECK_MS);
    return () => clearTimeout(timer);
  }, [entering]);

  useSortable(grid, {
    items: '.tile',
    canSort: () => board.value.settings.sortBy === 'manual',
    dropTargets: '.group-tab[data-id]',
    accepts: (target) => target.dataset.id !== currentGroupId.value,
    onSort: (id, order) => sortDials(id, order),
    onDropOnTarget: (id, target) => moveDial(id, target.dataset.id!),
    onSortRefused: offerManualOrder,
    onDragStart: () => {
      // moving the placeholder restarts its tile-in: drop the class from the DOM now; the state is cleared after the drag (see `dragged`)
      grid.current!.classList.remove('enter');
      dragged.current = true;
    },
  });

  /** Fit and remember the layout; true when it differs from the last one, then a slide still running belongs to the old layout. */
  const refit = () => {
    const was = laidOut.current;
    fitGrid(grid.current!);
    laidOut.current = layoutOf(grid.current!);
    const changed = !!was && was !== laidOut.current;
    if (changed) settle(grid.current!);
    return changed;
  };
  /** A tile-in ended or was cancelled: when no tile still has one running or waiting, the entrance is over. Dropping the class at a drag start cancels them too: the state is cleared after the drag. */
  const endEnter = (e: AnimationEvent) => {
    if (e.animationName !== 'tile-in' || dragging) return;
    if (!tileInLive(grid.current!)) setEntering(null);
  };
  useLayoutEffect(() => {
    layoutChanged.current = refit();
  });
  // a tile added to or removed from a short single row re-centers the row: slide the tiles that stay to their new place (FLIP); rows that wrap or unwrap, and the board's own vertical re-centering, are not animated
  useLayoutEffect(() => {
    const was = drawn.current;
    if (!was || !oneRow(was) || layoutChanged.current) return;
    const now = tilePlaces(grid.current!);
    const added = [...now.keys()].some((id) => !was.has(id));
    const removed = [...was.keys()].some((id) => !now.has(id));
    if (!(added || removed) || !oneRow(now)) return;
    if ([...now].some(([id, [, , w]]) => was.has(id) && Math.abs(w - was.get(id)![2]) > 1)) return; // Fit picked another column count: the tiles resize, a slide would only smear that
    for (const el of grid.current!.querySelectorAll<HTMLElement>('.tile, .add-tile')) {
      const id = el.dataset.id ?? 'add';
      const from = was.get(id);
      if (!from) own(fadeIn(el));
      else if (Math.abs(from[0] - now.get(id)![0]) > 1) own(slide(el, from[0] - now.get(id)![0], 0));
    }
  });
  // the banner above the grid comes and goes with the backup state, and the masked account text can add a line to it; it renders in its own pass, so refit once that has settled
  useEffect(() => void refit(), [backupMeta.value, maskedAccount.value]);
  useEffect(() => {
    let frame = 0;
    const onResize = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => void refit());
    };
    addEventListener('resize', onResize);
    return () => removeEventListener('resize', onResize);
  }, []);

  return (
    <>
      <main id="board" class={cx('board', s.centered && 'centered', s.fitScreen && 'fit')} inert={settingsOpen.value}>
        {s.style === 'brutal' && <BoardTitle name={name} count={dials.length} />}
        <div id="grid" class={enter ? 'grid enter' : 'grid'} data-title={paneTitle} style={{ '--items': items || undefined }} ref={grid} onAnimationEnd={endEnter} onAnimationCancel={endEnter}>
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
      {s.style === 'terminal' && <BoardStatus key={groupId} grid={grid} group={paneTitle} />}
    </>
  );
}
