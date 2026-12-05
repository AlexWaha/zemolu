import { h } from './dom.ts';

const BATCH = 40; // 8 columns x 5 rows

type Item = { emoji: string; group: number; words: string };

/**
 * Searchable emoji grid. The emoji list (~90 KB) is a separate chunk loaded on first use;
 * buttons are created 40 at a time as the grid scrolls, so opening a dialog stays cheap.
 */
export function emojiPicker(root: HTMLElement, onPick: (emoji: string) => void) {
  const search = h('input', { type: 'search', class: 'emoji-search', placeholder: 'Search emoji', autocomplete: 'off' });
  const grid = h('div', { class: 'emoji-grid' });
  const sentinel = h('div', { class: 'emoji-more' });
  grid.append(sentinel);
  root.append(search, grid);

  let all: Item[] | null = null;
  let groups: string[] = [];
  let list: Item[] = [];
  let shown = 0;
  let selected = '';

  // the sentinel sits after the last button: when it scrolls into view, add the next batch
  const io = new IntersectionObserver((entries) => entries[0].isIntersecting && more(), { root: grid });
  io.observe(sentinel);

  function more() {
    if (shown >= list.length) return;
    const searching = !!search.value.trim();
    const end = Math.min(shown + BATCH, list.length);
    const frag = document.createDocumentFragment();
    for (let i = shown; i < end; i++) {
      const it = list[i];
      if (!searching && (i === 0 || list[i - 1].group !== it.group)) frag.append(h('div', { class: 'emoji-cat' }, groups[it.group]));
      frag.append(h('button', { type: 'button', class: it.emoji === selected ? 'active' : null }, it.emoji));
    }
    grid.insertBefore(frag, sentinel);
    shown = end;
    // still in view after this batch (short list, tall grid): observing again reports it once more
    io.unobserve(sentinel);
    io.observe(sentinel);
  }

  function show() {
    if (!all) return;
    const q = search.value.trim().toLowerCase();
    list = q ? all.filter((it) => it.words.includes(q)) : all;
    shown = 0;
    grid.replaceChildren(sentinel);
    grid.scrollTop = 0;
    more();
  }

  async function load() {
    if (all) return;
    const { EMOJI_GROUPS, EMOJI_DATA } = await import('./emoji-data.ts');
    if (all) return;
    groups = EMOJI_GROUPS;
    all = EMOJI_DATA.split('\n').map((line) => {
      const space = line.indexOf(' ');
      return { group: +line[0], emoji: line.slice(1, space), words: line.slice(space + 1) };
    });
    show();
  }

  grid.addEventListener('click', (e) => {
    const b = (e.target as Element).closest('button');
    if (b) onPick(b.textContent!);
  });
  search.addEventListener('input', show);
  // Enter would submit the surrounding form; pick the first match instead.
  search.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    if (list[0]) onPick(list[0].emoji);
  });

  return {
    /** Call when the dialog opens: clears the search, scrolls to the top, highlights `emoji`. */
    reset(emoji: string) {
      selected = emoji;
      search.value = '';
      if (all) show();
      else load();
    },
    select(emoji: string) {
      selected = emoji;
      grid.querySelectorAll('button').forEach((b) => b.classList.toggle('active', b.textContent === emoji));
    },
  };
}
