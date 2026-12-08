// node tests/i18n.ts - the language model, the 15 translation tables, the worker strings and the manifest messages
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { FOLDER_NAME } from '../src/drive.ts';
import { DEFAULT_SETTINGS, emptyState, LANGUAGES, type Language, normalizeState } from '../src/format.ts';
import { de } from '../src/i18n/de.ts';
import { en, type Plural } from '../src/i18n/en.ts';
import { es } from '../src/i18n/es.ts';
import { fr } from '../src/i18n/fr.ts';
import { hi } from '../src/i18n/hi.ts';
import { id } from '../src/i18n/id.ts';
import { active, LOADERS, NATIVE_NAMES, resolveLang, setLanguage, t, tMsg } from '../src/i18n/index.ts';
import { it } from '../src/i18n/it.ts';
import { ja } from '../src/i18n/ja.ts';
import { ko } from '../src/i18n/ko.ts';
import { WORKER_STRINGS } from '../src/i18n/lang.ts';
import { pl } from '../src/i18n/pl.ts';
import { ptBR } from '../src/i18n/pt-BR.ts';
import { ru } from '../src/i18n/ru.ts';
import { tr } from '../src/i18n/tr.ts';
import { uk } from '../src/i18n/uk.ts';
import { zhCN } from '../src/i18n/zh-CN.ts';

type Entry = string | Plural;
type Tbl = Record<string, Entry>;

const TABLES: Record<Exclude<Language, 'en'>, Tbl> = { es, de, fr, ru, uk, it, 'pt-BR': ptBR, ja, 'zh-CN': zhCN, hi, tr, pl, ko, id };
const NON_EN = Object.keys(TABLES) as Exclude<Language, 'en'>[];
const EN = en as Tbl;
const SRC = join(import.meta.dirname, '..', 'src');
const LOCALES = join(import.meta.dirname, '..', 'public', '_locales');
const BRANDS = ['Zemolu', 'Google Drive', 'Chrome', 'Ko-fi', 'Speed Dial 2'];
// A language that writes a brand in its own script is listed here, with the linguist's agreement. None yet.
const TRANSLITERATED_BRANDS: Partial<Record<Language, string[]>> = {};
// Languages whose menu title writes the brand "Zemolu" in another script (FR-28.10). None yet.
const TRANSLITERATED_MENU: Language[] = [];

const forms = (e: Entry): string[] => (typeof e === 'string' ? [e] : Object.values(e));
const placeholders = (s: string) => [...new Set([...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]))].sort().join(',');
const base = (e: Entry) => (typeof e === 'string' ? e : e.other);
const LONG_DASH = /[\u2013\u2014]/;

// FR-9: before any setLanguage the page is English and t() is synchronous
assert.equal(active.value.lang, 'en');
assert.equal(t('common.save'), 'Save');

// FR-1, FR-2
assert.deepEqual([...LANGUAGES], ['en', 'es', 'de', 'fr', 'ru', 'uk', 'it', 'pt-BR', 'ja', 'zh-CN', 'hi', 'tr', 'pl', 'ko', 'id']);
assert.equal(DEFAULT_SETTINGS.language, 'auto');
assert.equal(emptyState().settings.language, 'auto');
assert.equal(emptyState().groups[0].title, 'Home');
assert.equal(emptyState('Start').groups[0].title, 'Start');
assert.equal(normalizeState(null, 'Inicio').groups[0].title, 'Inicio');
assert.equal(normalizeState(null).groups[0].title, 'Home');
{
  const withLanguage = (language: unknown) => normalizeState({ groups: [{ id: 'g', title: 'G' }], settings: { language } as never }).settings.language;
  for (const junk of ['xx', 'DE', 'pt', 'zh', 5, null, {}, '']) assert.equal(withLanguage(junk), 'auto', `language ${JSON.stringify(junk)} becomes auto`);
  for (const ok of ['auto', ...LANGUAGES]) assert.equal(withLanguage(ok), ok, `${ok} is kept`);
  assert.equal(normalizeState({ groups: [{ id: 'g', title: 'G' }] }).settings.language, 'auto');
}

// FR-3, FR-28.7
{
  const cases: [unknown, unknown, string][] = [
    ['auto', 'en-US', 'en'], ['auto', 'pt-PT', 'pt-BR'], ['auto', 'pt-BR', 'pt-BR'], ['auto', 'zh-TW', 'zh-CN'], ['auto', 'zh-HK', 'zh-CN'],
    ['auto', 'zh_CN', 'zh-CN'], ['auto', 'es-419', 'es'], ['auto', 'nb', 'en'], ['auto', '', 'en'], ['auto', 'EN-us', 'en'], ['auto', 'de-DE', 'de'],
    ['de', 'ja-JP', 'de'], ['xx', 'de-DE', 'de'], [null, 'de-DE', 'de'], [5, 'de-DE', 'de'], ['DE', 'ja', 'ja'], [undefined, 'ar', 'en'],
    ['auto', undefined, 'en'], ['auto', 5, 'en'],
  ];
  for (const [setting, ui, want] of cases) assert.equal(resolveLang(setting, ui), want, `resolveLang(${JSON.stringify(setting)}, ${JSON.stringify(ui)})`);
  for (const code of LANGUAGES) assert.equal(resolveLang('auto', code), code, `the browser language ${code} resolves to itself`);
}

// FR-5: the endonyms are exact and the same in every UI language
assert.deepEqual(NATIVE_NAMES, {
  en: 'English', es: 'Español', de: 'Deutsch', fr: 'Français', ru: 'Русский', uk: 'Українська', it: 'Italiano', 'pt-BR': 'Português (Brasil)',
  ja: '日本語', 'zh-CN': '简体中文', hi: 'हिन्दी', tr: 'Türkçe', pl: 'Polski', ko: '한국어', id: 'Bahasa Indonesia',
});

// FR-35.2: one loader per non-English language, and no other file in src imports a language file
{
  assert.deepEqual(Object.keys(LOADERS).sort(), [...NON_EN].sort());
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      if (e.isDirectory()) walk(join(dir, e.name));
      else if (/\.tsx?$/.test(e.name)) files.push(join(dir, e.name));
    }
  };
  walk(SRC);
  const codes = NON_EN.join('|');
  const viaDir = new RegExp(`['"][^'"]*i18n/(${codes})(\\.ts)?['"]`);
  const staticSibling = new RegExp(`^import [^;]*['"]\\./(${codes})(\\.ts)?['"]`, 'm');
  for (const f of files) {
    const text = readFileSync(f, 'utf8');
    const name = f.slice(SRC.length + 1).replaceAll('\\', '/');
    if (name === 'i18n/index.ts') assert.equal(text.match(/\bimport\(\s*'\.\/[^']+'\s*\)/g)?.length, 14, 'index.ts holds exactly 14 literal import() calls');
    if (name.startsWith('i18n/')) assert.ok(!staticSibling.test(text), `${name} imports no language file statically`);
    else assert.ok(!viaDir.test(text), `${name} must not import a language file`);
  }
}

// FR-3, FR-21, FR-36, module graph rule: lang.ts imports only format.ts; format.ts and the worker side never reach the page tables
{
  const read = (file: string) => readFileSync(join(SRC, file), 'utf8');
  const imports = (file: string) => [...read(file).matchAll(/^\s*(?:import|export)\b[^;]*?from\s+['"]([^'"]+)['"]/gm)].map((m) => m[1]);
  assert.deepEqual(imports('i18n/lang.ts'), ['../format.ts']);
  assert.ok(!imports('format.ts').some((p) => p.includes('i18n')), 'format.ts has no import of i18n');
  for (const file of ['background.ts', 'store.ts', 'sync.ts', 'backup.ts', 'drive.ts', 'format.ts']) {
    assert.deepEqual(imports(file).filter((p) => /i18n\/(?!lang\.ts$)/.test(p) || /\/en(\.ts)?$/.test(p)), [], `${file} stays out of the page tables`);
  }
  assert.ok(!/\bchrome\./.test(read('i18n/lang.ts')) && !/signals|signal\(/.test(read('i18n/lang.ts')), 'lang.ts has no chrome.* call and no signal');
}

// FR-25
assert.equal(FOLDER_NAME, 'Zemolu Backups');

// FR-28.1, 28.2: same keys, same value kind, no forgotten stub
for (const code of NON_EN) {
  const tbl = TABLES[code];
  assert.deepEqual(Object.keys(tbl).sort(), Object.keys(EN).sort(), `${code}: same key set as en`);
  for (const [k, v] of Object.entries(EN)) {
    assert.equal(typeof tbl[k], typeof v, `${code} ${k}: same value kind as en`);
    if (typeof v === 'object') assert.equal(typeof (tbl[k] as Plural).other, 'string', `${code} ${k}: plural has other`);
  }
  assert.notDeepEqual(tbl, EN, `${code} is not a copy of en`);
}

// FR-28.3, 28.4: no empty text, no long dashes, same placeholders, {count} in every plural form, brands kept
for (const [code, tbl] of [['en', EN] as const, ...NON_EN.map((c) => [c, TABLES[c]] as const)]) {
  for (const [k, e] of Object.entries(tbl)) {
    const english = EN[k];
    for (const f of forms(e)) {
      assert.ok(f.trim().length > 0, `${code} ${k}: empty text`);
      assert.ok(!LONG_DASH.test(f), `${code} ${k}: em or en dash`);
      assert.equal(placeholders(f), placeholders(base(english)), `${code} ${k}: placeholders differ from en in "${f}"`);
      if (typeof e === 'object') assert.ok(f.includes('{count}'), `${code} ${k}: plural form without {count}`);
      for (const brand of BRANDS) {
        if (base(english).includes(brand) && !TRANSLITERATED_BRANDS[code as Language]?.includes(brand)) assert.ok(f.includes(brand), `${code} ${k}: brand ${brand} is missing in "${f}"`);
      }
    }
  }
}

// FR-28.11, FR-35.3: loading, on a fresh copy of the runtime so that nothing is cached yet
{
  const url = new URL('../src/i18n/index.ts', import.meta.url).href;
  const rt = (await import(`${url}?fresh`)) as typeof import('../src/i18n/index.ts');
  const warn = console.warn;
  const warned: string[] = [];
  console.warn = (...args: unknown[]) => void warned.push(args.join(' '));
  try {
    assert.equal(rt.active.value.lang, 'en');
    assert.equal(rt.active.value.table, en);
    const real = { ...rt.LOADERS };

    // two overlapping calls: the older and slower one is cached but not applied
    rt.LOADERS.de = () => new Promise((resolve) => setTimeout(() => resolve(de), 40));
    const older = rt.setLanguage('de');
    const newer = rt.setLanguage('fr');
    await Promise.all([older, newer]);
    assert.equal(rt.active.value.lang, 'fr', 'the newer call wins although the older one finished last');
    const cached = rt.setLanguage('de');
    assert.equal(rt.active.value.lang, 'de', 'a cached table is applied before any await');
    await cached;
    Object.assign(rt.LOADERS, real);

    // a rejecting loader leaves everything as it was
    rt.LOADERS.ja = () => Promise.reject(new Error('chunk is gone'));
    const before = rt.active.value;
    await assert.doesNotReject(rt.setLanguage('ja'));
    assert.equal(rt.active.value, before, 'active is untouched after a failed load');
    assert.ok(warned.some((w) => w.includes('ja') && w.includes('chunk is gone')), 'a warning names the language and the cause');
    Object.assign(rt.LOADERS, real);

    // every language loads, applies its own table, and English restores
    for (const code of NON_EN) {
      await rt.setLanguage(code);
      assert.equal(rt.active.value.lang, code);
      assert.equal(rt.active.value.table, TABLES[code], `${code}: the loader returns the table of ${code}`);
    }
    await rt.setLanguage('en');
    assert.equal(rt.active.value.lang, 'en');
    assert.equal(rt.active.value.table, en);
  } finally {
    console.warn = warn;
  }
}

// FR-28.5, FR-10: every plural count maps to a usable form; exact Slavic and Polish texts
for (const code of NON_EN) {
  await setLanguage(code);
  assert.equal(active.value.lang, code);
  const rules = new Intl.PluralRules(code);
  for (const [k, e] of Object.entries(TABLES[code])) {
    if (typeof e === 'string') continue;
    for (let n = 0; n <= 200; n++) {
      const form = rules.select(n) as keyof Plural;
      assert.equal(typeof (e[form] ?? e.other), 'string', `${code} ${k}: no text for ${n}`);
      assert.ok(t(k as never, { count: n }).includes(new Intl.NumberFormat(code).format(n)), `${code} ${k}: {count} not filled for ${n}`);
    }
  }
}
{
  const expected: Record<string, string[]> = {
    ru: ['1 плитка', '2 плитки', '5 плиток', '11 плиток', '21 плитка', '22 плитки', '25 плиток'],
    uk: ['1 плитка', '2 плитки', '5 плиток', '11 плиток', '21 плитка', '22 плитки', '25 плиток'],
    pl: ['1 kafelek', '2 kafelki', '5 kafelków', '11 kafelków', '21 kafelków', '22 kafelki', '25 kafelków'],
  };
  for (const [code, texts] of Object.entries(expected)) {
    await setLanguage(code as Language);
    assert.deepEqual([1, 2, 5, 11, 21, 22, 25].map((count) => t('phrase.tiles', { count })), texts, `${code} plural of tiles`);
  }
  // FR-12: the two-count sentence is built from two separately pluralized phrases
  await setLanguage('ru');
  const sentence = (tiles: number, groups: number) => t('confirm.replaceBoard', { tiles: t('phrase.tiles', { count: tiles }), groups: t('phrase.groups', { count: groups }) });
  assert.equal(sentence(1, 2), 'Заменить текущие плитки и группы? Новый набор: 1 плитка, 2 группы.');
  assert.equal(sentence(5, 5), 'Заменить текущие плитки и группы? Новый набор: 5 плиток, 5 групп.');
  assert.equal(sentence(21, 22), 'Заменить текущие плитки и группы? Новый набор: 21 плитка, 22 группы.');
}

// FR-9, FR-10, FR-11, FR-16: lookup, plurals, placeholders, stored messages
{
  await setLanguage('en');
  assert.equal(t('phrase.tiles', { count: 1 }), '1 tile');
  assert.equal(t('phrase.tiles', { count: 2 }), '2 tiles');
  assert.equal(t('phrase.tiles', { count: 1234 }), '1,234 tiles', 'a number param follows the language digit grouping');
  assert.equal(t('confirm.deleteDial', { title: 'Mail {x}' }), 'Delete "Mail {x}"?', 'a value that looks like a placeholder is left alone');
  assert.equal(t('toast.importFailed', {}), 'Import failed: {error}', 'a missing param stays visible');
  assert.equal(t('toast.importFailed', { error: 'bad' }), 'Import failed: bad');
  assert.throws(() => t('phrase.tiles', {}), TypeError, 'a plural needs a numeric count');
  assert.throws(() => t('phrase.tiles', { count: '2' }), TypeError);

  await setLanguage('de');
  assert.equal(t('phrase.tiles', { count: 1234 }), `${new Intl.NumberFormat('de').format(1234)} ${(de['phrase.tiles'] as Plural).other.replace('{count} ', '')}`);
  const own = de['common.save'];
  assert.notEqual(own, en['common.save']);
  assert.equal(t('common.save'), own);
  (de as Tbl)['common.save'] = '';
  assert.equal(t('common.save'), 'Save', 'an empty entry falls back to English');
  delete (de as Tbl)['common.save'];
  assert.equal(t('common.save'), 'Save', 'a missing entry falls back to English');
  (de as Tbl)['common.save'] = own;
  assert.equal(t('common.save'), own);

  assert.equal(tMsg('Google Drive 403: x'), 'Google Drive 403: x', 'foreign text is shown as it is');
  assert.equal(tMsg('Unknown file format'), 'Unknown file format', 'old stored English prose is shown as it is');
  assert.equal(tMsg('toString'), 'toString', 'a name from Object.prototype is not a key');
  assert.equal(tMsg('msg.syncQuota', { used: 97 }), t('msg.syncQuota', { used: 97 }));
  assert.ok(tMsg('msg.syncQuota', { used: 97 }).includes('97'));
  assert.notEqual(tMsg('msg.syncQuota', { used: 97 }), 'Too many tiles for browser sync (97 KB of 100 KB)');
  await setLanguage('en');
  assert.equal(tMsg('msg.syncQuota', { used: 97 }), 'Too many tiles for browser sync (97 KB of 100 KB)');
}

// FR-28.10, FR-36: the worker strings
{
  assert.deepEqual(Object.keys(WORKER_STRINGS), [...LANGUAGES]);
  assert.deepEqual(WORKER_STRINGS.en, { ctxAddPage: 'Add page to Zemolu', defaultGroup: 'Home', groupFallback: 'Group' });
  for (const code of LANGUAGES) {
    const w = WORKER_STRINGS[code];
    assert.deepEqual(Object.keys(w).sort(), ['ctxAddPage', 'defaultGroup', 'groupFallback'], `${code}: worker keys`);
    for (const [k, v] of Object.entries(w)) {
      assert.ok(v.trim().length > 0, `${code} ${k}: empty`);
      assert.ok(!LONG_DASH.test(v), `${code} ${k}: em or en dash`);
    }
    if (!TRANSLITERATED_MENU.includes(code)) assert.ok(w.ctxAddPage.includes('Zemolu'), `${code}: the menu title keeps the brand`);
    if (code !== 'en') assert.notDeepEqual(w, WORKER_STRINGS.en, `${code}: worker strings are still English`);
  }
  for (const [k, v] of Object.entries(EN)) {
    assert.ok(k !== 'ctxAddPage' && k !== 'defaultGroup' && k !== 'groupFallback', `en has a key for a worker string: ${k}`);
    assert.notEqual(v, WORKER_STRINGS.en.ctxAddPage, `en.${k} duplicates ctxAddPage`);
    assert.notEqual(v, WORKER_STRINGS.en.defaultGroup, `en.${k} duplicates defaultGroup`);
  }
}

// FR-19, FR-28.6: the manifest messages, 15 folders and no others
{
  const want = ['en', 'es', 'de', 'fr', 'ru', 'uk', 'it', 'pt_BR', 'ja', 'zh_CN', 'hi', 'tr', 'pl', 'ko', 'id'];
  assert.deepEqual(readdirSync(LOCALES).sort(), [...want].sort(), '_locales holds exactly the 15 folders (no pt, no zh)');
  type Messages = Record<string, { message: string }>;
  const read = (folder: string) => JSON.parse(readFileSync(join(LOCALES, folder, 'messages.json'), 'utf8')) as Messages;
  const english = read('en');
  assert.deepEqual(Object.keys(english).sort(), ['actionTitle', 'extDescription', 'extName']);
  assert.equal(english.extName.message, 'Zemolu - Speed Dial & Visual Bookmarks');
  for (const folder of want) {
    const m = read(folder);
    assert.deepEqual(Object.keys(m).sort(), Object.keys(english).sort(), `${folder}: keys`);
    for (const [k, v] of Object.entries(m)) {
      assert.ok(typeof v.message === 'string' && v.message.trim().length > 0, `${folder} ${k}: empty`);
      assert.ok(!LONG_DASH.test(v.message), `${folder} ${k}: em or en dash`);
      assert.equal(placeholders(v.message), placeholders(english[k].message), `${folder} ${k}: placeholders`);
    }
    assert.ok(m.extName.message.length <= 75, `${folder}: extName is ${m.extName.message.length} characters`);
    assert.ok(m.extDescription.message.length <= 132, `${folder}: extDescription is ${m.extDescription.message.length} characters`);
    assert.ok(m.extName.message.startsWith('Zemolu - '), `${folder}: extName keeps "Zemolu - " with a plain hyphen`);
    assert.ok(m.actionTitle.message.includes('Zemolu'), `${folder}: actionTitle keeps the brand`);
    if (folder !== 'en') assert.notEqual(m.extDescription.message, english.extDescription.message, `${folder}: extDescription is still English`);
  }
}

console.log('i18n tests passed');
