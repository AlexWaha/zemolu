// Pure data helpers: defaults, import/export formats, backup rotation. No chrome.* here.

export const APP_ID = 'zemolu';
export const FORMAT_VERSION = 1;

export type Group = {
  id: string;
  title: string;
  emoji?: string;
  /** Own theme, shown whatever the light or dark mode: 'light:<preset>', 'dark:<preset>' or 'custom' (uses `palette`). */
  theme?: string;
  palette?: Palette;
  /** Own background image URL; an uploaded one is stored as gb:<groupId>. */
  bgImageUrl?: string;
};

export type Dial = {
  id: string;
  groupId: string;
  title: string;
  url: string;
  /** Preview image URL set by the user or imported. */
  image?: string;
  /** How the tile looks, see store.ts. Missing means auto (screenshot or og:image when available). */
  thumb?: 'capture' | 'og' | 'custom' | 'icon' | 'emoji';
  thumbAt?: number;
  emoji?: string;
  visits: number;
  createdAt: number;
};

/** A color theme: everything else (muted text, lines, panels) is mixed from these in CSS. */
export type Palette = {
  bg: string;
  surface: string;
  text: string;
  accent: string;
  navBg: string;
  navText: string;
  navActive: string;
};

export const LIGHT_THEMES = {
  zemolu: { bg: '#e9eef3', surface: '#fdfdfe', text: '#10243a', accent: '#287487', navBg: '#fdfdfe', navText: '#5b6f80', navActive: '#287487' },
  sand: { bg: '#efe8dc', surface: '#fffcf6', text: '#2e241a', accent: '#b4621c', navBg: '#fffcf6', navText: '#76634f', navActive: '#b4621c' },
  paper: { bg: '#f2f2f0', surface: '#ffffff', text: '#1d1d22', accent: '#4f5bd5', navBg: '#ffffff', navText: '#64646e', navActive: '#1d1d22' },
} satisfies Record<string, Palette>;

export const DARK_THEMES = {
  zemolu: { bg: '#10243a', surface: '#17314c', text: '#e9eef3', accent: '#69b8ba', navBg: '#10243a', navText: '#9fb3c4', navActive: '#69b8ba' },
  graphite: { bg: '#18191c', surface: '#25272b', text: '#e7e8eb', accent: '#ffc961', navBg: '#202226', navText: '#a3a7ae', navActive: '#ffc961' },
  forest: { bg: '#0f211b', surface: '#183329', text: '#e2efe8', accent: '#7fd1a4', navBg: '#13291f', navText: '#9cbcad', navActive: '#7fd1a4' },
} satisfies Record<string, Palette>;

export type Settings = {
  columns: number;
  /** % of the window width */
  maxWidth: number;
  /** Shrink tiles so the group fits the window without scrolling. */
  fitScreen: boolean;
  gap: number;
  centered: boolean;
  ratio: string;
  radius: number;
  shadow: boolean;
  showTitles: boolean;
  /** Site address under icon and emoji tiles. */
  showHost: boolean;
  titleAlign: 'left' | 'center' | 'right';
  openInNewTab: boolean;
  /** Where the add tile button is: round button in the corner, last tile of the grid, or nowhere. */
  addTile: 'corner' | 'grid' | 'off';
  navPosition: 'top' | 'bottom';
  navAlign: 'left' | 'center' | 'right';
  navSize: 's' | 'm' | 'l';
  sortBy: 'manual' | 'name' | 'visits';
  theme: 'auto' | 'light' | 'dark';
  lightTheme: keyof typeof LIGHT_THEMES | 'custom';
  darkTheme: keyof typeof DARK_THEMES | 'custom';
  customLight: Palette;
  customDark: Palette;
  bgImageUrl: string;
  bgDim: number;
  lastGroup: string | null;
};

export type State = { groups: Group[]; dials: Dial[]; settings: Settings };

/** State as found in storage, sync or a backup file: settings may be partial or outdated. */
export type RawState = { groups?: Group[]; dials?: Dial[]; settings?: Partial<Settings> };

/** Preview images by dial id (data URLs). */
export type Thumbs = Record<string, string>;

export type BackupData = { state: State; thumbs: Thumbs; bg: string | null };

export const DEFAULT_SETTINGS: Settings = {
  columns: 5,
  maxWidth: 80,
  fitScreen: false,
  gap: 20,
  centered: true,
  ratio: '16/10',
  radius: 12,
  shadow: true,
  showTitles: true,
  showHost: true,
  titleAlign: 'center',
  openInNewTab: false,
  addTile: 'corner',
  navPosition: 'top',
  navAlign: 'left',
  navSize: 'm',
  sortBy: 'manual',
  theme: 'auto',
  lightTheme: 'zemolu',
  darkTheme: 'zemolu',
  customLight: LIGHT_THEMES.zemolu,
  customDark: DARK_THEMES.zemolu,
  bgImageUrl: '',
  bgDim: 0.2,
  lastGroup: null,
};

export const uid = (): string => crypto.randomUUID();

export function emptyState(): State {
  const home = { id: uid(), title: 'Home' };
  return { groups: [home], dials: [], settings: { ...DEFAULT_SETTINGS, lastGroup: home.id } };
}

export function normalizeState(state: RawState | null | undefined): State {
  if (!state || !Array.isArray(state.groups) || !state.groups.length) return emptyState();
  const settings: Settings = { ...DEFAULT_SETTINGS, ...state.settings };
  // Up to 0.5.x a theme was one background color. A color the user picked becomes a custom theme;
  // the defaults of 0.1.0 (#eef1f5, #16181c) and later were never picked, so they stay on the preset.
  const old = settings as Settings & { bgColorLight?: string; bgColorDark?: string };
  if (old.bgColorLight && !['#eef1f5', '#e9eef3'].includes(old.bgColorLight)) {
    Object.assign(settings, { lightTheme: 'custom', customLight: { ...LIGHT_THEMES.zemolu, bg: old.bgColorLight } });
  }
  if (old.bgColorDark && !['#16181c', '#10243a'].includes(old.bgColorDark)) {
    Object.assign(settings, { darkTheme: 'custom', customDark: { ...DARK_THEMES.zemolu, bg: old.bgColorDark } });
  }
  delete old.bgColorLight;
  delete old.bgColorDark;
  // Up to 0.8.1 the add button was on or off.
  const legacy = settings as Settings & { showAddTile?: boolean };
  if (legacy.showAddTile === false && !state.settings?.addTile) settings.addTile = 'off';
  delete legacy.showAddTile;
  // own copies, filled up: the defaults point at the preset objects
  settings.customLight = { ...LIGHT_THEMES.zemolu, ...settings.customLight };
  settings.customDark = { ...DARK_THEMES.zemolu, ...settings.customDark };
  // Up to 0.3.0 max width was in px.
  if (settings.maxWidth > 100) settings.maxWidth = DEFAULT_SETTINGS.maxWidth;
  // Up to 0.5.1 navPosition was 'left' | 'center' | 'bottom' (top left, top center, bottom centered).
  const pos = settings.navPosition as string;
  if (pos === 'left' || pos === 'center') Object.assign(settings, { navPosition: 'top', navAlign: pos });
  else if (pos === 'bottom' && !state.settings?.navAlign) settings.navAlign = 'center';
  return {
    groups: state.groups,
    dials: Array.isArray(state.dials) ? state.dials : [],
    settings,
  };
}

export function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

/** Is this a bot-check page (Cloudflare, DDoS-Guard) rather than the site itself? */
export function isInterstitial(title = '', url = ''): boolean {
  return /^(just a moment[.…]*$|attention required|checking (your browser|if the site connection)|ddos-guard$)/i.test(title.trim())
    || /\/cdn-cgi\/(challenge-platform|l\/chk_)|\/\.well-known\/ddos-guard/i.test(url);
}

/** Board only, no images: previews come back on their own, the file stays a few KB. */
export function buildBackup(state: State) {
  return { app: APP_ID, version: FORMAT_VERSION, createdAt: new Date().toISOString(), state };
}

/** Accepts our own backup (older ones also carry thumbs and bg) or a Speed Dial 2 export. */
export function parseImport(json: any): BackupData {
  if (json && json.app === APP_ID && json.state) {
    return { state: normalizeState(json.state), thumbs: json.thumbs || {}, bg: json.bg || null };
  }
  if (json && Array.isArray(json.dials) && Array.isArray(json.groups)) {
    return { state: fromSpeedDial2(json), thumbs: {}, bg: null };
  }
  throw new Error('Unknown file format');
}

const RADIUS: Record<string, number> = { none: 0, small: 8, medium: 12, large: 18 };
// Thumbnail hosts from Speed Dial 2 exports that are dead (imgur removals, Clearbit logo API) or theirs.
const SKIP_THUMB_HOSTS = /(^|\.)(imgur\.com|clearbit\.com|speeddial2\.com)$/;

function keepThumb(url: string | undefined): string | undefined {
  if (!/^https?:\/\//.test(url || '')) return undefined;
  return url && !SKIP_THUMB_HOSTS.test(new URL(url).hostname) ? url : undefined;
}
type SD2Item = { id: number; position?: number };
const byPosition = (a: SD2Item, b: SD2Item) => (a.position ?? 999) - (b.position ?? 999) || a.id - b.id;

/** Speed Dial 2 export: { groups, dials, preferences }, loosely typed. */
export function fromSpeedDial2(src: any): State {
  const prefs = src.preferences || {};
  const groups = [...src.groups].sort(byPosition);
  if (!groups.some((g) => g.id === 0)) groups.unshift({ id: 0, title: prefs.defaultGroupName || 'Home' });
  else groups.sort((a, b) => (a.id === 0 ? -1 : b.id === 0 ? 1 : 0));

  const ids = new Map<number, string>(groups.map((g) => [g.id, uid()]));
  const outGroups: Group[] = groups.map((g) => ({ id: ids.get(g.id)!, title: (g.title || '').trim() || 'Group' }));

  const dials: Dial[] = [...src.dials]
    .filter((d) => d.url)
    .sort(byPosition)
    .map((d) => ({
      id: uid(),
      groupId: ids.get(d.idgroup) ?? outGroups[0].id,
      title: (d.title || '').trim() || hostOf(d.url),
      url: d.url,
      image: keepThumb(d.thumbnail),
      visits: d.visits || 0,
      createdAt: d.ts_created ? d.ts_created * 1000 : Date.now(),
    }));

  const settings: Settings = { ...DEFAULT_SETTINGS, lastGroup: outGroups[0].id };
  if (prefs.columns) settings.columns = prefs.columns;
  if (prefs.spacing != null) settings.gap = prefs.spacing;
  if (prefs.bookmarks) {
    const b = prefs.bookmarks;
    if (b.showTitle != null) settings.showTitles = !!b.showTitle;
    if (b.alignTitle) settings.titleAlign = ['left', 'right'].includes(b.alignTitle) ? b.alignTitle : 'center';
    if (b.borderRadius in RADIUS) settings.radius = RADIUS[b.borderRadius];
    if (b.shadow) settings.shadow = b.shadow !== 'none';
  }
  if (prefs.openInNewTab != null) settings.openInNewTab = !!prefs.openInNewTab;

  return { groups: outGroups, dials, settings };
}

// ---------- browser sync (chrome.storage.sync: 100 KB total, 8 KB per item) ----------

export const SYNC_QUOTA = 100 * 1024;
const SYNC_ITEM_MAX = 8192 - 64; // room for the key name

/** Board without images and per-device fields, small enough for browser sync. */
export function compactForSync(state: State) {
  return {
    groups: state.groups.map(({ id, title, emoji, theme, palette, bgImageUrl }) => ({
      id, title, emoji, theme, palette, bgImageUrl: bgImageUrl && bgImageUrl.length < 400 ? bgImageUrl : undefined,
    })),
    dials: state.dials.map((d) => ({
      id: d.id,
      groupId: d.groupId,
      title: d.title,
      url: d.url,
      image: d.image && d.image.length < 400 ? d.image : undefined,
      thumb: d.thumb === 'emoji' ? d.thumb : d.thumb === 'custom' && d.image && d.image.length < 400 ? d.thumb : undefined,
      emoji: d.thumb === 'emoji' ? d.emoji : undefined,
      visits: d.visits || 0,
      createdAt: d.createdAt,
    })),
    settings: { ...state.settings, lastGroup: undefined },
  };
}

const utf8 = new TextEncoder();
const jsonBytes = (v: unknown) => utf8.encode(JSON.stringify(v)).length;

/** Split a string so every piece, JSON-encoded, fits into one sync item. */
export function toChunks(str: string): string[] {
  const out = [];
  for (let i = 0; i < str.length;) {
    let n = Math.min(7000, str.length - i);
    while (jsonBytes(str.slice(i, i + n)) > SYNC_ITEM_MAX) n -= 250;
    out.push(str.slice(i, i + n));
    i += n;
  }
  return out;
}

/** Bytes the chunks take in sync storage (key + JSON value, as Chrome counts them). */
export const chunksSize = (chunks: string[]) => chunks.reduce((n, c, i) => n + ('sd:' + i).length + jsonBytes(c), 0);

/**
 * files: cloud backups newest first, including the one just uploaded, each { id, dials }.
 * Keeps `keep` newest. If the new backup has less than half the dials of the previous one,
 * deletes nothing: the data was probably wiped and older backups must survive.
 */
export function planRotation<F extends { dials: number }>(files: F[], keep = 2) {
  if (files.length > 1 && files[0].dials < files[1].dials / 2) return { remove: [], suspicious: true };
  return { remove: files.slice(keep), suspicious: false };
}

/**
 * Does a visited tab URL belong to a dial URL? Same host and same path.
 * loose: a dial pointing at a site root also matches any page of that site.
 */
export function urlMatches(dialUrl: string, tabUrl: string, loose = false): boolean {
  let a: URL, b: URL;
  try {
    a = new URL(dialUrl);
    b = new URL(tabUrl);
  } catch {
    return false;
  }
  const host = (u: URL) => u.hostname.replace(/^www\./, '');
  const path = (u: URL) => u.pathname.replace(/\/+$/, '');
  if (host(a) !== host(b)) return false;
  return path(a) === path(b) || (loose && path(a) === '');
}
