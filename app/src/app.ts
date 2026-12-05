// Must stay the first import: installs the chrome.* mock under `npm run dev` before store.ts reads it.
import './dev/chrome-mock.ts';
import { runBackup } from './backup.ts';
import { $, closeOnBackdrop, fill, h, icon, ICONS, imageDropZone, readFile, shrinkImage, toast } from './dom.ts';
import * as drive from './drive.ts';
import { emojiPicker } from './emoji-picker.ts';
import { buildBackup, DARK_THEMES, DEFAULT_SETTINGS, type Dial, type Group, hostOf, LIGHT_THEMES, normalizeState, type Palette, parseImport, type RawState, type Settings, type State, type Thumbs, uid } from './format.ts';
import { fetchIcon, fetchOgImage, fetchSiteMeta, imageDataUrl } from './site.ts';
import { dragging, sortable } from './sortable.ts';
import * as store from './store.ts';
import { restoreIfEmpty } from './sync.ts';

let state: State;
let thumbs: Thumbs = {};
let bgData: string | null = null;
let meta: store.BackupMeta = {};
// In Auto mode, the theme kind last touched in settings is shown until the panel closes.
let previewKind: 'light' | 'dark' | null = null;

// ---------- helpers ----------

const faviconUrl = (url: string) => `${chrome.runtime.getURL('/_favicon/')}?pageUrl=${encodeURIComponent(url)}&size=64`;
const cssUrl = (src: string) => `url("${src.replace(/"/g, '%22')}")`;
const fmtDate = (t: number | string) => new Date(t).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const fmtSize = (b: number) => (b > 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

function confirmBox(text: string, okLabel = 'OK'): Promise<boolean> {
  const dlg = $<HTMLDialogElement>('#confirmDlg');
  $('#confirmText').textContent = text;
  $('#confirmYes').textContent = okLabel;
  dlg.returnValue = '';
  dlg.showModal();
  return new Promise((resolve) => dlg.addEventListener('close', () => resolve(dlg.returnValue === 'yes'), { once: true }));
}

function normalizeUrl(raw: string) {
  const s = raw.trim();
  return /^[a-z][a-z0-9+.-]*:/i.test(s) ? s : 'https://' + s;
}

/** Is the color dark enough that light text reads better on it? */
function isDarkColor(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [n >> 16, (n >> 8) & 255, n & 255].map((c) => {
    c /= 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  // equal contrast against the light and the dark text color
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 0.21;
}

/** Tiles whose look the user did not pick: screenshot, og:image or imported image. */
const isAuto = (d: Dial) => !d.thumb || d.thumb === 'capture' || d.thumb === 'og';

// ---------- state ----------

const currentGroupId = () =>
  state.groups.some((g) => g.id === state.settings.lastGroup) ? state.settings.lastGroup! : state.groups[0].id;

async function commit() {
  render();
  await store.saveState(state);
}

function groupDials(groupId: string) {
  const list = state.dials.filter((d) => d.groupId === groupId);
  if (state.settings.sortBy === 'name') return list.sort((a, b) => a.title.localeCompare(b.title));
  if (state.settings.sortBy === 'visits') return list.sort((a, b) => (b.visits || 0) - (a.visits || 0));
  return list;
}

// ---------- rendering ----------

const NAV_SCALE: Record<Settings['navSize'], number> = { s: 0.88, m: 1, l: 1.18 };

function applySettings() {
  const s = state.settings;
  const root = document.documentElement;
  const css = root.style;
  css.setProperty('--cols', String(s.columns));
  css.setProperty('--maxw', s.maxWidth + '%');
  css.setProperty('--gap', s.gap + 'px');
  css.setProperty('--ratio', s.ratio);
  css.setProperty('--radius', s.radius + 'px');
  css.setProperty('--dim', String(s.bgDim));
  css.setProperty('--nav-scale', String(NAV_SCALE[s.navSize] ?? 1));

  const dark = s.theme === 'dark' || (s.theme === 'auto' && (previewKind ? previewKind === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches));
  const p = paletteOf(dark ? 'dark' : 'light');
  const onColor = (c: string) => (isDarkColor(c) ? '#fdfdfe' : '#10243a');
  const vars = {
    'bg-color': p.bg, surface: p.surface, text: p.text, accent: p.accent, 'on-accent': onColor(p.accent),
    'nav-bg': p.navBg, 'nav-text': p.navText, 'nav-active': p.navActive, 'on-nav-active': onColor(p.navActive),
  };
  for (const [k, v] of Object.entries(vars)) css.setProperty('--' + k, v);
  // shadows, warnings and form controls follow how dark the theme actually is
  root.dataset.theme = isDarkColor(p.surface) ? 'dark' : 'light';
  const bg = p.bg;

  const image = bgData || s.bgImageUrl;
  // text drawn straight on the background follows the background, not the theme
  root.dataset.tone = image ? 'image' : isDarkColor(bg) ? 'dark' : 'light';
  $('#bg').style.backgroundImage = image ? cssUrl(image) : '';
  $('#bg').classList.toggle('has-image', !!image);

  const cls = document.body.classList;
  cls.toggle('no-shadow', !s.shadow);
  cls.toggle('hide-titles', !s.showTitles);
  cls.toggle('hide-hosts', !s.showHost);
  cls.toggle('title-left', s.titleAlign === 'left');
  cls.toggle('title-right', s.titleAlign === 'right');
  cls.toggle('nav-center', s.navAlign === 'center');
  cls.toggle('nav-right', s.navAlign === 'right');
  cls.toggle('nav-bottom', s.navPosition === 'bottom');
  $('#board').classList.toggle('centered', s.centered);
  $('#addTile').hidden = !s.showAddTile;
}

function render() {
  applySettings();
  renderGroups();
  renderGrid();
  renderBanner();
  fitGrid();
}

function renderGroups() {
  const active = currentGroupId();
  $('#groups').replaceChildren(
    ...state.groups.map((g) =>
      h('button', {
        class: 'group-tab' + (g.id === active ? ' active' : ''),
        dataset: { id: g.id },
        title: g.title,
        onclick: () => {
          state.settings.lastGroup = g.id;
          commit();
        },
        ondblclick: () => openGroupEditor(g),
        oncontextmenu: (e: MouseEvent) => {
          e.preventDefault();
          showMenu(e.clientX, e.clientY, [
            ['Edit', () => openGroupEditor(g)],
            ['Delete', () => deleteGroup(g), 'danger'],
          ]);
        },
      }, g.emoji ? h('span', { class: 'group-emoji' }, g.emoji) : null, g.title)),
  );
}

function thumbEl(d: Dial) {
  const data = thumbs[d.id];
  const host = h('span', { class: 'host' }, hostOf(d.url));
  if (d.thumb === 'emoji' && d.emoji) return h('div', { class: 'thumb emoji' }, h('span', {}, d.emoji), host);
  if (d.thumb === 'icon') return h('div', { class: 'thumb icon' }, h('img', { src: data || faviconUrl(d.url), alt: '', draggable: 'false' }), host);
  const src = data || d.image;
  if (src) return h('div', { class: 'thumb', style: { backgroundImage: cssUrl(src) } });
  return h('div', { class: 'thumb fallback' },
    h('img', { src: faviconUrl(d.url), alt: '', draggable: 'false' }),
    h('span', {}, hostOf(d.url)));
}

function tileEl(d: Dial) {
  const newTab = state.settings.openInNewTab;
  return h('a', {
    class: 'tile',
    href: d.url,
    target: newTab ? '_blank' : null,
    draggable: 'false',
    dataset: { id: d.id },
    title: d.url,
    onclick: async (e: MouseEvent) => {
      d.visits = (d.visits || 0) + 1;
      if (newTab || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey) {
        store.saveState(state);
        return;
      }
      e.preventDefault();
      await store.saveState(state);
      location.href = d.url;
    },
    onauxclick: (e: MouseEvent) => {
      if (e.button !== 1) return;
      d.visits = (d.visits || 0) + 1;
      store.saveState(state);
    },
    oncontextmenu: (e: MouseEvent) => {
      e.preventDefault();
      showMenu(e.clientX, e.clientY, [
        ['Open in new tab', () => chrome.tabs.create({ url: d.url, active: false })],
        ['Edit', () => openDialEditor(d)],
        isAuto(d) ? ['Refresh preview', () => refreshPreview(d)] : null,
        d.thumb === 'icon' ? ['Refresh icon', () => refreshIcon(d)] : null,
        ['Delete', () => deleteDial(d), 'danger'],
      ]);
    },
  }, thumbEl(d), h('div', { class: 'tile-title' }, d.title));
}

let renderedGroup: string | null = null;

function renderGrid() {
  const groupId = currentGroupId();
  const tiles = groupDials(groupId).map(tileEl);
  // Animate tiles in only when switching groups, not on every save.
  $('#grid').classList.toggle('enter', renderedGroup !== groupId);
  renderedGroup = groupId;
  tiles.forEach((t, i) => t.style.setProperty('--i', String(Math.min(i, 20))));
  if (!tiles.length) {
    $('#grid').replaceChildren(h('div', { class: 'empty' }, 'No tiles yet. Press + or right-click any page and choose "Add page to Zemolu".'));
  } else {
    $('#grid').replaceChildren(...tiles);
  }
}

const MIN_TILE = 110;

/** "Fit to screen": pick columns and tile width so the whole group fits the window, tiles not narrower than MIN_TILE. */
function fitGrid() {
  const grid = $('#grid');
  grid.style.removeProperty('--cols');
  grid.style.removeProperty('max-width');
  const s = state.settings;
  const n = grid.querySelectorAll('.tile').length;
  if (!s.fitScreen || !n) return;

  const board = getComputedStyle($('#board'));
  const banner = $('#banner');
  const availW = grid.clientWidth;
  const availH = innerHeight - $('.top').offsetHeight - (banner.hidden ? 0 : banner.offsetHeight + 8)
    - parseFloat(board.paddingTop) - parseFloat(board.paddingBottom);
  const [rw, rh] = s.ratio.split('/').map(Number);
  const title = s.showTitles ? 26 : 0;
  const g = s.gap;
  for (let c = s.columns; c <= 12; c++) {
    const rows = Math.ceil(n / c);
    const byWidth = (availW - (c - 1) * g) / c;
    const byHeight = ((availH - (rows - 1) * g) / rows - title) * (rw / rh);
    const w = Math.min(byWidth, byHeight);
    // done when it fits, or when more columns would only make tiles too narrow
    if (w >= MIN_TILE || byWidth < MIN_TILE * 1.2 || c === 12) {
      const tile = Math.max(w, Math.min(MIN_TILE, byWidth));
      grid.style.setProperty('--cols', String(c));
      grid.style.maxWidth = c * tile + (c - 1) * g + 'px';
      return;
    }
  }
}

let fitFrame = 0;
addEventListener('resize', () => {
  cancelAnimationFrame(fitFrame);
  fitFrame = requestAnimationFrame(fitGrid);
});

function renderBanner() {
  const el = $('#banner');
  if (meta.driveConnected && meta.needsAuth) {
    fill(el, h('span', {}, 'Google Drive backup is paused: sign-in expired.'),
      h('button', { class: 'btn', onclick: connectDrive }, 'Reconnect'));
  } else if (meta.warning) {
    fill(el, h('span', {}, meta.warning),
      h('button', { class: 'btn', onclick: () => store.patchMeta({ warning: null }) }, 'Dismiss'));
  } else {
    el.replaceChildren();
  }
  el.hidden = !el.childElementCount;
}

// ---------- drag and drop ----------

sortable({
  container: $('#grid'),
  items: '.tile',
  canSort: () => state.settings.sortBy === 'manual',
  dropTargets: '.group-tab',
  accepts: (target) => target.dataset.id !== currentGroupId(),
  onSort: (_id, order) => {
    const groupId = currentGroupId();
    const byId = new Map(state.dials.map((d) => [d.id, d]));
    const sorted = order.map((id) => byId.get(id)!);
    let i = 0;
    state.dials = state.dials.map((d) => (d.groupId === groupId ? sorted[i++] : d));
    commit();
  },
  onDropOnTarget: (id, target) => {
    const dial = state.dials.find((d) => d.id === id)!;
    const group = state.groups.find((g) => g.id === target.dataset.id)!;
    state.dials = state.dials.filter((d) => d !== dial);
    dial.groupId = group.id;
    state.dials.push(dial);
    toast(`Moved to ${group.title}`);
    commit();
  },
});

sortable({
  container: $('#groups'),
  items: '.group-tab',
  canSort: () => true,
  onSort: (_id, order) => {
    const byId = new Map(state.groups.map((g) => [g.id, g]));
    state.groups = order.map((id) => byId.get(id)!);
    commit();
  },
});

// ---------- context menu ----------

type MenuItem = [label: string, run: () => void, cls?: string];

function showMenu(x: number, y: number, items: (MenuItem | null)[]) {
  const menu = $('#menu');
  menu.replaceChildren(...items.filter((i) => i != null).map(([label, run, cls]) =>
    h('button', { class: cls, onclick: () => { hideMenu(); run(); } }, label)));
  menu.hidden = false;
  const r = menu.getBoundingClientRect();
  menu.style.left = Math.min(x, innerWidth - r.width - 8) + 'px';
  menu.style.top = Math.min(y, innerHeight - r.height - 8) + 'px';
}

const hideMenu = () => ($('#menu').hidden = true);
addEventListener('click', (e) => !(e.target as Element).closest('#menu') && hideMenu());
addEventListener('blur', hideMenu);
addEventListener('scroll', hideMenu, true);
addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  hideMenu();
  closeSettings();
});

// ---------- dial editor ----------

type Look = 'auto' | 'icon' | 'emoji' | 'custom';

const dialForm = $<HTMLFormElement>('#dialForm');
// `form.title` is the form's own title attribute, so that field is looked up by name.
const dialTitle = dialForm.elements.namedItem('title') as HTMLInputElement;
// touched: the user picked a look, so the automatic pick for a new tile stays out of the way.
// noShare: the new tile's site has no share image. autoTitle: the title we filled in ourselves.
let editing: { dial: Dial | null; look: Look; upload?: string; icon?: string; touched?: boolean; noShare?: boolean; autoTitle?: string } = { dial: null, look: 'auto' };

const lookOf = (d: Dial | null): Look => (d?.thumb === 'icon' || d?.thumb === 'emoji' || d?.thumb === 'custom' ? d.thumb : 'auto');

const tilePicker = emojiPicker($('#tileEmojiPicker'), (e) => {
  dialForm.emoji.value = e;
  renderLook();
});

function renderLook() {
  const { dial, look } = editing;
  const url = dialForm.url.value.trim();
  $('#lookSeg').querySelectorAll<HTMLElement>('button').forEach((b) => b.classList.toggle('active', b.dataset.value === look));
  document.querySelectorAll<HTMLElement>('.look-pane').forEach((p) => (p.hidden = p.dataset.look !== look));
  const emoji = dialForm.emoji.value.trim();
  tilePicker.select(emoji);
  $('#takeShot').hidden = !dial;
  $('#shotHint').textContent = dial
    ? 'Taken automatically when you open the site. If the page cannot be captured, its share image is used.'
    : 'Taken right after you save: the site opens for a moment in its own window.';
  $('#shotOffer').hidden = $('#useShot').hidden = !editing.noShare;

  const box = $('#previewBox');
  box.className = 'preview-box';
  box.style.backgroundImage = '';
  box.replaceChildren();
  const own = (kind: Dial['thumb']) => (dial && dial.thumb === kind ? thumbs[dial.id] : undefined);
  let src: string | undefined;
  if (look === 'emoji') {
    box.classList.add('emoji');
    box.append(h('span', {}, emoji || '🙂'));
  } else if (look === 'icon') {
    box.classList.add('icon');
    if (editing.icon || own('icon') || url) box.append(h('img', { src: editing.icon || own('icon') || faviconUrl(normalizeUrl(url)), alt: '' }));
  } else if (look === 'custom') {
    src = editing.upload || dialForm.imageUrl.value.trim() || (dial?.thumb === 'custom' ? thumbs[dial.id] || dial.image : undefined);
  } else if (dial && isAuto(dial)) {
    src = thumbs[dial.id] || dial.image;
  }
  if (src) box.style.backgroundImage = cssUrl(src);
  else if (look === 'custom') box.append(h('span', { class: 'drop-hint' }, icon(ICONS.image), 'Drop an image here'));
  else if (look === 'auto') {
    box.classList.add('fallback');
    if (url) box.append(h('img', { src: faviconUrl(normalizeUrl(url)), alt: '' }));
  }
}

function openDialEditor(dial: Dial | null) {
  editing = { dial, look: lookOf(dial) };
  $('#dialEditorTitle').textContent = dial ? 'Edit tile' : 'Add tile';
  dialForm.url.value = dial?.url || '';
  dialTitle.value = dial?.title || '';
  dialForm.imageUrl.value = dial?.thumb === 'custom' && !thumbs[dial.id] ? dial.image || '' : '';
  dialForm.emoji.value = dial?.emoji || '';
  tilePicker.reset(dialForm.emoji.value);
  dialForm.group.replaceChildren(...state.groups.map((g) => h('option', { value: g.id }, (g.emoji ? g.emoji + ' ' : '') + g.title)));
  dialForm.group.value = dial?.groupId || currentGroupId();
  $('#dialDelete').hidden = !dial;
  renderLook();
  $<HTMLDialogElement>('#dialEditor').showModal();
  (dial ? dialTitle : dialForm.url).focus();
}

async function loadIcon() {
  const url = dialForm.url.value.trim();
  if (!url) return toast('Enter the URL first');
  const btn = $<HTMLButtonElement>('#fetchIcon');
  btn.disabled = true;
  const data = await fetchIcon(normalizeUrl(url));
  btn.disabled = false;
  if (!data) return toast('The site has no icon we can use');
  editing.icon = data;
  renderLook();
}

$('#lookSeg').addEventListener('click', (e) => {
  const b = (e.target as Element).closest<HTMLElement>('button');
  if (!b) return;
  editing.look = b.dataset.value as Look;
  editing.touched = true;
  renderLook();
  if (editing.look === 'icon' && !editing.icon && editing.dial?.thumb !== 'icon' && dialForm.url.value.trim()) loadIcon();
});
dialForm.emoji.addEventListener('input', renderLook);
dialForm.url.addEventListener('input', () => {
  editing.icon = undefined;
  renderLook();
  lookUpSite();
});
$('#useShot').onclick = () => {
  editing.look = 'auto';
  editing.touched = true;
  renderLook();
};

// New tile: once the URL settles, fill in the title and pick the look:
// the share image if the site has one, otherwise its icon with an offer to take a screenshot.
let lookUpTimer: ReturnType<typeof setTimeout> | undefined;
function lookUpSite() {
  clearTimeout(lookUpTimer);
  const raw = dialForm.url.value.trim();
  if (editing.dial || !raw) return;
  const current = () => !editing.dial && dialForm.url.value.trim() === raw;
  lookUpTimer = setTimeout(async () => {
    const meta = await fetchSiteMeta(normalizeUrl(raw));
    if (!current()) return;
    const title = dialTitle.value.trim();
    if (meta?.title && (!title || title === editing.autoTitle)) dialTitle.value = editing.autoTitle = meta.title;
    if (editing.touched) return;
    const share = meta?.image ? await imageDataUrl(meta.image, 480, 'image/jpeg') : null;
    if (!current() || editing.touched) return;
    Object.assign(editing, { upload: share || undefined, noShare: !share, look: share ? 'custom' : 'icon' });
    dialForm.imageUrl.value = '';
    renderLook();
    if (!share) loadIcon();
  }, 500);
}
dialForm.imageUrl.addEventListener('input', () => {
  editing.upload = undefined;
  renderLook();
});
$('#fetchIcon').onclick = loadIcon;
$('#shareImage').onclick = async () => {
  const url = dialForm.url.value.trim();
  if (!url) return toast('Enter the URL first');
  const btn = $<HTMLButtonElement>('#shareImage');
  btn.disabled = true;
  const data = await fetchOgImage(normalizeUrl(url));
  btn.disabled = false;
  if (!data) return toast('The site has no share image');
  editing.upload = data;
  dialForm.imageUrl.value = '';
  renderLook();
};
$('#takeShot').onclick = async () => {
  if (!editing.dial) return;
  const dial = editing.dial;
  await refreshPreview(dial);
  if (editing.dial === dial) renderLook();
};
$('#uploadImage').onclick = () => $('#imageFile').click();
$<HTMLInputElement>('#imageFile').onchange = async (e) => {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;
  editing.upload = await shrinkImage(await readFile(file), 640);
  dialForm.imageUrl.value = '';
  renderLook();
};
imageDropZone($('#previewBox'), async ({ file, url }) => {
  editing.look = 'custom';
  editing.touched = true;
  if (file) {
    editing.upload = await shrinkImage(file, 640);
    dialForm.imageUrl.value = '';
  } else if (url) {
    editing.upload = undefined;
    dialForm.imageUrl.value = url;
  }
  renderLook();
});
$('#dialDelete').onclick = () => {
  $<HTMLDialogElement>('#dialEditor').close();
  if (editing.dial) deleteDial(editing.dial);
};

async function setTileImage(dial: Dial, data: string | null | undefined) {
  if (data) {
    thumbs[dial.id] = data;
    await store.setThumb(dial.id, data);
  } else {
    delete thumbs[dial.id];
    await store.removeThumb(dial.id);
  }
}

dialForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const url = normalizeUrl(dialForm.url.value);
  const isNew = !editing.dial;
  const dial: Dial = editing.dial || { id: uid(), groupId: '', title: '', url, visits: 0, createdAt: Date.now() };
  const wasAuto = isAuto(dial);
  const emoji = dialForm.emoji.value.trim();
  const imageUrl = dialForm.imageUrl.value.trim();

  if (editing.look === 'emoji' && !emoji) return toast('Pick an emoji');
  if (editing.look === 'custom' && !editing.upload && !imageUrl && dial.thumb !== 'custom') return toast('Choose an image');

  dial.url = url;
  dial.groupId = dialForm.group.value;
  dial.title = dialTitle.value.trim() || dial.title || hostOf(url);

  if (editing.look === 'auto') {
    if (!wasAuto) {
      await setTileImage(dial, null);
      Object.assign(dial, { thumb: undefined, image: undefined });
    }
  } else if (editing.look === 'icon') {
    const data = editing.icon || (dial.thumb === 'icon' ? thumbs[dial.id] : undefined) || (await fetchIcon(url));
    await setTileImage(dial, data);
    Object.assign(dial, { thumb: 'icon', image: undefined });
  } else if (editing.look === 'emoji') {
    await setTileImage(dial, null);
    Object.assign(dial, { thumb: 'emoji', emoji, image: undefined });
  } else if (editing.upload) {
    await setTileImage(dial, editing.upload);
    Object.assign(dial, { thumb: 'custom', image: undefined });
  } else if (imageUrl) {
    await setTileImage(dial, null);
    Object.assign(dial, { thumb: 'custom', image: imageUrl });
  }
  if (editing.look !== 'emoji') dial.emoji = undefined;

  if (isNew) state.dials.push(dial);
  $<HTMLDialogElement>('#dialEditor').close();
  await commit();

  // Title first, preview second: both rewrite the saved state, so they must not overlap.
  // Look the dial up again: a storage change replaces `state` while the page is fetched.
  if (isNew && !dialTitle.value.trim()) {
    const title = (await fetchSiteMeta(url))?.title;
    const cur = state.dials.find((d) => d.id === dial.id);
    if (title && cur) {
      cur.title = title;
      await commit();
    }
  }
  // a new tile set to Screenshot gets one right away; otherwise show the share image until the site is visited
  if (isAuto(dial) && !thumbs[dial.id] && !dial.image) {
    chrome.runtime.sendMessage({ type: isNew ? 'refreshPreview' : 'ogPreview', dialId: dial.id }).catch(() => {});
  }
});

async function deleteDial(d: Dial) {
  if (!(await confirmBox(`Delete "${d.title}"?`, 'Delete'))) return;
  state.dials = state.dials.filter((x) => x.id !== d.id);
  delete thumbs[d.id];
  await store.removeThumb(d.id);
  commit();
}

async function refreshPreview(d: Dial) {
  toast('Opening the site to take a preview...');
  const ok = await chrome.runtime.sendMessage({ type: 'refreshPreview', dialId: d.id }).catch(() => false);
  if (!ok) toast('Could not take a preview');
}

async function refreshIcon(d: Dial) {
  const data = await fetchIcon(d.url);
  if (!data) return toast('The site has no icon we can use');
  await setTileImage(d, data);
  render();
}

// ---------- groups ----------

const groupForm = $<HTMLFormElement>('#groupForm');
const groupTitle = groupForm.elements.namedItem('title') as HTMLInputElement;
let editingGroup: Group | null = null;

function setGroupEmoji(emoji: string) {
  groupForm.emoji.value = emoji;
  $('#groupIconPreview').textContent = emoji;
  $<HTMLButtonElement>('#groupIconClear').disabled = !emoji;
  groupPicker.select(emoji);
}
const groupPicker = emojiPicker($('#groupEmojiPicker'), setGroupEmoji);
$('#groupIconClear').onclick = () => setGroupEmoji('');

function openGroupEditor(g: Group | null) {
  editingGroup = g;
  $('#groupEditorTitle').textContent = g ? 'Edit group' : 'Add group';
  groupTitle.value = g?.title || '';
  groupPicker.reset(g?.emoji || '');
  setGroupEmoji(g?.emoji || '');
  $('#groupDelete').hidden = !g || state.groups.length < 2;
  $<HTMLDialogElement>('#groupEditor').showModal();
  groupTitle.select();
}

$('#addGroup').onclick = () => openGroupEditor(null);
$('#addTile').onclick = () => openDialEditor(null);

groupForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const title = groupTitle.value.trim();
  const emoji = groupForm.emoji.value || undefined;
  if (editingGroup) Object.assign(editingGroup, { title, emoji });
  else {
    const g = { id: uid(), title, emoji };
    state.groups.push(g);
    state.settings.lastGroup = g.id;
  }
  $<HTMLDialogElement>('#groupEditor').close();
  commit();
});

$('#groupDelete').onclick = () => {
  $<HTMLDialogElement>('#groupEditor').close();
  if (editingGroup) deleteGroup(editingGroup);
};

async function deleteGroup(g: Group) {
  if (state.groups.length < 2) return toast('The last group cannot be deleted');
  const dials = state.dials.filter((d) => d.groupId === g.id);
  const text = dials.length ? `Delete group "${g.title}" and its ${dials.length} tiles?` : `Delete group "${g.title}"?`;
  if (!(await confirmBox(text, 'Delete'))) return;
  for (const d of dials) await store.removeThumb(d.id);
  state.dials = state.dials.filter((d) => d.groupId !== g.id);
  state.groups = state.groups.filter((x) => x.id !== g.id);
  commit();
}

document.querySelectorAll<HTMLDialogElement>('dialog.modal').forEach(closeOnBackdrop);
document.querySelectorAll<HTMLElement>('[data-close]').forEach((b) => (b.onclick = () => b.closest('dialog')!.close()));

// ---------- themes ----------

type Kind = 'light' | 'dark';
const THEME_KEY = { light: 'lightTheme', dark: 'darkTheme' } as const;
const CUSTOM_KEY = { light: 'customLight', dark: 'customDark' } as const;
const PRESETS: Record<Kind, Record<string, Palette>> = { light: LIGHT_THEMES, dark: DARK_THEMES };
const PALETTE_FIELDS: [keyof Palette, string][] = [
  ['bg', 'Background'], ['surface', 'Tiles and panels'], ['text', 'Text'], ['accent', 'Accent'],
  ['navBg', 'Groups bar'], ['navText', 'Groups bar text'], ['navActive', 'Active group'],
];

function paletteOf(kind: Kind): Palette {
  const id = state.settings[THEME_KEY[kind]];
  return id === 'custom' ? state.settings[CUSTOM_KEY[kind]] : PRESETS[kind][id] || PRESETS[kind].zemolu;
}

function renderThemes() {
  for (const kind of ['light', 'dark'] as const) {
    // a fixed mode only ever uses its own themes; Auto uses both
    $(`#${kind}Section`).hidden = state.settings.theme !== 'auto' && state.settings.theme !== kind;
    const current = state.settings[THEME_KEY[kind]];
    const all: [string, Palette][] = [...Object.entries(PRESETS[kind]), ['custom', state.settings[CUSTOM_KEY[kind]]]];
    fill($(`#${kind}Themes`), ...all.map(([id, p]) =>
      h('button', {
        type: 'button',
        class: 'theme-pick' + (id === current ? ' active' : ''),
        dataset: { id },
        style: { '--p-bg': p.bg, '--p-surface': p.surface, '--p-text': p.text, '--p-accent': p.accent, '--p-nav': p.navActive },
      }, h('span', { class: 'theme-swatch' }, h('i'), h('i')), id[0].toUpperCase() + id.slice(1))));

    const editor = $(`#${kind}Custom`);
    editor.hidden = current !== 'custom';
    if (!editor.childElementCount) {
      editor.append(...PALETTE_FIELDS.map(([field, label]) =>
        h('label', { class: 'row' }, h('span', { class: 'row-label' }, label),
          h('input', { type: 'color', class: 'swatch', dataset: { field } }))));
    }
    const custom = state.settings[CUSTOM_KEY[kind]];
    for (const input of editor.querySelectorAll<HTMLInputElement>('input')) {
      if (document.activeElement !== input) input.value = custom[input.dataset.field as keyof Palette];
    }
  }
}

for (const kind of ['light', 'dark'] as const) {
  $(`#${kind}Themes`).addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLElement>('.theme-pick');
    if (!b) return;
    previewKind = kind;
    setSetting(THEME_KEY[kind], b.dataset.id);
  });
  $(`#${kind}Custom`).addEventListener('input', (e) => {
    const input = e.target as HTMLInputElement;
    previewKind = kind;
    setSetting(CUSTOM_KEY[kind], { ...state.settings[CUSTOM_KEY[kind]], [input.dataset.field!]: input.value });
  });
}

// ---------- settings ----------

const SUFFIX: Partial<Record<keyof Settings, string>> = { maxWidth: '%', gap: 'px', radius: 'px' };

function syncSettingsForm() {
  const s = state.settings as Record<string, unknown>;
  for (const el of document.querySelectorAll<HTMLInputElement>('input[data-setting]')) {
    const v = s[el.dataset.setting!];
    if (el.type === 'checkbox') el.checked = !!v;
    else if (document.activeElement !== el) el.value = String(v ?? '');
    if (el.type === 'range') el.style.setProperty('--fill', ((+el.value - +el.min) / (+el.max - +el.min)) * 100 + '%');
  }
  for (const seg of document.querySelectorAll<HTMLElement>('.seg[data-setting]')) {
    const v = String(s[seg.dataset.setting!]);
    seg.querySelectorAll<HTMLElement>('button').forEach((b) => b.classList.toggle('active', b.dataset.value === v));
  }
  for (const out of document.querySelectorAll<HTMLOutputElement>('output[data-for]')) {
    const k = out.dataset.for as keyof Settings;
    const v = s[k];
    out.textContent = k === 'bgDim' ? Math.round(Number(v) * 100) + '%' : v + (SUFFIX[k] || '');
  }
  renderThemes();
  const image = bgData || state.settings.bgImageUrl;
  $('#bgPreview').style.backgroundImage = image ? cssUrl(image) : '';
  $('#bgPreview').classList.toggle('has-image', !!image);
}

function setSetting(key: string, value: unknown) {
  (state.settings as Record<string, unknown>)[key] = value;
  syncSettingsForm();
  commit();
}

for (const el of document.querySelectorAll<HTMLInputElement>('input[data-setting]')) {
  el.addEventListener('input', () =>
    setSetting(el.dataset.setting!, el.type === 'checkbox' ? el.checked : el.type === 'range' ? Number(el.value) : el.value));
}

for (const seg of document.querySelectorAll<HTMLElement>('.seg[data-setting]')) {
  seg.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLElement>('button');
    if (b) setSetting(seg.dataset.setting!, b.dataset.value);
  });
}

document.querySelectorAll<HTMLElement>('.tab').forEach((tab) =>
  tab.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t === tab));
    document.querySelectorAll<HTMLElement>('.pane').forEach((p) => p.classList.toggle('active', p.dataset.pane === tab.dataset.tab));
  }));

matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applySettings);

function openSettings() {
  syncSettingsForm();
  renderDrive();
  renderSync();
  $('#settings').classList.add('open');
  $('#scrim').classList.add('open');
  $('#settings').setAttribute('aria-hidden', 'false');
  if (meta.driveConnected && !meta.needsAuth) loadCloudList();
}

function closeSettings() {
  $('#settings').classList.remove('open');
  $('#scrim').classList.remove('open');
  $('#settings').setAttribute('aria-hidden', 'true');
  if (previewKind) {
    previewKind = null;
    applySettings();
  }
}

$('#openSettings').onclick = () => ($('#settings').classList.contains('open') ? closeSettings() : openSettings());
$('#closeSettings').onclick = closeSettings;
$('#scrim').onclick = closeSettings;

async function setBgImage({ file, url }: { file?: string; url?: string }) {
  bgData = file ? await shrinkImage(file, 2560) : null;
  await store.setBg(bgData);
  if (url !== undefined) state.settings.bgImageUrl = url;
  syncSettingsForm();
  commit();
}

$('#bgUpload').onclick = () => $('#bgFile').click();
$<HTMLInputElement>('#bgFile').onchange = async (e) => {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (file) setBgImage({ file: await readFile(file) });
};
$('#bgRemove').onclick = () => setBgImage({ url: '' });
imageDropZone($('#bgPreview'), setBgImage);

$('#resetSettings').onclick = async () => {
  if (!(await confirmBox('Reset all settings to their defaults? Tiles and groups stay as they are.', 'Reset'))) return;
  state.settings = { ...DEFAULT_SETTINGS, lastGroup: currentGroupId() };
  bgData = null;
  await store.setBg(null);
  syncSettingsForm();
  commit();
  toast('Settings reset');
};

// ---------- backup ----------

let cloudList: drive.CloudFile[] | null = null;

function renderDrive() {
  const box = $('#driveBox');
  const head = (status: string, dot: string) => h('div', { class: 'drive-head' },
    h('div', { class: 'drive-icon' }, icon(ICONS.cloud)),
    h('div', {}, h('b', {}, 'Google Drive'), h('small', {}, h('span', { class: 'dot ' + dot }), status)));

  if (!drive.isConfigured()) {
    return fill(box, head('Not configured', ''),
      h('p', { class: 'hint' }, 'Set GOOGLE_CLIENT_ID in src/config.ts to enable cloud backup.'));
  }
  if (!meta.driveConnected) {
    return fill(box, head('Not connected', ''),
      h('p', { class: 'hint' }, 'Automatic weekly backup to a "Zemolu Backups" folder. The 2 newest backups are kept.'),
      h('div', { class: 'btn-row' }, h('button', { class: 'btn primary', onclick: connectDrive }, 'Connect Google Drive')));
  }

  const bad = meta.needsAuth || meta.error;
  fill(box,
    head(meta.last ? 'Last backup ' + fmtDate(meta.last) : 'No backups yet', bad ? 'bad' : 'ok'),
    meta.error && h('p', { class: 'drive-error' }, meta.error),
    meta.warning && h('p', { class: 'drive-warn' }, meta.warning),
    cloudList && h('ul', { class: 'backup-list' }, cloudList.length
      ? cloudList.map((f) => h('li', {},
        h('span', {}, fmtDate(f.createdTime), h('small', {}, `${f.dials} tiles, ${fmtSize(f.size)}`)),
        h('button', { class: 'btn', onclick: () => restoreCloud(f) }, 'Restore')))
      : h('li', {}, h('small', {}, 'No backups in the cloud yet'))),
    h('div', { class: 'btn-row' },
      meta.needsAuth
        ? h('button', { class: 'btn primary', onclick: connectDrive }, 'Reconnect')
        : h('button', { class: 'btn primary', onclick: (e: MouseEvent) => backupNow(e.target as HTMLButtonElement) }, 'Back up now'),
      h('button', { class: 'btn', onclick: disconnectDrive }, 'Disconnect')),
  );
}

async function renderSync() {
  type SyncMeta = { last?: number; bytes?: number; error?: string | null };
  const { syncMeta: m = {} } = await chrome.storage.local.get<{ syncMeta?: SyncMeta }>('syncMeta');
  const status = m.error ? 'Not syncing' : m.last ? 'Synced ' + fmtDate(m.last) : 'Waiting for first sync';
  fill($('#syncBox'),
    h('div', { class: 'drive-head' },
      h('div', { class: 'drive-icon' }, icon(ICONS.sync)),
      h('div', {}, h('b', {}, 'Browser sync'),
        h('small', {}, h('span', { class: 'dot ' + (m.error ? 'bad' : m.last ? 'ok' : '') }), status))),
    m.error && h('p', { class: 'drive-error' }, m.error),
    h('p', { class: 'hint' },
      'Tiles, groups and settings follow your browser account and come back after a reinstall. Previews are not synced.',
      m.bytes ? ` Using ${Math.round(m.bytes / 1024)} KB of 100 KB.` : ''),
  );
}

async function loadCloudList() {
  try {
    cloudList = await drive.list();
  } catch (e) {
    cloudList = null;
    await store.patchMeta({ error: (e as Error).message, needsAuth: e instanceof drive.AuthError });
  }
  renderDrive();
}

async function connectDrive() {
  try {
    await drive.connect();
  } catch (e) {
    return toast('Google sign-in failed: ' + (e as Error).message);
  }
  meta = await store.patchMeta({ driveConnected: true, needsAuth: false, error: null });
  render();
  renderDrive();
  await runBackup().catch(() => {});
  loadCloudList();
}

async function disconnectDrive() {
  await drive.disconnect();
  meta = await store.patchMeta({ driveConnected: false, needsAuth: false, error: null, warning: null });
  cloudList = null;
  render();
  renderDrive();
}

async function backupNow(button: HTMLButtonElement) {
  button.disabled = true;
  try {
    await runBackup({ force: true });
    toast('Backup saved to Google Drive');
  } catch (e) {
    toast('Backup failed: ' + (e as Error).message);
  }
  meta = await store.loadMeta();
  loadCloudList();
}

async function applyImport(json: unknown) {
  const data = parseImport(json);
  const groups = data.state.groups.length;
  const dials = data.state.dials.length;
  if (!(await confirmBox(`Replace the current board with ${dials} tiles in ${groups} groups?`, 'Replace'))) return;
  await store.replaceAll(data);
  state = data.state;
  thumbs = await store.loadThumbs(state.dials.map((d) => d.id));
  bgData = await store.loadBg();
  render();
  syncSettingsForm();
  toast('Imported');
  await refreshMissing();
}

/** Backups carry no images: offer to take screenshots and fetch icons again, one tile at a time. */
async function refreshMissing() {
  const todo = state.dials.filter((d) => !thumbs[d.id] && (d.thumb === 'icon' || (isAuto(d) && !d.image)));
  if (!todo.length) return;
  if (!(await confirmBox(`Refresh previews for ${todo.length} tiles? Each site opens for a moment in its own window.`, 'Refresh'))) return;
  let failed = 0;
  for (const d of todo) {
    const icon = d.thumb === 'icon' ? await fetchIcon(d.url) : null;
    if (icon) await setTileImage(d, icon);
    const ok = d.thumb === 'icon' ? !!icon : await chrome.runtime.sendMessage({ type: 'refreshPreview', dialId: d.id }).catch(() => false);
    if (!ok) failed++;
  }
  render();
  toast(failed ? `Previews refreshed, ${failed} failed` : 'Previews refreshed');
}

async function restoreCloud(f: drive.CloudFile) {
  try {
    await applyImport(await drive.download(f.id));
  } catch (e) {
    toast('Restore failed: ' + (e as Error).message);
  }
}

$('#exportBtn').onclick = async () => {
  const blob = new Blob([JSON.stringify(buildBackup(await store.loadState()))], { type: 'application/json' });
  const a = h('a', { href: URL.createObjectURL(blob), download: `zemolu-${new Date().toISOString().slice(0, 10)}.json` });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
};

$('#importBtn').onclick = () => $('#importFile').click();
$<HTMLInputElement>('#importFile').onchange = async (e) => {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;
  try {
    await applyImport(JSON.parse(await file.text()));
  } catch (err) {
    toast('Import failed: ' + (err as Error).message);
  }
};

// ---------- sync between open tabs ----------

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return;
  let dirty = false;
  for (const [key, { newValue }] of Object.entries(changes)) {
    if (key === 'state') {
      state = normalizeState(newValue as RawState);
      dirty = true;
    } else if (key.startsWith('t:')) {
      const id = key.slice(2);
      if (newValue) thumbs[id] = newValue as string;
      else delete thumbs[id];
      dirty = true;
    } else if (key === 'bg') {
      bgData = (newValue as string) || null;
      dirty = true;
    } else if (key === 'syncMeta') {
      if ($('#settings').classList.contains('open')) renderSync();
    } else if (key === 'backupMeta') {
      meta = (newValue as store.BackupMeta) || {};
      dirty = true;
      if ($('#settings').classList.contains('open')) renderDrive();
    }
  }
  if (dirty && !dragging) render();
});

// ---------- start ----------

$('#appVersion').textContent = chrome.runtime.getManifest().version;
await restoreIfEmpty().catch(() => {});
state = await store.loadState();
thumbs = await store.loadThumbs(state.dials.map((d) => d.id));
bgData = await store.loadBg();
meta = await store.loadMeta();
render();
