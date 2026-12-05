// Writes full HTML for every page into dist/, with the schema.org JSON-LD, so crawlers
// and LLM readers get the content without running JavaScript.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

const site = 'https://zemolu.alexwaha.com/';
const dist = new URL('../dist/', import.meta.url);
const { render, jsonLd } = await import(new URL('../dist-ssr/entry-server.js', import.meta.url).href);
const template = readFileSync(new URL('index.html', dist), 'utf8');
const ld = (data) => `<script type="application/ld+json">${JSON.stringify(data)}</script>`;

function page(file, html) {
  if (html.includes('<!--app-->') || html.includes('<!--jsonld-->')) throw new Error(file + ': placeholders not replaced');
  const out = new URL(file, dist);
  mkdirSync(new URL('.', out), { recursive: true });
  writeFileSync(out, html);
  console.log('prerendered dist/' + file);
}

page('index.html', template.replace('<!--app-->', render('home')).replace('<!--jsonld-->', ld(jsonLd())));

const privacyUrl = site + 'privacy/';
const privacyTitle = 'Privacy policy | Zemolu';
const privacyDesc = 'Zemolu has no servers and collects nothing. What the extension stores, where, and how Google Drive backup works.';
page(
  'privacy/index.html',
  template
    .replace(/<title>[^<]*<\/title>/, `<title>${privacyTitle}</title>`)
    .replace(/(<meta name="description" content=")[^"]*/, `$1${privacyDesc}`)
    .replace(/(<link rel="canonical" href=")[^"]*/, `$1${privacyUrl}`)
    .replace(/(<meta property="og:url" content=")[^"]*/, `$1${privacyUrl}`)
    .replace(/(<meta property="og:title" content=")[^"]*/, `$1${privacyTitle}`)
    .replace(/(<meta property="og:description" content=")[^"]*/, `$1${privacyDesc}`)
    .replace('<!--app-->', render('privacy'))
    .replace(
      '<!--jsonld-->',
      ld({
        '@context': 'https://schema.org',
        '@type': 'WebPage',
        '@id': privacyUrl,
        url: privacyUrl,
        name: privacyTitle,
        description: privacyDesc,
        inLanguage: 'en',
        isPartOf: { '@id': site + '#website' },
        about: { '@id': site + '#app' },
      }),
    ),
);

rmSync(new URL('../dist-ssr/', import.meta.url), { recursive: true, force: true });
