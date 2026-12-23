// Puts the settings on the page: CSS variables on <html>, layout classes on <body>.
// Runs again by itself whenever a setting, the system scheme or the theme preview changes.
import { effect } from '@preact/signals';
import { bgImage } from '../actions.ts';
import { DARK_THEMES, type Group, isDarkColor, LIGHT_THEMES, onColor, type Palette, presetOf, type Settings } from '../format.ts';
import { type Key, t } from '../i18n/index.ts';
import { board, currentGroupId, groupEditor, groupPreview, type Kind, previewKind, systemDark } from '../state.ts';

const NAV_SCALE: Record<Settings['navSize'], number> = { s: 0.88, m: 1, l: 1.18 };

export const THEME_KEY = { light: 'lightTheme', dark: 'darkTheme' } as const;
export const CUSTOM_KEY = { light: 'customLight', dark: 'customDark' } as const;
export const PRESETS: Record<Kind, Record<string, Palette>> = { light: LIGHT_THEMES, dark: DARK_THEMES };

const THEME_NAMES: Record<string, Key> = { custom: 'theme.custom', sand: 'theme.sand', paper: 'theme.paper', graphite: 'theme.graphite', forest: 'theme.forest', lilac: 'theme.lilac', aurora: 'theme.aurora', neon: 'theme.neon' };

/** Display name of a theme id. "Zemolu" is the product name and has no key. */
export const themeLabel = (id: string) => (THEME_NAMES[id] ? t(THEME_NAMES[id]) : id[0].toUpperCase() + id.slice(1));

export function paletteOf(s: Settings, kind: Kind): Palette {
  const id = s[THEME_KEY[kind]];
  return id === 'custom' ? s[CUSTOM_KEY[kind]] : presetOf(kind, id) ?? PRESETS[kind].zemolu;
}

/** A group's own theme, if it has one. */
export function groupPalette(g: Group | undefined): Palette | undefined {
  if (typeof g?.theme !== 'string') return;
  if (g.theme === 'custom') return g.palette;
  return presetOf(...(g.theme.split(':') as [string, string]));
}

/** Light or dark: whichever is on screen now. */
export const shownKind = (s: Settings): Kind =>
  s.theme === 'auto' ? previewKind.value ?? (systemDark.value ? 'dark' : 'light') : s.theme;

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

    // the group editor's pick shows only while the editor is open
    const group = (groupEditor.value && groupPreview.value) || board.value.groups.find((g) => g.id === currentGroupId.value);
    const p = groupPalette(group) || paletteOf(s, shownKind(s));
    const vars = {
      'bg-color': p.bg, surface: p.surface, text: p.text, accent: p.accent, 'on-accent': onColor(p.accent),
      'nav-bg': p.navBg, 'nav-text': p.navText, 'nav-active': p.navActive, 'on-nav-active': onColor(p.navActive),
    };
    for (const [k, v] of Object.entries(vars)) css.setProperty('--' + k, v);
    // on <html>, not the board: the drag ghost lives in <body>
    root.dataset.style = s.style;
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
