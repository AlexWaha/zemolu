import { countVisit, deleteDial, faviconUrl, refreshIcon, refreshPreview } from '../actions.ts';
import { type Dial, hostOf, isAuto } from '../format.ts';
import { t } from '../i18n/index.ts';
import { addedDial, dialEditor, thumbs } from '../state.ts';
import { showMenu } from '../ui/Menu.tsx';
import { cssUrl } from '../ui/util.ts';

/** The picture part of a tile: screenshot or image, site icon, emoji, or the site's favicon as a fallback. */
export function Thumb({ dial: d }: { dial: Dial }) {
  const data = thumbs.value[d.id];
  const host = <span class="host">{hostOf(d.url)}</span>;
  if (d.thumb === 'emoji' && d.emoji) return <div class="thumb emoji"><span>{d.emoji}</span>{host}</div>;
  if (d.thumb === 'icon') return <div class="thumb icon"><img src={data || faviconUrl(d.url)} alt="" draggable={false} />{host}</div>;
  const src = data || d.image;
  // the picture is its own element, so a style can scale or fade it without the frame
  if (src) return <div class="thumb"><div class="shot" style={{ backgroundImage: cssUrl(src) }} /></div>;
  return (
    <div class="thumb fallback">
      <img src={faviconUrl(d.url)} alt="" draggable={false} />
      {host}
    </div>
  );
}

/** A link to a site. Counts visits; right click opens the tile menu. */
export function Tile({ dial: d, index, newTab }: { dial: Dial; index: number; newTab: boolean }) {
  return (
    <a class={addedDial.value === d.id ? 'tile added' : 'tile'} href={d.url} target={newTab ? '_blank' : undefined} draggable={false} data-id={d.id} data-tint={index % 4} title={d.url}
      style={{ '--i': Math.min(index, 20) }}
      onClick={async (e) => {
        if (newTab || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey) return void countVisit(d.id).catch(() => {});
        e.preventDefault();
        await countVisit(d.id).catch(() => {}); // a failed count must not block the navigation
        location.href = d.url;
      }}
      onAuxClick={(e) => e.button === 1 && countVisit(d.id).catch(() => {})}
      onContextMenu={(e) => showMenu(e, [
        [t('tile.menuOpenNewTab'), () => chrome.tabs.create({ url: d.url, active: false })],
        [t('common.edit'), () => (dialEditor.value = { dial: d })],
        isAuto(d) ? [t('tile.menuRefreshPreview'), () => refreshPreview(d)] : null,
        d.thumb === 'icon' ? [t('tile.menuRefreshIcon'), () => refreshIcon(d)] : null,
        [t('common.delete'), () => deleteDial(d), 'danger'],
      ])}>
      <Thumb dial={d} />
      {/* every style gets the same parts; Grid.css hides the icon and the host, a style shows the ones it uses */}
      {d.title && (
        <div class="tile-title">
          <img class="tile-icon" src={faviconUrl(d.url)} alt="" loading="lazy" draggable={false} />
          <span class="tile-name">{d.title}</span>
          <span class="tile-host">{hostOf(d.url)}</span>
        </div>
      )}
    </a>
  );
}
