// node tests/i18n.ts - the language model, the 15 translation tables, the worker strings and the manifest messages
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { FOLDER_NAME, SIGN_IN_AGAIN } from '../src/drive.ts';
import { DEFAULT_SETTINGS, emptyState, LANGUAGES, type Language, MsgError, normalizeState } from '../src/format.ts';
import { de } from '../src/i18n/de.ts';
import { en, type Plural } from '../src/i18n/en.ts';
import { es } from '../src/i18n/es.ts';
import { fr } from '../src/i18n/fr.ts';
import { hi } from '../src/i18n/hi.ts';
import { id } from '../src/i18n/id.ts';
import { active, formatLocale, LOADERS, NATIVE_NAMES, resolveLang, setLanguage, t, tMsg } from '../src/i18n/index.ts';
import { it } from '../src/i18n/it.ts';
import { ja } from '../src/i18n/ja.ts';
import { ko } from '../src/i18n/ko.ts';
import { WORKER_STRINGS } from '../src/i18n/lang.ts';
import { EMOJI_DATA } from '../src/emoji-data.ts';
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

const collectSources = () => {
  const out: { name: string; text: string }[] = [];
  const walk = (dir: string) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      if (e.isDirectory()) walk(join(dir, e.name));
      else if (/\.tsx?$/.test(e.name) && e.name !== 'emoji-data.ts') out.push({ name: join(dir, e.name).slice(SRC.length + 1).replaceAll('\\', '/'), text: readFileSync(join(dir, e.name), 'utf8') });
    }
  };
  walk(SRC);
  return out;
};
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
  en: 'English', es: 'Español', de: 'Deutsch', fr: 'Français', ru: 'Русский', uk: 'Українська', it: 'Italiano', 'pt-BR': 'Português',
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

    // a code that is not a language (an inherited name, junk) is ignored and cancels nothing
    const kept = rt.active.value;
    for (const junk of ['toString', 'constructor', '__proto__', 'xx', '', 'pt']) await assert.doesNotReject(rt.setLanguage(junk as never));
    assert.equal(rt.active.value, kept, 'a code that is not a language changes nothing');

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
    // Slavic and Polish need their own forms: every category a count can reach (the Keep values 2, 5, 10 for backup.keepNewest, 0 to 200 for the rest) is written out
    if (['ru', 'uk', 'pl'].includes(code)) {
      const counts = k === 'backup.keepNewest' ? [2, 5, 10] : Array.from({ length: 201 }, (_, n) => n);
      for (const form of new Set(counts.map((n) => rules.select(n)).filter((f) => f !== 'other'))) {
        assert.ok(Object.hasOwn(e, form) && typeof e[form as keyof Plural] === 'string', `${code} ${k}: no own "${form}" form`);
      }
    }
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
  assert.equal(t('phrase.tiles', {}), '{count} tiles', 'a plural without a count reads its other form and leaves the placeholder visible');
  assert.equal(t('phrase.tiles'), '{count} tiles');
  assert.equal(t('phrase.tiles', { count: '2' }), '2 tiles', 'a count that is text is not a number: other form');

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
  assert.equal(tMsg('msg.toString'), 'msg.toString', 'nor is a msg. name from it');
  assert.equal(tMsg('common.save'), 'common.save', 'only msg.* keys are translated: a page label key stored as text is shown as it is');
  assert.equal(tMsg(undefined as never), undefined, 'a thrown value without a message does not crash the handler');
  const quota = { used: '97 kB', total: '100 kB' };
  assert.equal(tMsg('msg.syncQuota', quota), t('msg.syncQuota', quota));
  assert.ok(tMsg('msg.syncQuota', quota).includes('97 kB') && tMsg('msg.syncQuota', quota).includes('100 kB'), 'the sizes come from the caller, in one unit text with the hint');
  assert.notEqual(tMsg('msg.syncQuota', quota), 'Too many tiles for browser sync (97 kB of 100 kB)');
  await setLanguage('en');
  assert.equal(tMsg('msg.syncQuota', { used: '97 KB', total: '100 KB' }), 'Too many tiles for browser sync (97 KB of 100 KB)');
}

// FR-28.10, FR-36: the worker strings
{
  assert.deepEqual(Object.keys(WORKER_STRINGS), [...LANGUAGES]);
  assert.deepEqual(WORKER_STRINGS.en, { ctxAddPage: 'Add page to Zemolu', defaultGroup: 'Home', groupFallback: 'Group', restoredGroup: 'Restored' });
  for (const code of LANGUAGES) {
    const w = WORKER_STRINGS[code];
    assert.deepEqual(Object.keys(w).sort(), ['ctxAddPage', 'defaultGroup', 'groupFallback', 'restoredGroup'], `${code}: worker keys`);
    for (const [k, v] of Object.entries(w)) {
      assert.ok(v.trim().length > 0, `${code} ${k}: empty`);
      assert.ok(!LONG_DASH.test(v), `${code} ${k}: em or en dash`);
    }
    if (!TRANSLITERATED_MENU.includes(code)) assert.ok(w.ctxAddPage.includes('Zemolu'), `${code}: the menu title keeps the brand`);
    if (code !== 'en') assert.notDeepEqual(w, WORKER_STRINGS.en, `${code}: worker strings are still English`);
  }
  for (const [k, v] of Object.entries(EN)) {
    assert.ok(k !== 'ctxAddPage' && k !== 'defaultGroup' && k !== 'groupFallback' && k !== 'restoredGroup', `en has a key for a worker string: ${k}`);
    assert.notEqual(v, WORKER_STRINGS.en.ctxAddPage, `en.${k} duplicates ctxAddPage`);
    assert.notEqual(v, WORKER_STRINGS.en.defaultGroup, `en.${k} duplicates defaultGroup`);
  }
}

// FR-19, FR-28.6: the manifest messages, 16 folders (pt_BR and pt_PT) and no others
{
  const want = ['en', 'es', 'de', 'fr', 'ru', 'uk', 'it', 'pt_BR', 'pt_PT', 'ja', 'zh_CN', 'hi', 'tr', 'pl', 'ko', 'id'];
  assert.deepEqual(readdirSync(LOCALES).sort(), [...want].sort(), '_locales holds exactly the 16 folders (pt_BR and pt_PT, no bare pt, no zh)');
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

// FR-24, FR-16: every stored or thrown text is a msg.* key; each renders in all 15 languages with its params filled
{
  const MSG_KEYS = Object.keys(EN).filter((k) => k.startsWith('msg.'));
  assert.ok(MSG_KEYS.includes('msg.driveSignInAgain'), 'the Drive sign-in sentence is a key');
  const PARAMS = { used: '97 KB', total: '100 KB', problem: 'tile 1: id is not text', folder: FOLDER_NAME };
  await setLanguage('en');
  const english = Object.fromEntries(MSG_KEYS.map((k) => [k, tMsg(k, PARAMS)]));
  for (const code of LANGUAGES) {
    await setLanguage(code);
    const digits = new Intl.NumberFormat(code);
    for (const key of MSG_KEYS) {
      const out = tMsg(key, PARAMS);
      assert.ok(out.trim().length > 0 && !/[{}]/.test(out), `${code} ${key}: unfilled placeholder in "${out}"`);
      if (code !== 'en') assert.notEqual(out, english[key], `${code} ${key}: still the English sentence`);
      for (const [name, value] of Object.entries(PARAMS)) {
        if (!(EN[key] as string).includes(`{${name}}`)) continue;
        assert.ok(out.includes(typeof value === 'number' ? digits.format(value) : value), `${code} ${key}: {${name}} is missing in "${out}"`);
      }
    }
    // tMsg shows any text that is not a key as written: the sentence 0.10.2 stored is turned into the key by migrateMeta (tests/run.ts), not here
    assert.equal(tMsg('Google needs you to sign in again.'), 'Google needs you to sign in again.', `${code}: old stored English prose is shown as written`);
    assert.equal(tMsg('User interaction required.'), 'User interaction required.', `${code}: a foreign text is shown as written`);
    assert.equal(tMsg(SIGN_IN_AGAIN), t('msg.driveSignInAgain'), `${code}: the sign-in sentence of the worker is the key of the table`);
  }
  await setLanguage('en');
  assert.equal(tMsg(SIGN_IN_AGAIN), 'Google needs you to sign in again.');
  // an error object as the page gets it: the message is the key, the params fill it
  const thrown = new MsgError('msg.importBadStructure', { problem: 'group 2: title is not text' });
  await setLanguage('ru');
  assert.ok(tMsg(thrown.message, thrown.params).includes('group 2: title is not text'), 'the English problem detail is carried into the Russian sentence');
  assert.ok(!tMsg(thrown.message, thrown.params).includes('{'), 'and nothing is left open');
  await setLanguage('en');

  // Every msg.* literal that source code stores or throws is a key of the table, and every key is used somewhere
  const sources = collectSources().filter((f) => !f.name.startsWith('i18n/') && !f.name.startsWith('dev/'));
  const used = new Set(sources.flatMap((f) => [...f.text.matchAll(/['"`](msg\.\w+)['"`]/g)].map((m) => m[1])));
  for (const key of used) assert.ok(key in EN, `${key} is used in source but missing in en.ts`);
  for (const key of MSG_KEYS) assert.ok(used.has(key), `${key} is in en.ts but no source file uses it`);
}

// FR-10, FR-14: exact plural texts of the two spec examples (Refresh previews for N tiles, N newest backups kept), n = 1, 2, 5, 11, 21, 22, 25
{
  const COUNTS = [1, 2, 5, 11, 21, 22, 25];
  const expected: Record<string, Record<string, string[]>> = {
    ru: {
      'confirm.refreshPreviews': COUNTS.map((n, i) => `Обновить превью для ${n} ${['плитки', 'плиток', 'плиток', 'плиток', 'плитки', 'плиток', 'плиток'][i]}? Каждый сайт ненадолго откроется в отдельном окне.`),
      'backup.keepNewest': ['Хранится 1 последняя копия.', 'Хранятся 2 последние копии.', 'Хранится 5 последних копий.', 'Хранится 11 последних копий.', 'Хранится 21 последняя копия.', 'Хранятся 22 последние копии.', 'Хранится 25 последних копий.'],
    },
    uk: {
      'confirm.refreshPreviews': COUNTS.map((n, i) => `Оновити прев’ю для ${n} ${['плитки', 'плиток', 'плиток', 'плиток', 'плитки', 'плиток', 'плиток'][i]}? Кожен сайт на мить відкриється в окремому вікні.`),
      'backup.keepNewest': ['Зберігається 1 остання копія.', 'Зберігаються 2 останні копії.', 'Зберігається 5 останніх копій.', 'Зберігається 11 останніх копій.', 'Зберігається 21 остання копія.', 'Зберігаються 22 останні копії.', 'Зберігається 25 останніх копій.'],
    },
    pl: {
      'confirm.refreshPreviews': COUNTS.map((n, i) => `Odświeżyć podglądy dla ${n} ${['kafelka', 'kafelków', 'kafelków', 'kafelków', 'kafelków', 'kafelków', 'kafelków'][i]}? Każda witryna na chwilę otworzy się we własnym oknie.`),
      'backup.keepNewest': ['Przechowywana jest 1 najnowsza kopia.', 'Przechowywane są 2 najnowsze kopie.', 'Przechowywanych jest 5 najnowszych kopii.', 'Przechowywanych jest 11 najnowszych kopii.', 'Przechowywanych jest 21 najnowszych kopii.', 'Przechowywane są 22 najnowsze kopie.', 'Przechowywanych jest 25 najnowszych kopii.'],
    },
  };
  for (const [code, keys] of Object.entries(expected)) {
    await setLanguage(code as Language);
    for (const [key, texts] of Object.entries(keys)) {
      assert.deepEqual(COUNTS.map((count) => t(key as never, { count })), texts, `${code} ${key}`);
    }
  }
  await setLanguage('en');
  assert.equal(t('confirm.refreshPreviews', { count: 1 }), 'Refresh previews for 1 tile? Each site opens for a moment in its own window.');
  assert.equal(t('confirm.refreshPreviews', { count: 2 }), 'Refresh previews for 2 tiles? Each site opens for a moment in its own window.');
  // ja, zh-CN and ko have one form: every count reads the same
  for (const code of ['ja', 'zh-CN', 'ko'] as const) {
    await setLanguage(code);
    assert.equal(t('phrase.tiles', { count: 1 }).replace('1', 'N'), t('phrase.tiles', { count: 2 }).replace('2', 'N'), `${code}: one form for every count`);
  }
  await setLanguage('en');
}

// FR-15, FR-17: no key of en.ts is left unused, and the homonyms (same English word, different control) are separate keys
{
  const all = collectSources().filter((f) => !f.name.startsWith('i18n/') && !f.name.startsWith('dev/')).map((f) => f.text).join(' ');
  const unused = Object.keys(EN).filter((k) => !['\'', '"', '`'].some((q) => all.includes(q + k + q)));
  assert.deepEqual(unused, [], 'keys of en.ts that no source file uses');
  const HOMONYMS = [
    ['tile.menuOpenNewTab', 'tiles.openInNewTab'], ['backup.exportLabel', 'backup.exportButton'], ['backup.importLabel', 'backup.importButton'],
    ['groupEditor.name', 'tiles.sortName'], ['settings.tabLook', 'tileEditor.look'],
  ];
  for (const keys of HOMONYMS) {
    assert.equal(new Set(keys).size, keys.length);
    for (const k of keys) assert.ok(k in EN, `${k} is a key of its own`);
  }
}

// FR-17, FR-28.9: no English text is left in JSX text, title, placeholder or aria-label outside the allow-list
{
  // Brand, author, dev hint and the example domain are not translated (Non-Goals); 'Promise' and 'new Promise' are generic type arguments the regex mistakes for JSX text. Text with code characters is code, not JSX text.
  const ALLOWED = new Set(['Alex Vakhovski', 'Set GOOGLE_CLIENT_ID in src/config.ts to enable cloud backup.', 'example.com', 'Promise', 'new Promise']);
  const found: string[] = [];
  for (const f of collectSources().filter((x) => x.name.endsWith('.tsx') && !x.name.startsWith('dev/'))) {
    for (const m of f.text.matchAll(/>([^<>{}]*[A-Za-z][^<>{}]*)</g)) {
      const text = m[1].trim();
      if (!/[=|&;+'"`()]/.test(text) && !ALLOWED.has(text)) found.push(`${f.name}: text "${text}"`);
    }
    for (const m of f.text.matchAll(/\b(title|placeholder|aria-label|alt)=(?:"([^"]*)"|'([^']*)')/g)) {
      const value = (m[2] ?? m[3]).trim();
      if (value && !ALLOWED.has(value)) found.push(`${f.name}: ${m[1]}="${value}"`);
    }
  }
  assert.deepEqual(found, [], 'untranslated literal in a page component');
}

// FR-18: dates, sizes, numbers and sorting use the browser's regional tag while the browser language is the one on screen, the table code otherwise
{
  let ui: unknown = 'en-GB';
  (globalThis as any).chrome = { i18n: { getUILanguage: () => ui } };
  try {
    await setLanguage('en');
    assert.equal(formatLocale(), 'en-GB', 'English page on an en-GB browser');
    ui = 'en-US';
    assert.equal(formatLocale(), 'en-US');
    ui = 'de-CH';
    assert.equal(formatLocale(), 'en', 'English chosen on a German browser: no German region');
    for (const odd of ['sv', 'sv-SE', 'ar', 'ar-EG', '']) {
      ui = odd;
      assert.equal(formatLocale(), 'en', `English table on a browser language of ${JSON.stringify(odd)}: the table code, never the foreign tag`);
    }
    ui = 'en_GB';
    assert.equal(formatLocale(), 'en-GB', 'an underscore tag is normalised');
    ui = 'de-CH';
    await setLanguage('de');
    assert.equal(formatLocale(), 'de-CH', 'German page on a de-CH browser');
    assert.equal(t('phrase.tiles', { count: 1234 }).split(' ')[0], new Intl.NumberFormat('de-CH').format(1234), 'a number param follows the regional tag');
    assert.notEqual(new Intl.NumberFormat('de-CH').format(1234), new Intl.NumberFormat('de').format(1234), 'the two tags really differ here');
    ui = 'pt-PT';
    await setLanguage('pt-BR');
    assert.equal(formatLocale(), 'pt-PT', 'auto resolves pt-PT to pt-BR, so the browser tag is kept');
    await setLanguage('ja');
    assert.equal(formatLocale(), 'ja', 'Japanese chosen on a pt-PT browser: the table code');
    for (const odd of [undefined, 5, '']) {
      ui = odd;
      assert.equal(formatLocale(), 'ja', `a browser language of ${JSON.stringify(odd)} falls back to the table code`);
    }
    delete (globalThis as any).chrome;
    assert.equal(formatLocale(), 'ja', 'no chrome object (Node): the table code');
    // plural rules stay on the table code, not on the regional tag
    ui = 'de-CH';
    (globalThis as any).chrome = { i18n: { getUILanguage: () => ui } };
    await setLanguage('de');
    assert.equal(t('phrase.tiles', { count: 1 }), (de['phrase.tiles'] as Plural).one!.replace('{count}', '1'));
  } finally {
    delete (globalThis as any).chrome;
    await setLanguage('en');
  }
}

// One notion of the page language: the menu name, the empty-grid sentence and the import default names read the setting (wantedLang), never the table on screen
{
  const read = (file: string) => readFileSync(join(SRC, file), 'utf8');
  assert.ok(read('views/Grid.tsx').includes('WORKER_STRINGS[wantedLang.value].ctxAddPage'), 'the empty-grid menu name follows the setting');
  assert.ok(read('actions.ts').includes('WORKER_STRINGS[wantedLang.value]'), 'applyImport names groups in the setting language');
  for (const f of collectSources()) assert.ok(!f.text.includes('WORKER_STRINGS[lang.value]'), `${f.name}: WORKER_STRINGS is indexed by the setting language, not by the table on screen`);
}

// The first group and the nameless group of an import come from WORKER_STRINGS, so en.ts has no key of its own for them; the page reads every stored state through normalizeStored
{
  assert.ok(!('import.defaultGroup' in EN), 'import.defaultGroup is gone from en.ts');
  for (const code of NON_EN) assert.ok(!('import.defaultGroup' in TABLES[code]), `${code}: import.defaultGroup is gone`);
  const sources = Object.fromEntries(collectSources().map((f) => [f.name, f.text]));
  assert.ok(sources['actions.ts'].includes('groupFallback') && !sources['actions.ts'].includes('import.defaultGroup'), 'applyImport uses WORKER_STRINGS.groupFallback');
  for (const name of ['state.ts', 'sync.ts']) assert.ok(!sources[name].includes('normalizeState('), `${name} names a first group through store.normalizeStored`);
}

// FR-17: the generated emoji data never points past the category names of the emoji picker
{
  const names = readFileSync(join(SRC, 'ui', 'EmojiPicker.tsx'), 'utf8').match(/CATEGORIES: Key\[\] = \[([^\]]*)\]/)?.[1].match(/'emoji\.cat\d+'/g) ?? [];
  assert.ok(names.length > 0, 'EmojiPicker.tsx lists its categories');
  const highest = Math.max(...EMOJI_DATA.split('\n').map((line) => Number(line[0])));
  assert.ok(highest < names.length, `the highest emoji group is ${highest} but the picker names ${names.length} categories`);
  for (const k of names) assert.ok(k.slice(1, -1) in EN, `${k} is a key of en.ts`);
}

console.log('i18n tests passed');
