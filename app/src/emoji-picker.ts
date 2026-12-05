import { h } from './dom.ts';

/** Searchable emoji grid. The emoji list (~90 KB) is a separate chunk loaded on first use. */
export function emojiPicker(root: HTMLElement, onPick: (emoji: string) => void) {
  const search = h('input', { type: 'search', class: 'emoji-search', placeholder: 'Search emoji', autocomplete: 'off' });
  const grid = h('div', { class: 'emoji-grid' });
  root.append(search, grid);
  let items: { btn: HTMLButtonElement; words: string }[] | null = null;
  let selected = '';

  const filter = () => {
    const q = search.value.trim().toLowerCase();
    for (const { btn, words } of items || []) btn.hidden = !!q && !words.includes(q);
    grid.querySelectorAll<HTMLElement>('.emoji-cat').forEach((c) => (c.hidden = !!q));
  };
  const mark = () => items?.forEach(({ btn }) => btn.classList.toggle('active', btn.textContent === selected));

  async function load() {
    if (items) return;
    const { EMOJI_GROUPS, EMOJI_DATA } = await import('./emoji-data.ts');
    if (items) return;
    items = [];
    let group = -1;
    for (const line of EMOJI_DATA.split('\n')) {
      const g = +line[0];
      const space = line.indexOf(' ');
      if (g !== group) grid.append(h('div', { class: 'emoji-cat' }, EMOJI_GROUPS[(group = g)]));
      const btn = h('button', { type: 'button' }, line.slice(1, space));
      grid.append(btn);
      items.push({ btn, words: line.slice(space + 1) });
    }
    filter();
    mark();
  }

  grid.addEventListener('click', (e) => {
    const b = (e.target as Element).closest('button');
    if (b) onPick(b.textContent!);
  });
  search.addEventListener('input', filter);
  // Enter would submit the surrounding form; pick the first match instead.
  search.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const first = items?.find(({ btn }) => !btn.hidden);
    if (first) onPick(first.btn.textContent!);
  });

  return {
    /** Call when the dialog opens: clears the search, scrolls to the top, highlights `emoji`. */
    reset(emoji: string) {
      search.value = '';
      grid.scrollTop = 0;
      this.select(emoji);
      filter();
      load();
    },
    select(emoji: string) {
      selected = emoji;
      mark();
    },
  };
}
