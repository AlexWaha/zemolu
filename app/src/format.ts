// Pure data helpers: defaults, import/export formats, backup rotation. No chrome.* here.
import type { BackupMeta } from './store.ts';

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
  sand: { bg: '#efe8dc', surface: '#fffcf6', text: '#2e241a', accent: '#ae5d19', navBg: '#fffcf6', navText: '#76634f', navActive: '#ae5d19' },
  paper: { bg: '#f2f2f0', surface: '#ffffff', text: '#1d1d22', accent: '#4f5bd5', navBg: '#ffffff', navText: '#64646e', navActive: '#1d1d22' },
  lilac: { bg: '#ece8f6', surface: '#fefdff', text: '#231b3a', accent: '#7447c9', navBg: '#fefdff', navText: '#6a6183', navActive: '#7447c9' },
} satisfies Record<string, Palette>;

export const DARK_THEMES = {
  zemolu: { bg: '#10243a', surface: '#17314c', text: '#e9eef3', accent: '#69b8ba', navBg: '#10243a', navText: '#9fb3c4', navActive: '#69b8ba' },
  graphite: { bg: '#18191c', surface: '#25272b', text: '#e7e8eb', accent: '#ffc961', navBg: '#202226', navText: '#a3a7ae', navActive: '#ffc961' },
  forest: { bg: '#0f211b', surface: '#183329', text: '#e2efe8', accent: '#7fd1a4', navBg: '#13291f', navText: '#9cbcad', navActive: '#7fd1a4' },
  aurora: { bg: '#17122b', surface: '#231c3f', text: '#ece8fa', accent: '#e58bd0', navBg: '#1c1634', navText: '#aaa0c8', navActive: '#e58bd0' },
  neon: { bg: '#0b0c0d', surface: '#17191b', text: '#f0f2ee', accent: '#c5f04a', navBg: '#121415', navText: '#9da39a', navActive: '#c5f04a' },
} satisfies Record<string, Palette>;

/** The preset of this name; undefined for a name this version does not know (it stays in the data). */
export const presetOf = (kind: unknown, id: unknown): Palette | undefined => {
  const themes: Record<string, Palette> | undefined = kind === 'light' ? LIGHT_THEMES : kind === 'dark' ? DARK_THEMES : undefined;
  return themes && typeof id === 'string' && Object.hasOwn(themes, id) ? themes[id] : undefined;
};

/** A palette with every color a #rrggbb, the only form the color inputs write. A missing or junk one would throw before the
 *  page renders, and any other string (an edited file) goes into CSS, where url() is fetched. */
const paletteFrom = (base: Palette, raw: unknown): Palette => {
  const palette = { ...(raw as Palette) };
  for (const key of Object.keys(base) as (keyof Palette)[]) if (!/^#[0-9a-f]{6}$/i.test(palette[key])) palette[key] = base[key];
  return palette;
};

/** Is the color dark enough that light text reads better on it? */
export function isDarkColor(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [n >> 16, (n >> 8) & 255, n & 255].map((c) => {
    c /= 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  // equal contrast against the light and the dark text color
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 0.21;
}

/** The text color drawn on a fill of this color. */
export const onColor = (hex: string) => (isDarkColor(hex) ? '#fdfdfe' : '#10243a');

/** Looks of the board (shape, material, type), one stylesheet each in styles/boards/. The color scheme is a separate choice. */
export const STYLES = ['classic', 'glass', 'calm', 'brutal', 'tactile', 'terminal'] as const;
export type Style = (typeof STYLES)[number];

/** The corner radius a style starts with: picking a style moves the slider there. */
export const STYLE_RADIUS: Record<Style, number> = { classic: 12, glass: 28, calm: 3, brutal: 0, tactile: 24, terminal: 0 };

/** The color preset drawn for a style; only offered, never applied by itself. */
export const STYLE_SCHEME: Record<Style, { kind: 'light' | 'dark'; id: string }> = {
  classic: { kind: 'light', id: 'zemolu' },
  glass: { kind: 'dark', id: 'aurora' },
  calm: { kind: 'light', id: 'sand' },
  brutal: { kind: 'light', id: 'paper' },
  tactile: { kind: 'light', id: 'lilac' },
  terminal: { kind: 'dark', id: 'neon' },
};

/** What picking a style changes. */
export const styleChange = (style: Style): Pick<Settings, 'style' | 'radius'> => ({ style, radius: STYLE_RADIUS[style] });

/** What "Use ... colors" changes: the preset of the style and the mode it belongs to. */
export const schemeChange = (style: Style): Partial<Settings> => {
  const { kind, id } = STYLE_SCHEME[style];
  return { theme: kind, [kind === 'light' ? 'lightTheme' : 'darkTheme']: id };
};

/** Interface languages, in the order of the Language select. 'en' is the source language and the fallback. */
export const LANGUAGES = ['en', 'es', 'de', 'fr', 'ru', 'uk', 'it', 'pt-BR', 'ja', 'zh-CN', 'hi', 'tr', 'pl', 'ko', 'id'] as const;
export type Language = (typeof LANGUAGES)[number];

export type BackupFrequency = 'daily' | 'weekly' | 'monthly' | 'off';

export const BACKUP_KEEP_OPTIONS = [2, 5, 10] as const;
export type BackupKeep = (typeof BACKUP_KEEP_OPTIONS)[number];

/** Time between automatic backups in ms. Monthly is a fixed 30 days; off never comes due. */
export const BACKUP_INTERVAL: Record<BackupFrequency, number> = {
  daily: 24 * 3600 * 1000,
  weekly: 7 * 24 * 3600 * 1000,
  monthly: 30 * 24 * 3600 * 1000,
  off: Infinity,
};

/** Is version `v` lower than `than` (x.y.z)? */
export const older = (v: string, than: string) => {
  const a = v.split('.').map(Number);
  const b = than.split('.').map(Number);
  const i = a.findIndex((n, k) => n !== b[k]);
  return i >= 0 && a[i] < b[i];
};

/** 0.10.0 changed what `needsAuth` means (a real refusal only): only updates from an older version reset a flag set under the old meaning. */
export const shouldClearNeedsAuth = (previousVersion: string | undefined): boolean => !!previousVersion && older(previousVersion, '0.10.0');

/** 0.10.2 shows a sign-in refusal as a sentence. For an update from a version older than 0.10.2 where the stored error is a refusal (a raw code, Chrome's text or the old 401 text): returns the sentence when needsAuth survives the migration, null otherwise (no banner, so the error goes too). The English sentence 0.10.2 itself stored becomes the `sentence` key whatever the previous version. Any other error text, or an update from 0.10.2 or later: undefined, leave the meta alone. */
export const refusalRewrite = (previousVersion: string | undefined, meta: Pick<BackupMeta, 'error' | 'needsAuth'>, sentence: string, codes: readonly string[]): string | null | undefined => {
  const raw = meta.error ?? '';
  if (raw === 'Google needs you to sign in again.') return sentence;
  const refusal = codes.includes(raw) || /interaction required/i.test(raw) || raw === 'Google Drive refused the sign-in (401)';
  if (!previousVersion || !older(previousVersion, '0.10.2') || !refusal) return undefined;
  return meta.needsAuth && !shouldClearNeedsAuth(previousVersion) ? sentence : null;
};

/** The backupMeta fields the page may write; anything else in a `meta` message is dropped. */
const PAGE_FIELDS = ['warning', 'error', 'needsAuth'] as const;
export const pageMetaPatch = (patch: BackupMeta): BackupMeta => Object.fromEntries(PAGE_FIELDS.filter((k) => k in patch).map((k) => [k, patch[k]]));

/** Is an automatic backup due? `last` is when the previous one finished (missing, 0 or in the future if the clock moved back: due). */
export const isBackupDue = (frequency: BackupFrequency, last: number | undefined, now: number): boolean =>
  frequency !== 'off' && (!last || last > now || now - last >= BACKUP_INTERVAL[frequency]);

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
  style: Style;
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
  /** How often the automatic Google Drive backup runs; "Back up now" works in every case. */
  backupFrequency: BackupFrequency;
  /** How many of the newest Drive backups are kept. */
  backupKeep: BackupKeep;
  /** Interface language; 'auto' follows the browser. */
  language: 'auto' | Language;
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
  style: 'classic',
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
  backupFrequency: 'weekly',
  backupKeep: 2,
  language: 'auto',
};

/** A number, or a non-empty numeric string; NaN for anything else (Number() would turn null, '', false and [] into 0). */
const numeric = (value: unknown): number => (typeof value === 'number' || (typeof value === 'string' && value.trim() !== '') ? Number(value) : Number.NaN);

/** The columns setting as a whole number in the Layout slider range, 2 to 10; 0 or not a finite number (an import can hold anything) falls back to the default, any other number is rounded and clamped (0.4 and 0.6 both give 2). */
export const columnsOf = (columns: unknown): number => {
  const n = numeric(columns);
  return Number.isFinite(n) && n !== 0 ? Math.min(Math.max(Math.round(n), 2), 10) : DEFAULT_SETTINGS.columns;
};

/** The gap setting in px, 0 to 100 (Speed Dial 2 imports can hold 60; a huge value would make every track 0px wide); anything not a finite number from 0 up falls back to the default, so the grid template stays valid. */
export const gapOf = (gap: unknown): number => {
  const px = numeric(gap);
  return Number.isFinite(px) && px >= 0 ? Math.min(px, 100) : DEFAULT_SETTINGS.gap;
};

export const uid = (): string => crypto.randomUUID();

export function emptyState(homeTitle = 'Home'): State {
  const home = { id: uid(), title: homeTitle };
  return { groups: [home], dials: [], settings: { ...DEFAULT_SETTINGS, lastGroup: home.id } };
}

export function normalizeState(state: RawState | null | undefined, homeTitle = 'Home', restoredTitle = 'Restored'): State {
  if (!state || !Array.isArray(state.groups) || !state.groups.length) return emptyState(homeTitle);
  const settings: Settings = { ...DEFAULT_SETTINGS, ...state.settings };
  // A hand-edited file must not turn these into values that wipe every backup (a keep of 0 would).
  if (!Object.hasOwn(BACKUP_INTERVAL, settings.backupFrequency)) settings.backupFrequency = DEFAULT_SETTINGS.backupFrequency;
  if (!BACKUP_KEEP_OPTIONS.includes(settings.backupKeep)) settings.backupKeep = DEFAULT_SETTINGS.backupKeep;
  if (settings.language !== 'auto' && !LANGUAGES.includes(settings.language)) settings.language = DEFAULT_SETTINGS.language;
  // columns and gap go into the grid template, so the grid, the sliders, sync and export all carry the clamped values
  settings.columns = columnsOf(settings.columns);
  settings.gap = gapOf(settings.gap);
  if (!['16/10', '16/9', '4/3', '1/1'].includes(settings.ratio)) settings.ratio = DEFAULT_SETTINGS.ratio; // the shapes of the Tiles pane; Fit splits it into numbers
  if (!['manual', 'name', 'visits'].includes(settings.sortBy)) settings.sortBy = DEFAULT_SETTINGS.sortBy;
  if (!STYLES.includes(settings.style)) settings.style = DEFAULT_SETTINGS.style; // a newer version may know more styles
  if (!['auto', 'light', 'dark'].includes(settings.theme)) settings.theme = DEFAULT_SETTINGS.theme;
  const radius = numeric(settings.radius);
  settings.radius = Number.isFinite(radius) && radius >= 0 ? Math.min(radius, 32) : DEFAULT_SETTINGS.radius;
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
  settings.customLight = paletteFrom(LIGHT_THEMES.zemolu, { ...LIGHT_THEMES.zemolu, ...settings.customLight });
  settings.customDark = paletteFrom(DARK_THEMES.zemolu, { ...DARK_THEMES.zemolu, ...settings.customDark });
  // Up to 0.3.0 max width was in px.
  if (settings.maxWidth > 100) settings.maxWidth = DEFAULT_SETTINGS.maxWidth;
  // Up to 0.5.1 navPosition was 'left' | 'center' | 'bottom' (top left, top center, bottom centered).
  const pos = settings.navPosition as string;
  if (pos === 'left' || pos === 'center') Object.assign(settings, { navPosition: 'top', navAlign: pos });
  else if (pos === 'bottom' && !state.settings?.navAlign) settings.navAlign = 'center';
  const groups = state.groups.map((g) => (g?.palette ? { ...g, palette: paletteFrom(LIGHT_THEMES.zemolu, g.palette) } : g));
  let dials = Array.isArray(state.dials) ? state.dials : [];
  // Tiles of a group that is gone (a tab reorder in 0.10.0 to 0.11.3 deleted some) would stay invisible.
  // The id is fixed because this runs on every read, on every device, often without saving.
  const ids = new Set<unknown>(groups.map((g) => g?.id));
  const lost = (d: Dial) => !!d && (typeof d.groupId !== 'string' || !ids.has(d.groupId));
  if (dials.some(lost)) {
    dials = dials.map((d) => (lost(d) ? { ...d, groupId: 'restored' } : d));
    if (!ids.has('restored')) groups.push({ id: 'restored', title: restoredTitle });
  }
  return { groups, dials, settings };
}

export function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

/** `jane.doe42@example.com` -> `ja*****42@example.com`; a local part of 4 or fewer characters keeps only its first. The 5 stars are fixed so the length stays hidden. '' when there is no usable address. */
export function maskEmail(email: unknown): string {
  if (typeof email !== 'string') return '';
  const at = email.lastIndexOf('@');
  if (at < 1 || at === email.length - 1) return '';
  const local = email.slice(0, at);
  const domain = email.slice(at + 1);
  const [head, tail] = local.length <= 4 ? [local[0], ''] : [local.slice(0, 2), local.slice(-2)];
  return `${head}*****${tail}@${domain}`;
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

/**
 * What is wrong with a board after the round trip through the backup file, or null. Tiles are named by position and id,
 * never by title: the message reaches backupMeta.error and the console.
 */
function structureProblem(state: State, back: State): string | null {
  if (!Array.isArray(state.groups) || !Array.isArray(state.dials)) return 'groups or tiles are not lists';
  const problems: string[] = [];
  for (const [i, g] of back.groups.entries()) if (typeof g?.id !== 'string') problems.push(`group ${i + 1}: id is not text`);
  if (back.groups.length !== state.groups.length) problems.push(`group count changed (${state.groups.length} -> ${back.groups.length})`);
  for (const [i, d] of back.dials.entries()) {
    if (typeof d?.id !== 'string') problems.push(`tile ${i + 1}: id is not text`);
    else if (typeof d.url !== 'string') problems.push(`tile ${i + 1} (id ${d.id}): url is not text`);
  }
  if (back.dials.length !== state.dials.length) problems.push(`tile count changed (${state.dials.length} -> ${back.dials.length})`);
  if (!problems.length) return null;
  const MAX_SHOWN = 5;
  return [...problems.slice(0, MAX_SHOWN), ...(problems.length > MAX_SHOWN ? [`and ${problems.length - MAX_SHOWN} more`] : [])].join('; ');
}

/** An error whose message is a `msg.*` key of the page translations; `params` fill the placeholders of that text. The page shows it through tMsg. */
export class MsgError extends Error {
  params?: Record<string, string | number>;
  constructor(key: string, params?: Record<string, string | number>) {
    super(key);
    this.params = params;
  }
}

/** The backup file text, checked by reading it back the way import does. Throws, naming the problem, if the board did not survive. */
export function serializeBackup(state: State): string {
  const json = JSON.stringify(buildBackup(state));
  const problem = structureProblem(state, parseImport(JSON.parse(json)).state);
  if (problem) throw new MsgError('msg.importBadStructure', { problem });
  return json;
}

/**
 * Accepts our own backup (older ones also carry thumbs and bg) or a Speed Dial 2 export.
 * `home` and `group` name the first group and a nameless group when the file has none, `restored` the group for tiles that lost theirs;
 * the page passes them in the active language.
 * A Speed Dial 2 file has no interface language, so it keeps `language`, the one the board has now.
 */
export function parseImport(json: any, home = 'Home', group = 'Group', language: Settings['language'] = 'auto', restored = 'Restored'): BackupData {
  if (json && json.app === APP_ID && json.state) {
    return { state: normalizeState(json.state, home, restored), thumbs: json.thumbs || {}, bg: json.bg || null };
  }
  if (json && Array.isArray(json.dials) && Array.isArray(json.groups)) {
    return { state: fromSpeedDial2(json, home, group, language), thumbs: {}, bg: null };
  }
  throw new MsgError('msg.importUnknownFormat');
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
export function fromSpeedDial2(src: any, home = 'Home', group = 'Group', language: Settings['language'] = 'auto'): State {
  const prefs = src.preferences || {};
  const groups = [...src.groups].sort(byPosition);
  if (!groups.some((g) => g.id === 0)) groups.unshift({ id: 0, title: prefs.defaultGroupName || home });
  else groups.sort((a, b) => (a.id === 0 ? -1 : b.id === 0 ? 1 : 0));

  const ids = new Map<number, string>(groups.map((g) => [g.id, uid()]));
  const outGroups: Group[] = groups.map((g) => ({ id: ids.get(g.id)!, title: (g.title || '').trim() || group }));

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

  const settings: Settings = { ...DEFAULT_SETTINGS, lastGroup: outGroups[0].id, language };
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
/** From this size the sync card and the banner warn that the board may not reach another device. */
export const SYNC_WARN_BYTES = SYNC_QUOTA * 0.8;
// Observed (2026-12-16 report): items near 8 KB were stored locally but did not reach a second device.
// Not a documented Chrome limit; chunks stay at half of the 8192 byte item quota (minus room for the key name).
const SYNC_ITEM_MAX = 4096 - 64;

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
    let n = Math.min(3500, str.length - i);
    while (jsonBytes(str.slice(i, i + n)) > SYNC_ITEM_MAX) n -= 250;
    if (i + n < str.length && /[\ud800-\udbff]/.test(str[i + n - 1])) n--; // never cut a surrogate pair in two
    out.push(str.slice(i, i + n));
    i += n;
  }
  return out;
}

/** Bytes the chunks take in sync storage (key + JSON value, as Chrome counts them). */
export const chunksSize = (chunks: string[]) => chunks.reduce((n, c, i) => n + ('sd:' + i).length + jsonBytes(c), 0);

/**
 * files: cloud backups newest first, including the one just uploaded, each { id, dials }.
 * Keeps `keep` newest. Only the one copy this upload pushed out of the window is removed; any further
 * old copies (the Keep limit was lowered) are never deleted automatically but returned as `surplus`, for
 * the user to delete or to keep (`kept` ids are never removed or reported). Wipe guard: an old backup with
 * more than twice the dials of the newest one is never removed (the data was probably wiped and that backup
 * is the way back). `suspicious` is set only when the guard newly spares the file that has just left the
 * window, so the warning shows once. If the newest has less than half the dials of the one before it,
 * nothing is removed.
 */
export function planRotation<F extends { id: string; dials: number }>(files: F[], keep = 2, kept: string[] = []) {
  if (files.length > 1 && files[0].dials < files[1].dials / 2) return { remove: [], surplus: [], suspicious: true };
  const guarded = (f: F) => files[0].dials < f.dials / 2;
  const [out, ...older] = files.slice(keep);
  return {
    remove: out && !guarded(out) && !kept.includes(out.id) ? [out] : [],
    surplus: older.filter((f) => !guarded(f) && !kept.includes(f.id)),
    suspicious: !!out && guarded(out),
  };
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

/** Tiles whose look the user did not pick: screenshot, og:image or imported image. */
export const isAuto = (d: Dial) => !d.thumb || d.thumb === 'capture' || d.thumb === 'og';

/** Does the tile already have an image or a look the user picked? Then the og:image fallback must leave it alone. */
export const hasLook = (d: Dial, stored?: string) => !isAuto(d) || !!d.image || !!stored;

/** Comparator for sorting tiles by title in `locale`: one collator for the whole sort. */
export const byName = (locale: string) => {
  const { compare } = new Intl.Collator(locale);
  return (a: Pick<Dial, 'title'>, b: Pick<Dial, 'title'>) => compare(a.title, b.title);
};

/** `items` with `id` moved to where a drop put it: after the nearest of those before it in `order` (ids, as they were on
 *  screen), else before the nearest one after it. Nothing else moves: `order` may be older than the list, or name only a
 *  part of it. */
export const moveIn = <T extends { id: string }>(items: T[], id: string, order: string[]): T[] => {
  const item = items.find((x) => x.id === id);
  const rest = items.filter((x) => x !== item);
  const at = (other: string) => rest.findIndex((x) => x.id === other);
  const i = order.indexOf(id);
  const before = order.slice(0, i).reverse().map(at).find((k) => k >= 0);
  const to = before !== undefined ? before + 1 : order.slice(i + 1).map(at).find((k) => k >= 0);
  return item && to !== undefined ? [...rest.slice(0, to), item, ...rest.slice(to)] : items;
};

/** The tiles in the order the page shows them for `sortBy`: a sorted copy, equal visits keep the stored order. */
export function shownOrder<D extends Pick<Dial, 'title' | 'visits'>>(list: D[], sortBy: Settings['sortBy'], locale: string): D[] {
  const copy = [...list];
  if (sortBy === 'name') return copy.sort(byName(locale));
  if (sortBy === 'visits') return copy.sort((a, b) => (b.visits || 0) - (a.visits || 0));
  return copy;
}

/** Make the order shown now the stored one in every group and set Order to Manual. Changes a draft inside `update`. */
export function toManualOrder(state: State, locale: string): void {
  const { sortBy } = state.settings;
  if (sortBy === 'manual') return;
  const placed = new Map<Dial, Dial>();
  for (const g of state.groups) {
    const own = state.dials.filter((d) => d.groupId === g.id);
    shownOrder(own, sortBy, locale).forEach((d, i) => placed.set(own[i], d));
  }
  state.dials = state.dials.map((d) => placed.get(d) ?? d);
  state.settings.sortBy = 'manual';
}

export const ADD_PAGE = 'add-page';

/** The context menu (`title` and `groupFallback` come from WORKER_STRINGS): one item for one group, else a parent with a child per group (emoji + name, in group order). */
export function addPageMenu(groups: Group[], title: string, groupFallback: string): { id: string; title: string; parentId?: string }[] {
  if (groups.length < 2) return [{ id: ADD_PAGE, title }];
  // Chrome reads a single "&" in a menu title as a keyboard mnemonic
  const label = (g: Group) => `${g.emoji ? g.emoji + ' ' : ''}${g.title.trim()}`.trim() || groupFallback;
  const child = (g: Group) => ({ id: `${ADD_PAGE}:${g.id}`, parentId: ADD_PAGE, title: label(g).replaceAll('&', '&&') });
  return [{ id: ADD_PAGE, title }, ...groups.map(child)];
}

/** The group a menu click names: a child item carries its group id, anything else (single item, a group deleted since) means the last used group. */
export function addPageGroup(menuItemId: string | number, state: Pick<State, 'groups' | 'settings'>): string {
  const picked = String(menuItemId).slice(ADD_PAGE.length + 1);
  if (state.groups.some((g) => g.id === picked)) return picked;
  const last = state.settings.lastGroup;
  return last && state.groups.some((g) => g.id === last) ? last : state.groups[0].id;
}

export type Look = 'auto' | 'icon' | 'emoji' | 'custom';

/**
 * Apply the look picked in the tile editor to `d`. Returns what to do with the stored image `t:<id>`:
 * a string stores it, null removes it, undefined leaves it as it is.
 * An image is only ever replaced by a new one: when the new icon could not be fetched, or a screenshot
 * is still to be taken, the current image and the fields that describe it stay.
 */
export function applyLook(
  d: Dial,
  look: Look,
  o: { stored?: string; icon?: string | null; upload?: string; img?: string; emoji?: string },
): string | null | undefined {
  if (look === 'auto') return undefined;
  if (look === 'icon') {
    if (o.icon) {
      Object.assign(d, { thumb: 'icon', image: undefined, emoji: undefined });
      return o.icon;
    }
    if (!o.stored && !d.image && d.thumb !== 'emoji') Object.assign(d, { thumb: 'icon', emoji: undefined });
    return undefined;
  }
  if (look === 'emoji') {
    Object.assign(d, { thumb: 'emoji', emoji: o.emoji, image: undefined });
    return null;
  }
  if (o.upload) {
    Object.assign(d, { thumb: 'custom', image: undefined, emoji: undefined });
    return o.upload;
  }
  if (o.img) {
    Object.assign(d, { thumb: 'custom', image: o.img, emoji: undefined });
    return null;
  }
  return undefined;
}

/** Take a new preview into `d`: only auto tiles, unless the user asked for it (`force`), which also drops the emoji and the image of a picked look. */
export function adoptPreview(d: Dial, kind: 'capture' | 'og', force: boolean): boolean {
  const auto = isAuto(d);
  if (!force && !auto) return false;
  d.thumb = kind;
  d.thumbAt = Date.now();
  // an imported image URL on an auto tile is part of its look and survives; a picked look's own image goes
  if (force) Object.assign(d, { emoji: undefined, ...(!auto && { image: undefined }) });
  return true;
}
