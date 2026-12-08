// Page translations. English is bundled and is the fallback; every other language is its own chunk inside the
// extension package, loaded when it is chosen. Components call t() while rendering and redraw when `active` changes.
// The service worker never imports this file (see lang.ts).
import { signal } from '@preact/signals';
import type { Language } from '../format.ts';
import { en, type Key, type Plural, type Table } from './en.ts';
import { resolveLang } from './lang.ts';

export { resolveLang };
export type { Key, Table };

export type Params = Record<string, string | number>;

/** Each language name in its own language and script. Not translated, the same in every UI language. */
export const NATIVE_NAMES: Record<Language, string> = {
  en: 'English',
  es: 'Español',
  de: 'Deutsch',
  fr: 'Français',
  ru: 'Русский',
  uk: 'Українська',
  it: 'Italiano',
  'pt-BR': 'Português (Brasil)',
  ja: '日本語',
  'zh-CN': '简体中文',
  hi: 'हिन्दी',
  tr: 'Türkçe',
  pl: 'Polski',
  ko: '한국어',
  id: 'Bahasa Indonesia',
};

/** One literal import() per language, so the bundler emits one chunk each. Nothing else may import a language file. */
export const LOADERS: Record<Exclude<Language, 'en'>, () => Promise<Table>> = {
  es: () => import('./es.ts').then((m) => m.es),
  de: () => import('./de.ts').then((m) => m.de),
  fr: () => import('./fr.ts').then((m) => m.fr),
  ru: () => import('./ru.ts').then((m) => m.ru),
  uk: () => import('./uk.ts').then((m) => m.uk),
  it: () => import('./it.ts').then((m) => m.it),
  'pt-BR': () => import('./pt-BR.ts').then((m) => m.ptBR),
  ja: () => import('./ja.ts').then((m) => m.ja),
  'zh-CN': () => import('./zh-CN.ts').then((m) => m.zhCN),
  hi: () => import('./hi.ts').then((m) => m.hi),
  tr: () => import('./tr.ts').then((m) => m.tr),
  pl: () => import('./pl.ts').then((m) => m.pl),
  ko: () => import('./ko.ts').then((m) => m.ko),
  id: () => import('./id.ts').then((m) => m.id),
};

/** The language on screen and its table, written together so a render never sees half of a switch. */
export const active = signal<{ lang: Language; table: Table }>({ lang: 'en', table: en });

const loaded = new Map<Language, Table>([['en', en]]);
let latest = 0;

/**
 * Makes `code` the active language: at once when its table is English or already loaded, otherwise after its chunk
 * arrives. A call that was overtaken by a newer one only caches its table. A chunk that fails to load leaves the
 * current language in place. Never rejects.
 */
export async function setLanguage(code: Language): Promise<void> {
  if (code !== 'en' && !Object.hasOwn(LOADERS, code)) return;
  const call = ++latest;
  let table = loaded.get(code);
  if (!table) {
    try {
      table = await LOADERS[code as Exclude<Language, 'en'>]();
    } catch (e) {
      console.warn(`Could not load the ${code} translation:`, (e as Error).message);
      return;
    }
    loaded.set(code, table);
  }
  if (call === latest) active.value = { lang: code, table };
}

/**
 * The locale for dates, sizes, numbers and sorting. The browser's full tag (en-GB, pt-PT) is used when its base language is
 * the one on screen, so the regional formats are kept; otherwise (sv on the English table, an empty tag) the table code.
 * Plural rules stay on the table code.
 */
export function formatLocale(): string {
  const ui = globalThis.chrome?.i18n?.getUILanguage();
  const { lang } = active.value;
  const tag = typeof ui === 'string' ? ui.replace(/_/g, '-') : '';
  return tag && tag.split('-')[0].toLowerCase() === lang.split('-')[0].toLowerCase() ? tag : lang;
}

const isEmpty = (v: string | Plural | undefined) => !v || (typeof v === 'object' && !v.other);

/** Text for `key` in the active language, English when that entry is missing. `{name}` is filled from `params`. */
export function t(key: Key, params?: Params): string {
  const { lang, table } = active.value;
  const own = table[key] as string | Plural | undefined;
  const entry: string | Plural = isEmpty(own) ? en[key] : own!;
  let text: string;
  if (typeof entry === 'string') text = entry;
  else text = (typeof params?.count === 'number' ? entry[new Intl.PluralRules(lang).select(params.count) as keyof Plural] : undefined) ?? entry.other;
  if (!params) return text;
  return text.replace(/\{(\w+)\}/g, (whole, name: string) => {
    if (!Object.hasOwn(params, name)) return whole;
    const v = params[name];
    return typeof v === 'number' ? new Intl.NumberFormat(formatLocale()).format(v) : v;
  });
}

/** A stored or thrown text: a `msg.*` key of the English table is translated, anything else (old prose, foreign errors) is shown as it is. */
export const tMsg = (s: string, params?: Params): string => (Object.hasOwn(en, s) && s.startsWith('msg.') ? t(s as Key, params) : s);
