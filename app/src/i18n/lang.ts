// Language choice shared by the page and the service worker. Kept free of the page runtime: no reactive state, no table, no browser API.
// WORKER_STRINGS holds the only three texts the worker needs. The menu title also fills the empty-grid sentence on the page.
import { LANGUAGES, type Language } from '../format.ts';

export const WORKER_STRINGS: Record<Language, { ctxAddPage: string; defaultGroup: string; groupFallback: string }> = {
  en: { ctxAddPage: 'Add page to Zemolu', defaultGroup: 'Home', groupFallback: 'Group' },
  es: { ctxAddPage: 'Añadir página a Zemolu', defaultGroup: 'Inicio', groupFallback: 'Grupo' },
  de: { ctxAddPage: 'Seite zu Zemolu hinzufügen', defaultGroup: 'Start', groupFallback: 'Gruppe' },
  fr: { ctxAddPage: 'Ajouter la page à Zemolu', defaultGroup: 'Accueil', groupFallback: 'Groupe' },
  ru: { ctxAddPage: 'Добавить страницу в Zemolu', defaultGroup: 'Главная', groupFallback: 'Группа' },
  uk: { ctxAddPage: 'Додати сторінку до Zemolu', defaultGroup: 'Головна', groupFallback: 'Група' },
  it: { ctxAddPage: 'Aggiungi pagina a Zemolu', defaultGroup: 'Principale', groupFallback: 'Gruppo' },
  'pt-BR': { ctxAddPage: 'Adicionar página ao Zemolu', defaultGroup: 'Início', groupFallback: 'Grupo' },
  ja: { ctxAddPage: 'ページをZemoluに追加', defaultGroup: 'ホーム', groupFallback: 'グループ' },
  'zh-CN': { ctxAddPage: '将网页添加到 Zemolu', defaultGroup: '主页', groupFallback: '分组' },
  hi: { ctxAddPage: 'पेज को Zemolu में जोड़ें', defaultGroup: 'होम', groupFallback: 'समूह' },
  tr: { ctxAddPage: 'Sayfayı Zemolu’ya ekle', defaultGroup: 'Ana Sayfa', groupFallback: 'Grup' },
  pl: { ctxAddPage: 'Dodaj stronę do Zemolu', defaultGroup: 'Główna', groupFallback: 'Grupa' },
  ko: { ctxAddPage: 'Zemolu에 페이지 추가', defaultGroup: '홈', groupFallback: '그룹' },
  id: { ctxAddPage: 'Tambahkan halaman ke Zemolu', defaultGroup: 'Beranda', groupFallback: 'Grup' },
};

/**
 * The language to show. A supported setting wins; 'auto' and any junk value follow the browser UI language `ui`
 * (exact match, then the same base language, so pt-PT gives pt-BR and zh-TW gives zh-CN), otherwise English.
 */
export function resolveLang(setting: unknown, ui: unknown): Language {
  const known = (code: unknown) => LANGUAGES.find((l) => l === code);
  const chosen = known(setting);
  if (chosen) return chosen;
  if (typeof ui !== 'string') return 'en';
  const tag = ui.toLowerCase().replace(/_/g, '-');
  const base = (code: string) => code.toLowerCase().split('-')[0];
  return LANGUAGES.find((l) => l.toLowerCase() === tag) ?? LANGUAGES.find((l) => base(l) === base(tag)) ?? 'en';
}
