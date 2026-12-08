// node tests/dist.ts - run after `npm run build`: one chunk per language, no table in the page bundle or the worker, nothing loaded from the network
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { LANGUAGES, type Language } from '../src/format.ts';
import { de } from '../src/i18n/de.ts';
import { en } from '../src/i18n/en.ts';
import { es } from '../src/i18n/es.ts';
import { fr } from '../src/i18n/fr.ts';
import { hi } from '../src/i18n/hi.ts';
import { id } from '../src/i18n/id.ts';
import { it } from '../src/i18n/it.ts';
import { ja } from '../src/i18n/ja.ts';
import { ko } from '../src/i18n/ko.ts';
import { pl } from '../src/i18n/pl.ts';
import { ptBR } from '../src/i18n/pt-BR.ts';
import { ru } from '../src/i18n/ru.ts';
import { tr } from '../src/i18n/tr.ts';
import { uk } from '../src/i18n/uk.ts';
import { zhCN } from '../src/i18n/zh-CN.ts';

const DIST = join(import.meta.dirname, '..', 'dist');
if (!existsSync(join(DIST, 'newtab.html'))) {
  console.log('skipped: no dist');
  process.exit(0);
}

// One long plain-text piece of the same key in every language: unique per language and safe from quote escaping in minified output.
const PROBE_KEY = 'confirm.resetSettings';
const TABLES: Record<Language, Record<string, unknown>> = { en, es, de, fr, ru, uk, it, 'pt-BR': ptBR, ja, 'zh-CN': zhCN, hi, tr, pl, ko, id };
const probe = (code: Language): string => {
  const text = TABLES[code][PROBE_KEY];
  assert.equal(typeof text, 'string');
  return (text as string).split(/['"`\\{}]/).reduce((best, piece) => (piece.length > best.length ? piece : best), '');
};
const PROBES = Object.fromEntries(LANGUAGES.map((code) => [code, probe(code)])) as Record<Language, string>;
for (const code of LANGUAGES) {
  assert.ok(PROBES[code].length >= 3, `${code}: the probe is too short`);
  for (const other of LANGUAGES) if (other !== code) assert.ok(!PROBES[other].includes(PROBES[code]), `the probes of ${code} and ${other} overlap`);
}

const ASSETS = join(DIST, 'assets');
// Minified output may write non-ASCII characters as \uXXXX or \xXX escapes
const read = (path: string) =>
  readFileSync(path, 'utf8').replace(/\\u([0-9a-fA-F]{4})|\\x([0-9a-fA-F]{2})/g, (_, u: string | undefined, x: string | undefined) => String.fromCharCode(parseInt((u ?? x)!, 16)));
const assets = readdirSync(ASSETS).filter((f) => f.endsWith('.js'));
const text = new Map(assets.map((f) => [f, read(join(ASSETS, f))]));
const NON_EN = LANGUAGES.filter((c): c is Exclude<Language, 'en'> => c !== 'en');

// FR-35.7: 14 language chunks, each with exactly one language
{
  const chunkOf = new Map<Language, string>();
  for (const code of NON_EN) {
    const hits = assets.filter((f) => text.get(f)!.includes(PROBES[code]));
    assert.equal(hits.length, 1, `${code}: its text must be in exactly one chunk, found ${JSON.stringify(hits)}`);
    chunkOf.set(code, hits[0]);
  }
  assert.equal(new Set(chunkOf.values()).size, 14, 'every language has its own chunk');
  for (const [code, file] of chunkOf) {
    assert.ok(file.startsWith(`${code}-`), `${code}: the chunk is named after its language (${file})`);
    for (const other of LANGUAGES) if (other !== code) assert.ok(!text.get(file)!.includes(PROBES[other]), `${file} must not hold the ${other} text`);
  }
}

// The page bundle holds English only, the worker graph no table at all
const html = readFileSync(join(DIST, 'newtab.html'), 'utf8');
const mainFile = /src="\/assets\/([^"]+\.js)"/.exec(html)?.[1];
assert.ok(mainFile && text.has(mainFile), 'newtab.html names its main chunk');
{
  const main = text.get(mainFile)!;
  assert.ok(main.includes(PROBES.en), 'the main chunk holds the English text');
  for (const code of NON_EN) assert.ok(!main.includes(PROBES[code]), `the main chunk must not hold the ${code} text`);
}
{
  const graph = new Map<string, string>();
  const visit = (path: string, name: string) => {
    if (graph.has(name)) return;
    const body = read(path);
    graph.set(name, body);
    for (const m of body.matchAll(/(?:from|import)\s*["']\.\/assets\/([^"']+\.js)["']/g)) visit(join(ASSETS, m[1]), m[1]);
  };
  visit(join(DIST, 'background.js'), 'background.js');
  for (const [name, body] of graph) {
    for (const code of LANGUAGES) assert.ok(!body.includes(PROBES[code]), `${name} is in the worker graph and must not hold the ${code} page text`);
  }
}

// FR-35.5: nothing is fetched from the network, nothing new is exposed by the manifest
for (const f of [...assets, 'background.js']) {
  const body = f === 'background.js' ? read(join(DIST, f)) : text.get(f)!;
  assert.ok(!/\bimport\(\s*[`'"]https?:/.test(body), `${f} imports a remote module`);
  assert.ok(!/\bfetch\(\s*[`'"]https?:[^`'"]*\.(js|ts|mjs)\b/.test(body), `${f} fetches remote code`);
}
{
  const manifest = JSON.parse(readFileSync(join(DIST, 'manifest.json'), 'utf8')) as Record<string, unknown>;
  assert.equal(manifest.web_accessible_resources, undefined, 'no web_accessible_resources');
  assert.equal(manifest.content_security_policy, undefined, 'no content_security_policy');
}

console.log('dist tests passed');
