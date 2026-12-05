// node tests/run.ts [path-to-real-speed-dial-2-export.json]
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  buildBackup, chunksSize, compactForSync, DARK_THEMES, emptyState, fromSpeedDial2, isInterstitial, LIGHT_THEMES, normalizeState, parseImport, planRotation, SYNC_QUOTA, toChunks, urlMatches,
} from '../src/format.ts';

const sd2 = {
  groups: [
    { id: 10, title: 'Job Seek', position: 2 },
    { id: 2, title: 'Work', position: 1 },
    { id: 16, title: 'Hawk Ridge', position: 99 },
  ],
  dials: [
    { id: 3, idgroup: 0, position: 1, title: 'Google', url: 'https://www.google.com', thumbnail: 'https://cdn.example.com/g.png', visits: 5 },
    { id: 4, idgroup: 0, position: 2, title: 'Dead', url: 'https://dead.example', thumbnail: 'http://i.imgur.com/x.png' },
    { id: 5, idgroup: 0, position: 3, title: 'Clearbit', url: 'https://cb.example', thumbnail: 'https://logo.clearbit.com/cb.example' },
    { id: 1, idgroup: 0, position: 0, title: 'Facebook', url: 'https://www.facebook.com', ts_created: 1496399407 },
    { id: 7, idgroup: 2, position: 999, title: ' ', url: 'https://github.com/' },
    { id: 8, idgroup: 2, position: 999, title: 'Trello', url: 'http://trello.com', thumbnail: '' },
    { id: 9, idgroup: 99, position: 0, title: 'Orphan', url: 'https://orphan.example' },
    { id: 10, idgroup: 16, position: 0, title: 'No url', url: '' },
  ],
  preferences: { columns: 4, spacing: 16, defaultGroupName: 'Home', bookmarks: { showTitle: 1, alignTitle: 'center', borderRadius: 'small', shadow: 'none' } },
};

// Speed Dial 2 import
{
  const s = fromSpeedDial2(sd2);
  assert.deepEqual(s.groups.map((g) => g.title), ['Home', 'Work', 'Job Seek', 'Hawk Ridge']);
  const byGroup = (t: string) => s.dials.filter((d) => d.groupId === s.groups.find((g) => g.title === t)!.id).map((d) => d.title);
  const dial = (title: string) => s.dials.find((d) => d.title === title)!;
  assert.deepEqual(byGroup('Home'), ['Facebook', 'Orphan', 'Google', 'Dead', 'Clearbit'], 'order by position then id, orphan falls back to first group');
  assert.deepEqual(byGroup('Work'), ['github.com', 'Trello'], 'empty title becomes host, ties keep id order');
  assert.equal(s.dials.length, 7, 'dial without url dropped');
  assert.equal(dial('Google').image, 'https://cdn.example.com/g.png');
  assert.equal(dial('Dead').image, undefined, 'imgur thumbnails dropped');
  assert.equal(dial('Clearbit').image, undefined, 'clearbit thumbnails dropped');
  assert.equal(dial('Trello').image, undefined);
  assert.equal(dial('Facebook').createdAt, 1496399407000);
  assert.equal(s.settings.columns, 4);
  assert.equal(s.settings.gap, 16);
  assert.equal(s.settings.radius, 8);
  assert.equal(s.settings.shadow, false);
  assert.equal(s.settings.lastGroup, s.groups[0].id);
  assert.equal(new Set(s.dials.map((d) => d.id)).size, s.dials.length, 'unique ids');
}

// Group 0 present in the export stays first
{
  const s = fromSpeedDial2({ ...sd2, groups: [...sd2.groups, { id: 0, title: 'Start', position: 50 }] });
  assert.equal(s.groups[0].title, 'Start');
}

// parseImport: own format round trip, SD2 detection, garbage
{
  const state = emptyState();
  const own = parseImport(JSON.parse(JSON.stringify(buildBackup(state))));
  assert.deepEqual(own.state.groups, state.groups);
  assert.deepEqual(own.thumbs, {}, 'backup carries no images');
  assert.equal(parseImport({ app: 'zemolu', state, thumbs: { a: 'data:x' } }).thumbs.a, 'data:x', 'old backups still restore images');
  assert.equal(parseImport(sd2).state.groups.length, 4);
  assert.throws(() => parseImport({ hello: 1 }), /Unknown file format/);
  assert.equal(normalizeState(null).groups.length, 1);
  assert.equal(normalizeState({ groups: [{ id: 'g', title: 'G' }], settings: { columns: 7 } }).settings.gap, 20, 'defaults merged');
}

// Rotation: keep 2 newest, but keep everything if the new backup lost more than half of the dials
{
  const f = (id: string, dials: number) => ({ id, dials });
  assert.deepEqual(planRotation([f('n', 80)]), { remove: [], suspicious: false });
  assert.deepEqual(planRotation([f('n', 80), f('a', 80)]).remove, []);
  assert.deepEqual(planRotation([f('n', 80), f('a', 80), f('b', 70), f('c', 60)]).remove.map((x) => x.id), ['b', 'c']);
  assert.deepEqual(planRotation([f('n', 3), f('a', 80), f('b', 70)]), { remove: [], suspicious: true });
  assert.deepEqual(planRotation([f('n', 40), f('a', 80), f('b', 70)]).remove.map((x) => x.id), ['b'], 'exactly half is fine');
}

// URL matching for previews
{
  assert.ok(urlMatches('https://github.com', 'https://github.com/'));
  assert.ok(urlMatches('https://www.github.com/', 'https://github.com'));
  assert.ok(!urlMatches('https://github.com', 'https://github.com/AlexWaha'));
  assert.ok(urlMatches('https://github.com', 'https://github.com/AlexWaha', true));
  assert.ok(urlMatches('https://a.com/x/', 'https://a.com/x?y=1#z'));
  assert.ok(!urlMatches('https://a.com/x', 'https://a.com/y', true));
  assert.ok(!urlMatches('https://a.com', 'https://b.com', true));
  assert.ok(!urlMatches('not a url', 'https://a.com'));
}

// Browser sync: compact form drops heavy and per-device fields, chunks reassemble exactly and fit quotas
{
  const state = fromSpeedDial2(sd2);
  state.dials[0].image = 'data:image/jpeg;base64,' + 'A'.repeat(5000);
  state.dials[0].thumb = 'custom';
  state.dials[1].thumb = 'capture';
  state.dials[1].thumbAt = 123;
  const c = compactForSync(state);
  assert.equal(c.settings.lastGroup, undefined);
  assert.equal(c.dials[0].image, undefined, 'data URLs are not synced');
  assert.equal(c.dials[0].thumb, undefined, 'custom flag without a syncable image is dropped');
  assert.equal(c.dials[1].thumb, undefined);
  assert.equal('thumbAt' in c.dials[1], false);

  const big = JSON.stringify({ text: 'quote " backslash \\ юникод 😀 '.repeat(3000) });
  const chunks = toChunks(big);
  assert.equal(chunks.join(''), big);
  assert.ok(chunks.length > 1);
  for (const [i, ch] of chunks.entries()) {
    assert.ok(('sd:' + i).length + new TextEncoder().encode(JSON.stringify(ch)).length <= 8192, 'chunk fits one item in UTF-8 bytes');
  }
  assert.equal(chunksSize(toChunks('abc')), 'sd:0'.length + 5);
}

// 0.1.0 default background colors migrate to the 0.2.0 palette, custom ones stay
{
  const g = [{ id: 'g', title: 'Home' }];
  // up to 0.5.x: one background color per theme; only a color the user picked becomes a custom theme
  const old = normalizeState({ groups: g, settings: { bgColorLight: '#eef1f5', bgColorDark: '#10243a' } as any }).settings;
  assert.equal(old.lightTheme, 'zemolu');
  assert.equal(old.darkTheme, 'zemolu');
  assert.ok(!('bgColorLight' in old));
  const picked = normalizeState({ groups: g, settings: { bgColorDark: '#123456' } as any }).settings;
  assert.equal(picked.darkTheme, 'custom');
  assert.equal(picked.customDark.bg, '#123456');
  assert.equal(picked.customDark.accent, DARK_THEMES.zemolu.accent);
  // editing the custom theme must not change the preset it started from
  old.customLight.bg = '#000000';
  assert.equal(LIGHT_THEMES.zemolu.bg, '#e9eef3');
}

// 0.3.0 px max width becomes the % default; emoji tiles sync with their emoji
{
  const g = [{ id: 'g', title: 'Home' }];
  assert.equal(normalizeState({ groups: g, settings: { maxWidth: 1400 } }).settings.maxWidth, 80);
  assert.equal(normalizeState({ groups: g, settings: { maxWidth: 65 } }).settings.maxWidth, 65);
  const st = normalizeState({ groups: g, dials: [{ id: 'd', groupId: 'g', title: 'x', url: 'https://x.example', thumb: 'emoji', emoji: '🚀', visits: 0, createdAt: 1 }] });
  const c = compactForSync(st);
  assert.equal(c.dials[0].thumb, 'emoji');
  assert.equal(c.dials[0].emoji, '🚀');
  assert.equal(compactForSync(normalizeState({ groups: [{ id: 'g', title: 'G', emoji: '🏠' }] })).groups[0].emoji, '🏠');
}

// 0.5.1 navPosition held the alignment too
{
  const g = [{ id: 'g', title: 'Home' }];
  const nav = (settings: object) => {
    const s = normalizeState({ groups: g, settings: settings as any }).settings;
    return s.navPosition + '/' + s.navAlign;
  };
  assert.equal(nav({ navPosition: 'left' }), 'top/left');
  assert.equal(nav({ navPosition: 'center' }), 'top/center');
  assert.equal(nav({ navPosition: 'bottom' }), 'bottom/center');
  assert.equal(nav({ navPosition: 'bottom', navAlign: 'right' }), 'bottom/right');
  assert.equal(nav({}), 'top/left');
}

// Bot-check pages are never captured
{
  assert.ok(isInterstitial('Just a moment...', 'https://site.com/'));
  assert.ok(isInterstitial('Attention Required! | Cloudflare', 'https://site.com/'));
  assert.ok(isInterstitial('Checking your browser before accessing site.com', 'https://site.com/'));
  assert.ok(isInterstitial('DDoS-Guard', 'https://site.com/'));
  assert.ok(isInterstitial('site.com', 'https://site.com/cdn-cgi/challenge-platform/h/b/orchestrate'));
  assert.ok(!isInterstitial('GitHub', 'https://github.com/'));
  assert.ok(!isInterstitial(undefined, undefined));
  // other spellings and URL-only detection
  assert.ok(isInterstitial('JUST A MOMENT...', 'https://site.com/'));
  assert.ok(isInterstitial('Checking if the site connection is secure', 'https://site.com/'));
  assert.ok(isInterstitial('site.com', 'https://site.com/cdn-cgi/l/chk_captcha'));
  assert.ok(isInterstitial('site.com', 'https://site.com/.well-known/ddos-guard/js-challenge/index.html'));
  assert.ok(isInterstitial('Just a moment…', 'https://site.com/'));
  // ordinary pages, including other cdn-cgi paths, are not bot checks
  assert.ok(!isInterstitial('Just a moment of silence', 'https://peace.example/'));
  assert.ok(!isInterstitial('The attention required for focus | Blog', 'https://blog.example/'));
  assert.ok(!isInterstitial('DDoS-Guard - protection for your site', 'https://ddos-guard.net/'));
  assert.ok(!isInterstitial('', ''));
  assert.ok(!isInterstitial('Cloudflare', 'https://www.cloudflare.com/'));
  assert.ok(!isInterstitial('site.com', 'https://site.com/cdn-cgi/trace'));
}

// Optional smoke test with a real export
if (process.argv[2]) {
  const real = JSON.parse(readFileSync(process.argv[2], 'utf8'));
  const s = parseImport(real).state;
  assert.equal(s.dials.length, real.dials.filter((d: { url?: string }) => d.url).length);
  const size = chunksSize(toChunks(JSON.stringify(compactForSync(s))));
  assert.ok(size < SYNC_QUOTA * 0.9, 'real board fits browser sync');
  console.log(`real export: ${s.groups.length} groups, ${s.dials.length} dials, sync size ${(size / 1024).toFixed(1)} KB`);
}

console.log('all tests passed');
