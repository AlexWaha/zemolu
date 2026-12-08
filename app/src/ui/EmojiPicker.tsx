import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { type Key, t } from '../i18n/index.ts';
import './EmojiPicker.css';

const BATCH = 40; // 8 columns x 5 rows

/** Category names, indexed by the group number that leads each line of EMOJI_DATA. */
const CATEGORIES: Key[] = ['emoji.cat0', 'emoji.cat1', 'emoji.cat2', 'emoji.cat3', 'emoji.cat4', 'emoji.cat5', 'emoji.cat6', 'emoji.cat7', 'emoji.cat8'];

type Item = { emoji: string; group: number; words: string };
let cache: { all: Item[] } | null = null;

/** The emoji list (~90 KB) is a separate chunk, loaded on first use. */
async function loadEmoji() {
  if (cache) return cache;
  const { EMOJI_DATA } = await import('../emoji-data.ts');
  const all = EMOJI_DATA.split('\n').map((line) => {
    const space = line.indexOf(' ');
    return { group: +line[0], emoji: line.slice(1, space), words: line.slice(space + 1) };
  });
  return (cache = { all });
}

/**
 * Searchable emoji grid. Buttons are created 40 at a time as the grid scrolls,
 * so opening a dialog stays cheap. Enter in the search box picks the first match.
 */
export function EmojiPicker({ value, onPick, id }: { value: string; onPick: (emoji: string) => void; id?: string }) {
  const [data, setData] = useState(cache);
  const [query, setQuery] = useState('');
  const [shown, setShown] = useState(BATCH);
  const grid = useRef<HTMLDivElement>(null);
  const sentinel = useRef<HTMLDivElement>(null);
  const observer = useRef<IntersectionObserver>(null);

  useEffect(() => {
    if (!data) loadEmoji().then(setData);
  }, []);

  const q = query.trim().toLowerCase();
  const list = useMemo(() => (!data ? [] : q ? data.all.filter((it) => it.words.includes(q)) : data.all), [data, q]);

  // the sentinel sits after the last button: when it scrolls into view, add the next batch
  useEffect(() => {
    observer.current = new IntersectionObserver((entries) => entries[0].isIntersecting && setShown((n) => n + BATCH), { root: grid.current });
    return () => observer.current!.disconnect();
  }, []);
  useEffect(() => {
    // observing again reports the sentinel once more if it is still in view (short list, tall grid)
    const io = observer.current!;
    io.unobserve(sentinel.current!);
    if (shown < list.length) io.observe(sentinel.current!);
  }, [shown, list]);

  const search = (text: string) => {
    setQuery(text);
    setShown(BATCH);
    grid.current!.scrollTop = 0;
  };

  const cells = [];
  for (let i = 0; i < Math.min(shown, list.length); i++) {
    const it = list[i];
    if (!q && (i === 0 || list[i - 1].group !== it.group)) cells.push(<div key={'g' + it.group} class="emoji-cat">{t(CATEGORIES[it.group])}</div>);
    cells.push(<button key={it.emoji} type="button" class={it.emoji === value ? 'active' : undefined} onClick={() => onPick(it.emoji)}>{it.emoji}</button>);
  }

  return (
    <div class="emoji-picker" id={id}>
      <input type="search" class="emoji-search" placeholder={t('emoji.search')} autocomplete="off" value={query}
        onInput={(e) => search(e.currentTarget.value)}
        onKeyDown={(e) => {
          // Enter would submit the surrounding form; pick the first match instead
          if (e.key !== 'Enter') return;
          e.preventDefault();
          if (list[0]) onPick(list[0].emoji);
        }} />
      <div class="emoji-grid" ref={grid}>
        {cells}
        <div class="emoji-more" ref={sentinel} />
      </div>
    </div>
  );
}
