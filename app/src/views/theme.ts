// Puts the settings on the page: CSS variables on <html>, layout classes on <body>.
// Runs again by itself whenever a setting, the system scheme or the theme preview changes.
import { effect } from '@preact/signals';
import { bgImage } from '../actions.ts';
import { DARK_THEMES, type Group, LIGHT_THEMES, type Palette, type Settings } from '../format.ts';
import { type Key, t } from '../i18n/index.ts';
import { board, currentGroupId, groupEditor, groupPreview, type Kind, previewKind, systemDark } from '../state.ts';

const NAV_SCALE: Record<Settings['navSize'], number> = { s: 0.88, m: 1, l: 1.18 };

export const THEME_KEY = { light: 'lightTheme', dark: 'darkTheme' } as const;
export const CUSTOM_KEY = { light: 'customLight', dark: 'customDark' } as const;
export const PRESETS: Record<Kind, Record<string, Palette>> = { light: LIGHT_THEMES, dark: DARK_THEMES };

const THEME_NAMES: Record<string, Key> = { custom: 'theme.custom', sand: 'theme.sand', paper: 'theme.paper', graphite: 'theme.graphite', forest: 'theme.forest' };

/** Display name of a theme id. "Zemolu" is the product name and has no key. */
export const themeLabel = (id: string) => (THEME_NAMES[id] ? t(THEME_NAMES[id]) : id[0].toUpperCase() + id.slice(1));

export function paletteOf(s: Settings, kind: Kind): Palette {
  const id = s[THEME_KEY[kind]];
  return id === 'custom' ? s[CUSTOM_KEY[kind]] : PRESETS[kind][id] || PRESETS[kind].zemolu;
}

/** A group's own theme, if it has one. */
export function groupPalette(g: Group | undefined): Palette | undefined {
  if (!g?.theme) return;
  if (g.theme === 'custom') return g.palette;
  const [kind, id] = g.theme.split(':') as [Kind, string];
  return PRESETS[kind]?.[id];
}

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

export const applyTheme = () =>
  effect(() => {
    const s = board.value.settings;
    const root = document.documentElement;
    const css = root.style;
    css.setProperty('--cols', String(s.columns));
    css.setProperty('--maxw', s.maxWidth + '%');
    css.setProperty('--gap', s.gap + 'px');
    css.setProperty('--ratio', s.ratio);
    css.setProperty('--radius', s.radius + 'px');
    css.setProperty('--dim', String(s.bgDim));
    css.setProperty('--nav-scale', String(NAV_SCALE[s.navSize] ?? 1));

    const preview = previewKind.value;
    const dark = s.theme === 'dark' || (s.theme === 'auto' && (preview ? preview === 'dark' : systemDark.value));
    // the group editor's pick shows only while the editor is open
    const group = (groupEditor.value && groupPreview.value) || board.value.groups.find((g) => g.id === currentGroupId.value);
    const p = groupPalette(group) || paletteOf(s, dark ? 'dark' : 'light');
    const onColor = (c: string) => (isDarkColor(c) ? '#fdfdfe' : '#10243a');
    const vars = {
      'bg-color': p.bg, surface: p.surface, text: p.text, accent: p.accent, 'on-accent': onColor(p.accent),
      'nav-bg': p.navBg, 'nav-text': p.navText, 'nav-active': p.navActive, 'on-nav-active': onColor(p.navActive),
    };
    for (const [k, v] of Object.entries(vars)) css.setProperty('--' + k, v);
    // shadows, warnings and form controls follow how dark the theme actually is
    root.dataset.theme = isDarkColor(p.surface) ? 'dark' : 'light';
    // text drawn straight on the background follows the background, not the theme
    root.dataset.tone = bgImage() ? 'image' : isDarkColor(p.bg) ? 'dark' : 'light';

    const cls = document.body.classList;
    cls.toggle('no-shadow', !s.shadow);
    cls.toggle('hide-titles', !s.showTitles);
    cls.toggle('hide-hosts', !s.showHost);
    cls.toggle('title-left', s.titleAlign === 'left');
    cls.toggle('title-right', s.titleAlign === 'right');
    cls.toggle('nav-center', s.navAlign === 'center');
    cls.toggle('nav-right', s.navAlign === 'right');
    cls.toggle('nav-bottom', s.navPosition === 'bottom');
  });
