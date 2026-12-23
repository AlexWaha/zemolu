// node tests/run.ts [path-to-real-speed-dial-2-export.json]
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  addPageGroup, addPageMenu, adoptPreview, applyLook, buildBackup, byName, chunksSize, columnsOf, compactForSync, DARK_THEMES, DEFAULT_SETTINGS, type Dial, emptyState, fromSpeedDial2, gapOf, isBackupDue, isInterstitial, LIGHT_THEMES, maskEmail, moveIn, type MsgError, normalizeState, older, onColor, pageMetaPatch, parseImport, planRotation, presetOf, refusalRewrite, schemeChange, serializeBackup, shouldClearNeedsAuth, shownOrder, STYLE_RADIUS, STYLE_SCHEME, styleChange, STYLES, type State, SYNC_QUOTA, toChunks, toManualOrder, urlMatches,
} from '../src/format.ts';
import { REFUSALS, SIGN_IN_AGAIN } from '../src/drive.ts';
import { resolveLang, WORKER_STRINGS } from '../src/i18n/lang.ts';

const badStructure = (e: Error) => e.message === 'msg.importBadStructure';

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
  assert.equal(parseImport(sd2).state.settings.language, 'auto', 'a Speed Dial 2 file on an automatic board stays automatic');
  assert.equal(parseImport(sd2, 'Home', 'Group', 'ja').state.settings.language, 'ja', 'a Speed Dial 2 file has no language: the one chosen now is kept');
  assert.equal(parseImport({ app: 'zemolu', state: { ...state, settings: { ...state.settings, language: 'de' } } }, 'Home', 'Group', 'ja').state.settings.language, 'de', 'a Zemolu file brings its own language');
  assert.throws(() => parseImport({ hello: 1 }), (e: Error) => e.message === 'msg.importUnknownFormat', 'our own error is a key the page translates');
  assert.equal(normalizeState(null).groups.length, 1);
  assert.equal(normalizeState({ groups: [{ id: 'g', title: 'G' }], settings: { columns: 7 } }).settings.gap, 20, 'defaults merged');
}

// serializeBackup: the text that gets uploaded is read back like an import; a board that does not survive is refused
{
  const state = emptyState();
  state.dials.push({ id: 'd1', groupId: state.groups[0].id, title: 'A', url: 'https://a.example', visits: 0, createdAt: 1 });
  const back = parseImport(JSON.parse(serializeBackup(state))).state;
  assert.equal(back.dials.length, 1, 'a valid board is serialized whole');
  assert.equal(back.groups.length, 1);
  assert.throws(() => serializeBackup({ ...state, groups: [] }), badStructure, 'no groups');
  assert.throws(() => serializeBackup({ ...state, dials: {} as never }), badStructure, 'dials are not a list');
  assert.throws(() => serializeBackup({ ...state, dials: [{ ...state.dials[0], id: 5 as never }] }), badStructure, 'a tile id is not a string');
  assert.throws(() => serializeBackup({ ...state, dials: [{ ...state.dials[0], url: undefined as never }] }), badStructure, 'a tile url is missing');
  assert.throws(() => serializeBackup({ ...state, groups: [{ id: 7 as never, title: 'G' }] }), badStructure, 'a group id is not a string');
}

// serializeBackup: a rich board passes (regression guard against a check that is too strict)
{
  const state = emptyState();
  const [home] = state.groups;
  const empty = { id: 'g-empty', title: 'Nothing here' };
  const styled = { id: 'g-styled', title: 'Styled', emoji: '🎮', theme: 'custom', palette: { ...LIGHT_THEMES.zemolu, accent: '#ff0066' }, bgImageUrl: 'https://img.example/bg.jpg' };
  state.groups.push(empty, styled);
  const base = { visits: 0, createdAt: 1 };
  state.dials.push(
    { ...base, id: 'd1', groupId: home.id, title: 'Auto', url: 'https://a.example' },
    { ...base, id: 'd2', groupId: styled.id, title: 'Emoji', url: 'https://b.example', thumb: 'emoji', emoji: '🔥' },
    { ...base, id: 'd3', groupId: styled.id, title: 'Icon', url: 'https://c.example', thumb: 'icon' },
    { ...base, id: 'd4', groupId: home.id, title: 'Custom', url: 'https://d.example', thumb: 'custom', image: 'https://img.example/d.png' },
    { ...base, id: 'd5', groupId: 'missing-group', title: 'Orphan', url: 'https://e.example', thumb: 'capture', thumbAt: 5 },
  );
  // the backup reads the board through normalizeState, which has given the orphan a group by then
  const back = parseImport(JSON.parse(serializeBackup(normalizeState(state)))).state;
  assert.equal(back.groups.length, 4, 'empty and styled groups survive, plus the one for the orphan');
  assert.equal(back.dials.length, 5, 'every tile kind survives, an orphan does not block the backup');
}

// Tiles whose group was lost (a tab reorder in 0.10.0 to 0.11.3 deleted the groups under "more") come back in one group
{
  const tile = (id: string, groupId?: unknown) => ({ id, groupId, title: id, url: `https://${id}.example`, visits: 0, createdAt: 1 }) as Dial;
  const ids = (s: State, groupId: string) => s.dials.filter((d) => d.groupId === groupId).map((d) => d.id).join();
  const groups = [{ id: 'g', title: 'G' }];
  const raw = { groups, dials: [tile('a', 'lost1'), tile('b', 'g'), tile('c', 'lost2'), tile('d', 'lost3'), tile('e', 'lost1')] };
  const once = normalizeState(raw, 'Home', 'Back');
  assert.deepEqual(once.groups, [...groups, { id: 'restored', title: 'Back' }], 'one group, at the end');
  assert.equal(ids(once, 'restored'), 'a,c,d,e', 'all of them, in their stored order');
  assert.equal(ids(once, 'g'), 'b');
  assert.equal(raw.dials[0].groupId, 'lost1', 'the input is not changed');
  assert.deepEqual(normalizeState(once, 'Home', 'Other'), once, 'running it again changes nothing');
  assert.deepEqual(normalizeState(raw, 'Home', 'Back'), once, 'the same result every time');
  assert.equal(normalizeState(raw).groups[1].title, 'Restored', 'no argument: Restored');

  const joined = normalizeState({ groups: [{ id: 'restored', title: 'Mine' }, ...groups], dials: [tile('a', 'restored'), tile('b', 'lost')] });
  assert.deepEqual(joined.groups.map((x) => x.title), ['Mine', 'G'], 'an existing group keeps its place and name');
  assert.equal(ids(joined, 'restored'), 'a,b');

  assert.deepEqual(normalizeState({ groups, dials: [tile('a', 'g')] }).groups, groups, 'no orphans, no group');
  assert.equal(ids(normalizeState({ groups, dials: [tile('a'), tile('b', 7)] }), 'restored'), 'a,b', 'a missing or non-text groupId is lost too');
  assert.equal(normalizeState({ groups, dials: [null as never] }).groups.length, 1, 'a junk entry is left to the structure check');

  const imported = parseImport({ app: 'zemolu', state: raw }, 'Home', 'Group', 'auto', 'Wieder');
  assert.equal(imported.state.groups[1].title, 'Wieder', 'parseImport passes the name on (a 0.11.3 backup with orphans)');
}

// The structure check of a backup names the tile or group and the field that is wrong, in English, as the parameter of msg.importBadStructure
{
  const problemOf = (state: unknown): string => {
    try {
      serializeBackup(state as State);
    } catch (e) {
      assert.equal((e as Error).message, 'msg.importBadStructure');
      return String((e as MsgError).params!.problem);
    }
    return assert.fail('serializeBackup accepted a board that does not survive');
  };
  const bad = emptyState();
  bad.dials.push({ id: 5, groupId: bad.groups[0].id, title: 'Shop', url: 'https://a.test', visits: 0, createdAt: 0 } as any);
  assert.match(problemOf(bad), /tile 1: id is not text/);
  const noUrl = emptyState();
  noUrl.dials.push({ id: 'd1', groupId: noUrl.groups[0].id, title: 'Docs', url: 7, visits: 0, createdAt: 0 } as any);
  assert.match(problemOf(noUrl), /tile 1 \(id d1\): url is not text/);
  // Groups and tiles are checked separately, so both problems are reported; titles never appear in the message
  const both = emptyState();
  both.groups = [];
  both.dials.push({ id: 'd1', groupId: 'x', title: 'Secret bank', url: 7, visits: 0, createdAt: 0 } as any);
  assert.match(problemOf(both), /group count changed \(0 -> 1\); tile count changed \(1 -> 0\)/);
  assert.doesNotMatch(problemOf(both), /Secret/);
  const badGroup = emptyState();
  (badGroup.groups[0] as any).id = 9;
  assert.match(problemOf(badGroup), /group 1: id is not text/);

  // At most five problems are listed, then how many more there are
  const many = emptyState();
  for (let i = 0; i < 7; i++) many.dials.push({ id: i as never, groupId: many.groups[0].id, title: 'T' + i, url: 'https://a.test', visits: 0, createdAt: 0 });
  assert.match(problemOf(many), /tile 5: id is not text; and 2 more$/, 'five shown, two more counted');
  assert.doesNotMatch(problemOf(many), /tile 6/);
  const five = emptyState();
  for (let i = 0; i < 5; i++) five.dials.push({ id: i as never, groupId: five.groups[0].id, title: 'T' + i, url: 'https://a.test', visits: 0, createdAt: 0 });
  assert.match(problemOf(five), /tile 5: id is not text$/, 'exactly five: no "more"');
}

// 0.10.0 changed what needsAuth means: only an update from an older version resets it
{
  assert.equal(shouldClearNeedsAuth('0.9.5'), true, '0.9.5 set it for every failure');
  assert.equal(shouldClearNeedsAuth('0.9.9'), true);
  assert.equal(shouldClearNeedsAuth('0.10.0'), false, 'a later update keeps a real "sign-in expired"');
  assert.equal(shouldClearNeedsAuth('0.10.1'), false);
  assert.equal(shouldClearNeedsAuth('1.0.0'), false);
  assert.equal(shouldClearNeedsAuth(undefined), false, 'no previous version known');
  assert.equal(older('0.9.5', '0.10.0'), true, 'compared as numbers, not text');
}

// 0.10.2 shows a refusal as a sentence: an older message is rewritten once, on update only
{
  const SENTENCE = SIGN_IN_AGAIN;
  const rewrite = (version: string | undefined, meta: { needsAuth?: boolean; error?: string | null }) => refusalRewrite(version, meta, SENTENCE, REFUSALS);
  assert.equal(rewrite('0.10.1', { needsAuth: true, error: 'interaction_required' }), SENTENCE, 'raw Google code');
  assert.equal(rewrite('0.10.0', { needsAuth: true, error: 'access_denied' }), SENTENCE);
  assert.equal(rewrite('0.10.1', { needsAuth: true, error: 'User interaction required.' }), SENTENCE, "Chrome's text");
  assert.equal(rewrite('0.10.1', { needsAuth: true, error: 'Google Drive refused the sign-in (401)' }), SENTENCE, 'old 401 text');
  assert.equal(rewrite('0.10.2', { needsAuth: true, error: 'interaction_required' }), undefined, 'already 0.10.2');
  assert.equal(rewrite('0.11.0', { needsAuth: true, error: 'interaction_required' }), undefined);
  assert.equal(rewrite(undefined, { needsAuth: true, error: 'interaction_required' }), undefined, 'no previous version known');
  assert.equal(rewrite('0.9.5', { needsAuth: true, error: 'interaction_required' }), null, 'needsAuth is cleared by the same update: no banner, so the error is cleared too');
  assert.equal(rewrite('0.9.5', { needsAuth: false, error: 'interaction_required' }), null);
  assert.equal(rewrite('0.10.1', { error: 'interaction_required' }), null, 'no needsAuth, no banner: the refusal text goes');
  assert.equal(rewrite('0.10.1', { needsAuth: false, error: 'interaction_required' }), null, 'needsAuth false: cleared');
  assert.equal(rewrite('0.10.1', { needsAuth: false, error: 'User interaction required.' }), null);
  for (const version of ['0.10.2', '0.11.0', '0.10.1', undefined]) {
    assert.equal(rewrite(version, { needsAuth: true, error: 'Google needs you to sign in again.' }), SENTENCE, `the English sentence 0.10.2 stored becomes the key (from ${version})`);
  }
  assert.equal(rewrite('0.10.2', { needsAuth: true, error: 'Google needs you to sign in again' }), undefined, 'only the exact stored sentence');
  assert.equal(rewrite('0.10.1', { needsAuth: true, error: 'Google Drive 500: boom' }), undefined, 'other text stays');
  assert.equal(rewrite('0.10.1', { needsAuth: true, error: null }), undefined);
}

// The page may patch only warning, error and needsAuth (the dev mock uses the same filter as the worker)
{
  const patch = { warning: null, error: 'e', needsAuth: true, driveConnected: false, last: 0, kept: [], surplus: [], surplusKeep: 2, lastFailure: 9, cleanupFailed: true };
  assert.deepEqual(pageMetaPatch(patch), { warning: null, error: 'e', needsAuth: true });
  assert.deepEqual(pageMetaPatch({ last: 1 }), {}, 'nothing allowed: empty patch');
}

// Rotation: the upload pushes one old copy out; keep everything if the new backup lost more than half of the dials
{
  const f = (id: string, dials: number) => ({ id, dials });
  assert.deepEqual(planRotation([f('n', 80)]), { remove: [], surplus: [], suspicious: false });
  assert.deepEqual(planRotation([f('n', 80), f('a', 80)]).remove, []);
  assert.deepEqual(planRotation([f('n', 80), f('a', 80), f('b', 70)]).remove.map((x) => x.id), ['b']);
  assert.deepEqual(planRotation([f('n', 3), f('a', 80), f('b', 70)]), { remove: [], surplus: [], suspicious: true });
  assert.deepEqual(planRotation([f('n', 40), f('a', 80), f('b', 70)]).remove.map((x) => x.id), ['b'], 'exactly half is fine');
}

// Rotation with the Keep setting: 2, 5 or 10 newest, a lowered limit never deletes more than the one pushed out
{
  const f = (id: string, dials: number) => ({ id, dials });
  const ids = (list: { id: string }[]) => list.map((x) => x.id);
  const twelve = 'abcdefghijkl'.split('').map((id) => f(id, 80));
  assert.deepEqual(ids(planRotation(twelve, 5).remove), ['f'], 'keep 5 removes the one pushed out');
  assert.deepEqual(ids(planRotation(twelve, 5).surplus), ['g', 'h', 'i', 'j', 'k', 'l'], 'the older ones are surplus, not removed');
  assert.deepEqual(ids(planRotation(twelve, 10).remove), ['k']);
  assert.deepEqual(ids(planRotation(twelve, 10).surplus), ['l']);
  assert.deepEqual(ids(planRotation(twelve, 2).remove), ['c'], 'keep 2: one removed');
  assert.equal(planRotation(twelve.slice(0, 4), 10).remove.length, 0, 'fewer files than keep removes nothing');
  assert.deepEqual(planRotation([f('n', 3), ...twelve.slice(0, 6).map((x) => f(x.id, 80))], 5), { remove: [], surplus: [], suspicious: true }, 'wipe guard with keep 5');
  assert.equal(planRotation(twelve, 5).suspicious, false, 'a normal rotation is not suspicious');

  // Keep lowered from 10 to 2: 11 files after the upload
  const eleven = Array.from({ length: 11 }, (_, i) => f('f' + i, 80));
  const lowered = planRotation(eleven, 2);
  assert.deepEqual(ids(lowered.remove), ['f2'], 'only the copy this upload pushed out is removed');
  assert.deepEqual(ids(lowered.surplus), ['f3', 'f4', 'f5', 'f6', 'f7', 'f8', 'f9', 'f10'], 'the rest is recorded as surplus');

  // "Keep them": kept copies are never removed and no longer reported
  const afterKeep = planRotation(eleven, 2, ['f2', 'f3', 'f4', 'f5', 'f6', 'f7', 'f8', 'f9', 'f10']);
  assert.deepEqual([afterKeep.remove, afterKeep.surplus], [[], []], 'kept copies stay and the notice is gone');
  const fresh = planRotation([f('new', 80), ...eleven], 2, ['f3', 'f4', 'f5', 'f6', 'f7', 'f8', 'f9', 'f10']);
  assert.deepEqual(ids(fresh.remove), ['f1'], 'the normal rotation goes on');
  assert.deepEqual(ids(fresh.surplus), ['f2'], 'a new surplus copy is reported again');
}

// Wipe guard: a backup with more than twice the dials of the newest one is never removed
{
  const f = (id: string, dials: number) => ({ id, dials });
  const ids = (list: { id: string }[]) => list.map((x) => x.id);
  assert.deepEqual(planRotation([f('W2', 3), f('W1', 3), f('G1', 80), f('G0', 80)], 2), { remove: [], surplus: [], suspicious: true }, 'two wiped backups do not push out the good ones');
  const exactlyTwice = planRotation([f('n', 40), f('a', 80), f('b', 80), f('c', 79)], 2);
  assert.deepEqual([ids(exactlyTwice.remove), ids(exactlyTwice.surplus)], [['b'], ['c']], 'exactly twice is not protected');
  const spared = planRotation([f('n', 39), f('a', 40), f('b', 80), f('c', 30)], 2);
  assert.deepEqual(spared.remove, [], 'the big old one is spared');
  assert.deepEqual(ids(spared.surplus), ['c'], 'the guarded one is not reported as surplus');
  assert.equal(spared.suspicious, true, 'sparing one is flagged');
  // The same protected file on the next rotation is not flagged again: the warning shows once.
  const second = planRotation([f('m', 39), f('n', 39), f('a', 40), f('b', 80)], 2);
  assert.deepEqual(ids(second.remove), ['a'], 'the pushed out copy goes, the big old backup is still kept');
  assert.deepEqual([spared.suspicious, second.suspicious], [true, false], 'only the first rotation is suspicious');
}

// Is an automatic backup due? Daily, weekly, monthly (30 days) and off
{
  const now = 1_800_000_000_000;
  const H = 3600 * 1000;
  const D = 24 * H;
  assert.ok(!isBackupDue('daily', now - D + 1, now), 'daily: 1 ms early');
  assert.ok(isBackupDue('daily', now - D, now), 'daily: exactly a day');
  assert.ok(!isBackupDue('weekly', now - 7 * D + 1, now), 'weekly: 1 ms early');
  assert.ok(isBackupDue('weekly', now - 7 * D, now), 'weekly: exactly 7 days');
  assert.ok(!isBackupDue('weekly', now - 6 * D, now), 'weekly: 6 days');
  assert.ok(!isBackupDue('monthly', now - 29 * D, now), 'monthly: 29 days');
  assert.ok(isBackupDue('monthly', now - 30 * D, now), 'monthly: 30 days');
  for (const frequency of ['daily', 'weekly', 'monthly'] as const) {
    assert.ok(isBackupDue(frequency, undefined, now), frequency + ': no backup yet');
    assert.ok(isBackupDue(frequency, 0, now), frequency + ': last is 0');
  }
  for (const last of [undefined, 0, now - 1000 * D, now, now + D]) assert.ok(!isBackupDue('off', last, now), 'off is never due');
  for (const frequency of ['daily', 'weekly', 'monthly'] as const) {
    assert.ok(isBackupDue(frequency, now + 1, now), frequency + ': a stored time in the future (clock moved back) is due');
  }
}

// Backup settings: defaults for old data, stored values survive, junk falls back
{
  const groups = [{ id: 'g', title: 'G' }];
  assert.equal(DEFAULT_SETTINGS.backupFrequency, 'weekly');
  assert.equal(DEFAULT_SETTINGS.backupKeep, 2);
  const old = normalizeState({ groups, settings: { columns: 7 } }).settings;
  assert.equal(old.backupFrequency, 'weekly', 'old state reads as weekly');
  assert.equal(old.backupKeep, 2, 'old state keeps 2');
  const kept = normalizeState({ groups, settings: { backupFrequency: 'daily', backupKeep: 10 } }).settings;
  assert.deepEqual([kept.backupFrequency, kept.backupKeep], ['daily', 10], 'stored values survive');
  assert.equal(normalizeState({ groups, settings: { backupFrequency: 'off' } }).settings.backupFrequency, 'off');
  for (const junk of [0, 3, '5', -1, null]) {
    assert.equal(normalizeState({ groups, settings: { backupKeep: junk as never } }).settings.backupKeep, 2, 'keep ' + junk);
  }
  for (const junk of ['hourly', 'constructor', 'toString', '__proto__']) {
    assert.equal(normalizeState({ groups, settings: { backupFrequency: junk as never } }).settings.backupFrequency, 'weekly', 'frequency ' + junk);
  }

  // backup and restore
  const oldBackup = { app: 'zemolu', state: { groups, dials: [], settings: { columns: 7 } } };
  const fromOld = parseImport(oldBackup).state.settings;
  assert.deepEqual([fromOld.backupFrequency, fromOld.backupKeep], ['weekly', 2], 'old backup imports with defaults');
  const mine = normalizeState({ groups, settings: { backupFrequency: 'monthly', backupKeep: 5 } });
  const restored = parseImport(JSON.parse(JSON.stringify(buildBackup(mine)))).state.settings;
  assert.deepEqual([restored.backupFrequency, restored.backupKeep], ['monthly', 5], 'new backup carries the values');

  // browser sync
  const synced = compactForSync(mine).settings;
  assert.deepEqual([synced.backupFrequency, synced.backupKeep], ['monthly', 5], 'sync copy carries the values');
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
    assert.ok(('sd:' + i).length + new TextEncoder().encode(JSON.stringify(ch)).length <= 4096, 'chunk stays within half of the item quota in UTF-8 bytes');
    assert.equal(new TextDecoder().decode(new TextEncoder().encode(ch)), ch, 'no pair of surrogates is cut in two');
  }
  const ascii = toChunks('x'.repeat(20000));
  assert.ok(ascii.length >= 5, 'plain ASCII is split too');
  assert.equal(ascii.join(''), 'x'.repeat(20000), 'ASCII chunks rejoin exactly');
  for (const [i, ch] of ascii.entries()) assert.ok(('sd:' + i).length + new TextEncoder().encode(JSON.stringify(ch)).length <= 4096, `ASCII chunk ${i} fits 4096 bytes incl. its key`);
  assert.equal(chunksSize(toChunks('abc')), 'sd:0'.length + 5);

  // Pathological input still terminates, fits and rejoins: lone high surrogates and control characters (6 bytes each once escaped)
  for (const text of ['\ud83d'.repeat(10000), '\u0001'.repeat(10000)]) {
    const parts = toChunks(text);
    assert.equal(parts.join(''), text, 'pathological chunks rejoin exactly');
    for (const [i, ch] of parts.entries()) assert.ok(('sd:' + i).length + new TextEncoder().encode(JSON.stringify(ch)).length <= 4096, `pathological chunk ${i} fits 4096 bytes`);
  }

  // Every size and alignment of the multi-byte pieces: Cyrillic (2 bytes), emoji (4 bytes, a surrogate pair), quotes and backslashes (escaped to 2)
  const enc = new TextEncoder();
  for (const piece of ['Привет, мир ', '😀', 'ab😀', '\\"', 'é"\\😀я']) {
    for (let lead = 0; lead < 8; lead++) {
      const text = JSON.stringify('x'.repeat(lead) + piece.repeat(4000));
      const parts = toChunks(text);
      assert.equal(parts.join(''), text, 'chunks rejoin exactly: ' + piece + ' lead ' + lead);
      for (const [i, ch] of parts.entries()) {
        assert.ok(('sd:' + i).length + enc.encode(JSON.stringify(ch)).length <= 4096, `chunk ${i} of ${piece} lead ${lead} fits 4096 bytes`);
        assert.equal(new TextDecoder().decode(enc.encode(ch)), ch, 'no cut surrogate pair');
      }
    }
  }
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

// A failed refresh never removes the tile's current image
{
  const tile = (extra: Partial<Dial>): Dial => ({ id: 'a', groupId: 'g', title: 'A', url: 'https://a.example/', visits: 0, createdAt: 1, ...extra });
  const rocket = '\u{1F680}';

  // Site icon look, icon fetch failed
  const shot = tile({ thumb: 'capture', thumbAt: 5 });
  assert.equal(applyLook(shot, 'icon', { stored: 'data:shot', icon: null }), undefined, 'screenshot kept when no icon was found');
  assert.equal(shot.thumb, 'capture');
  assert.equal(shot.thumbAt, 5);
  const imported = tile({ image: 'https://cdn.example/a.png' });
  assert.equal(applyLook(imported, 'icon', { icon: null }), undefined);
  assert.equal(imported.image, 'https://cdn.example/a.png', 'imported image URL kept when no icon was found');
  const fresh = tile({ thumb: 'capture' });
  assert.equal(applyLook(fresh, 'icon', { stored: 'data:shot', icon: 'data:icon' }), 'data:icon', 'a new icon replaces the screenshot');
  assert.equal(fresh.thumb, 'icon');
  const ico = tile({ thumb: 'icon' });
  assert.equal(applyLook(ico, 'icon', { stored: 'data:ico', icon: null }), undefined, 'icon kept when refresh found nothing');
  assert.equal(ico.thumb, 'icon');
  const emoIcon = tile({ thumb: 'emoji', emoji: rocket });
  assert.equal(applyLook(emoIcon, 'icon', { icon: null }), undefined, 'emoji kept when no icon was found');
  assert.equal(emoIcon.thumb, 'emoji');
  assert.equal(emoIcon.emoji, rocket);
  const bare = tile({});
  assert.equal(applyLook(bare, 'icon', { icon: null }), undefined, 'nothing to keep, nothing to store');
  assert.equal(bare.thumb, 'icon');

  // Screenshot look picked on a tile with another look: nothing changes until a capture succeeds
  const ico2 = tile({ thumb: 'icon' });
  assert.equal(applyLook(ico2, 'auto', { stored: 'data:ico' }), undefined);
  assert.equal(ico2.thumb, 'icon');
  const emo = tile({ thumb: 'emoji', emoji: rocket });
  assert.equal(applyLook(emo, 'auto', {}), undefined);
  assert.equal(emo.thumb, 'emoji');
  assert.equal(emo.emoji, rocket, 'emoji kept until a screenshot replaces it');
  const cus = tile({ thumb: 'custom', image: 'https://cdn.example/c.png' });
  assert.equal(applyLook(cus, 'auto', {}), undefined);
  assert.equal(cus.thumb, 'custom');
  assert.equal(cus.image, 'https://cdn.example/c.png');

  // Intentional removals and replacements still work
  const toEmoji = tile({ thumb: 'capture' });
  assert.equal(applyLook(toEmoji, 'emoji', { emoji: rocket }), null, 'switching to Emoji removes the stored image');
  assert.equal(toEmoji.thumb, 'emoji');
  assert.equal(toEmoji.emoji, rocket);
  const toUpload = tile({ thumb: 'emoji', emoji: rocket });
  assert.equal(applyLook(toUpload, 'custom', { upload: 'data:up' }), 'data:up');
  assert.equal(toUpload.thumb, 'custom');
  assert.equal(toUpload.emoji, undefined);
  const toLink = tile({ thumb: 'capture' });
  assert.equal(applyLook(toLink, 'custom', { img: 'https://cdn.example/l.png' }), null);
  assert.equal(toLink.image, 'https://cdn.example/l.png');
  const keepCustom = tile({ thumb: 'custom' });
  assert.equal(applyLook(keepCustom, 'custom', {}), undefined, 'custom image untouched when the user gave no new one');
  const sameAuto = tile({ thumb: 'capture' });
  assert.equal(applyLook(sameAuto, 'auto', { stored: 'data:shot' }), undefined);
  assert.equal(sameAuto.thumb, 'capture');

  // Background preview: only auto tiles take one on their own, an explicit refresh may take over any tile
  const picked = tile({ thumb: 'icon' });
  assert.equal(adoptPreview(picked, 'capture', false), false, 'automatic capture leaves a picked look alone');
  assert.equal(picked.thumb, 'icon');
  const forced = tile({ thumb: 'emoji', emoji: rocket, image: 'https://cdn.example/c.png' });
  assert.equal(adoptPreview(forced, 'capture', true), true, 'an explicit refresh takes over a picked look');
  assert.equal(forced.thumb, 'capture');
  assert.equal(forced.emoji, undefined);
  assert.equal(forced.image, undefined);
  assert.ok(forced.thumbAt);
  const auto = tile({ thumb: 'og', image: 'https://cdn.example/i.png' });
  assert.equal(adoptPreview(auto, 'capture', false), true);
  assert.equal(auto.thumb, 'capture');
  assert.equal(auto.image, 'https://cdn.example/i.png', 'a plain automatic capture keeps the imported image URL');
  const autoForced = tile({ thumb: 'og', image: 'https://cdn.example/i.png' });
  assert.equal(adoptPreview(autoForced, 'capture', true), true);
  assert.equal(autoForced.image, 'https://cdn.example/i.png', 'an explicit refresh keeps the imported image URL of an auto tile');
}

// "Add page to Zemolu" context menu
{
  const MENU = 'Add page to Zemolu';
  const g = (id: string, title: string, emoji?: string) => ({ id, title, emoji });
  assert.deepEqual(addPageMenu([g('a', 'Home')], MENU, 'Group'), [{ id: 'add-page', title: 'Add page to Zemolu' }], 'one group: a single item');
  assert.deepEqual(
    addPageMenu([g('a', 'Home', '🏠'), g('b', 'R&D'), g('c', 'Work')], MENU, 'Group'),
    [
      { id: 'add-page', title: 'Add page to Zemolu' },
      { id: 'add-page:a', parentId: 'add-page', title: '🏠 Home' },
      { id: 'add-page:b', parentId: 'add-page', title: 'R&&D' },
      { id: 'add-page:c', parentId: 'add-page', title: 'Work' },
    ],
    'several groups: a parent with a child per group, in order, "&" escaped',
  );
  assert.equal(addPageMenu([g('a', 'Home'), g('b', '  ')], MENU, 'Gruppe')[2].title, 'Gruppe', 'an unnamed group without emoji gets a fallback title');
  const board = { groups: [g('a', 'Home'), g('b', 'Work')], settings: { ...DEFAULT_SETTINGS, lastGroup: 'b' } };
  assert.equal(addPageGroup('add-page:a', board), 'a', 'a child item names its group');
  assert.equal(addPageGroup('add-page', board), 'b', 'the single item uses the last group');
  assert.equal(addPageGroup('add-page:gone', board), 'b', 'a group deleted since falls back to the last group');
  assert.equal(addPageGroup('add-page:gone', { ...board, settings: { ...DEFAULT_SETTINGS, lastGroup: 'zzz' } }), 'a', 'then to the first group');
}

// The menu title and the first group come from WORKER_STRINGS for the Zemolu language, which may differ from the browser's
{
  const g = (id: string, title: string) => ({ id, title });
  const titleFor = (setting: unknown, browser: string) => {
    const w = WORKER_STRINGS[resolveLang(setting, browser)];
    return addPageMenu([g('a', 'Home')], w.ctxAddPage, w.groupFallback)[0].title;
  };
  assert.equal(titleFor('auto', 'de-DE'), 'Seite zu Zemolu hinzufügen', 'auto follows the browser');
  assert.equal(titleFor('ja', 'de-DE'), 'ページをZemoluに追加', 'a setting that differs from the browser wins');
  assert.equal(titleFor('xx', 'de-DE'), 'Seite zu Zemolu hinzufügen', 'a junk setting behaves as auto');
  assert.equal(titleFor('auto', 'nb'), 'Add page to Zemolu', 'an unsupported browser language gives English');
  const w = WORKER_STRINGS[resolveLang('auto', 'pt-PT')];
  assert.equal(addPageMenu([g('a', 'Home'), g('b', ' ')], w.ctxAddPage, w.groupFallback)[2].title, 'Grupo', 'a nameless group is titled in the Zemolu language');
}

// Default names for a first group and a nameless group come from the caller; without them the English ones stay
{
  const noHome = { ...sd2, preferences: {} };
  assert.equal(normalizeState(null).groups[0].title, 'Home', 'no argument: Home');
  assert.equal(normalizeState(null, 'Start').groups[0].title, 'Start');
  assert.equal(normalizeState({ groups: [] }, 'Start').groups[0].title, 'Start', 'groups lost: the recovered group takes the name');
  assert.equal(emptyState('Início').groups[0].title, 'Início');
  assert.equal(fromSpeedDial2(noHome).groups[0].title, 'Home');
  assert.equal(fromSpeedDial2(noHome, 'Start').groups[0].title, 'Start');
  const nameless = { groups: [{ id: 1, title: ' ' }], dials: [], preferences: {} };
  assert.deepEqual(fromSpeedDial2(nameless).groups.map((x) => x.title), ['Home', 'Group'], 'English defaults');
  assert.deepEqual(parseImport(nameless, 'Start', 'Gruppe').state.groups.map((x) => x.title), ['Start', 'Gruppe'], 'parseImport passes both names on');
  assert.equal(fromSpeedDial2({ ...nameless, preferences: { defaultGroupName: 'Mine' } }, 'Start').groups[0].title, 'Mine', 'a name from the file wins');
}

// resetSettings puts DEFAULT_SETTINGS back whole, so a chosen language returns to auto
{
  assert.equal(DEFAULT_SETTINGS.language, 'auto');
  const chosen = normalizeState({ groups: [{ id: 'g', title: 'G' }], settings: { language: 'de' } }).settings;
  assert.equal(chosen.language, 'de');
  assert.equal({ ...DEFAULT_SETTINGS, lastGroup: 'g' }.language, 'auto');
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

// Name sort: one collator for the locale, accents sort with their base letter in de and after Z in sv
{
  const sorted = (locale: string, titles: string[]) => titles.map((title) => ({ title })).sort(byName(locale)).map((d) => d.title);
  assert.deepEqual(sorted('de', ['Z', 'Ä', 'A', 'B']), ['A', 'Ä', 'B', 'Z'], 'de: Ä sorts with A');
  assert.deepEqual(sorted('sv', ['Ä', 'Z', 'A']), ['A', 'Z', 'Ä'], 'sv: Ä sorts after Z');
  assert.deepEqual(sorted('en-GB', ['b', 'A', 'a']), ['a', 'A', 'b'], 'a regional tag works');
}

// columns and gap from a bad import: columns are whole numbers from 2 to 10, a gap is any finite number from 0 up
{
  assert.equal(columnsOf(Number.NaN), DEFAULT_SETTINGS.columns, 'NaN falls back to the default');
  assert.equal(columnsOf(0), DEFAULT_SETTINGS.columns, '0 falls back to the default');
  assert.equal(columnsOf(-3), 2, 'a negative number is clamped to 2');
  assert.equal(columnsOf(7.6), 8, 'a fraction is rounded');
  assert.equal(columnsOf(20), 10, 'a big number is clamped to 10');
  assert.equal(columnsOf(0.4), 2, 'a fraction below 1 is clamped to 2');
  assert.equal(columnsOf(0.6), 2, '0.6 behaves like 0.4');
  assert.equal(columnsOf(Infinity), DEFAULT_SETTINGS.columns, 'Infinity is not finite, so the default');
  assert.equal(columnsOf('6'), 6, 'a numeric string counts');
  assert.equal(gapOf(Number.NaN), DEFAULT_SETTINGS.gap, 'NaN falls back to the default');
  assert.equal(gapOf(-5), DEFAULT_SETTINGS.gap, 'a negative gap falls back to the default');
  assert.equal(gapOf('10px'), DEFAULT_SETTINGS.gap, 'text falls back to the default');
  assert.equal(gapOf(60), 60, 'a big gap from Speed Dial 2 is kept');
  assert.equal(gapOf(100), 100, '100 is the upper bound and is kept');
  assert.equal(gapOf(400), 100, 'a huge gap is clamped to 100');
  assert.equal(gapOf(Infinity), DEFAULT_SETTINGS.gap, 'Infinity falls back to the default');
  assert.equal(gapOf(0), 0, 'no gap is a gap');
  for (const empty of [null, '', false, []]) {
    assert.equal(columnsOf(empty), DEFAULT_SETTINGS.columns, `columnsOf(${JSON.stringify(empty)}) falls back to the default`);
    assert.equal(gapOf(empty), DEFAULT_SETTINGS.gap, `gapOf(${JSON.stringify(empty)}) falls back to the default`);
  }
  assert.equal(gapOf('12'), 12, 'a numeric string counts');
  const raw = (settings: object) => normalizeState({ groups: [{ id: 'g', title: 'Home' }], dials: [], settings } as never).settings;
  assert.equal(raw({ columns: 20 }).columns, 10, 'normalizeState clamps columns');
  assert.equal(raw({ columns: 1 }).columns, 2, 'normalizeState raises 1 column to the slider minimum');
  assert.equal(raw({ columns: 12 }).columns, 10, 'normalizeState clamps 12 columns to the slider maximum');
  for (const bad of [null, 'x', '', 3, '5/3']) assert.equal(raw({ ratio: bad }).ratio, DEFAULT_SETTINGS.ratio, `ratio ${JSON.stringify(bad)} falls back to the default`);
  assert.equal(raw({ ratio: '4/3' }).ratio, '4/3', 'an offered ratio is kept');
  assert.equal(raw({ gap: -5 }).gap, DEFAULT_SETTINGS.gap, 'normalizeState replaces a negative gap');
  assert.equal(raw({ gap: null }).gap, DEFAULT_SETTINGS.gap, 'normalizeState replaces a null gap');
  for (const bad of ['recent', null]) assert.equal(raw({ sortBy: bad }).sortBy, DEFAULT_SETTINGS.sortBy, `sortBy ${JSON.stringify(bad)} falls back to the default`);
  assert.equal(raw({ sortBy: 'visits' }).sortBy, 'visits', 'a known sort order is kept');
}

// Manual order offer: shownOrder is the order the page shows, toManualOrder saves it for every group
{
  const dial = (id: string, title: string, groupId: string, visits?: number) => ({ id, title, groupId, url: 'https://example.com', visits, createdAt: 0 }) as Dial;
  // stored order of g1: Zed, Äpfel, Apple, Oscar, Ärger; a g2 tile sits between them, and one tile has no group
  const board = (sortBy: 'manual' | 'name' | 'visits'): State => ({
    groups: [{ id: 'g1', title: 'One' }, { id: 'g2', title: 'Two' }],
    dials: [
      dial('zed', 'Zed', 'g1', 3), dial('qux', 'Qux', 'g2', 1), dial('apfel', 'Äpfel', 'g1', 0), dial('lost', 'Lost', 'gone', 5),
      dial('apple', 'Apple', 'g1', 3), dial('mango', 'Mango', 'g2', 9), dial('oscar', 'Oscar', 'g1', 7), dial('arger', 'Ärger', 'g1'),
    ],
    settings: { ...DEFAULT_SETTINGS, sortBy },
  } as State);
  const titles = (list: { title: string }[]) => list.map((d) => d.title);
  const inGroup = (state: State, groupId: string) => state.dials.filter((d) => d.groupId === groupId);

  assert.deepEqual(titles(shownOrder(inGroup(board('name'), 'g1'), 'name', 'de')), ['Äpfel', 'Apple', 'Ärger', 'Oscar', 'Zed'], 'de: Ä sorts with A');
  assert.deepEqual(titles(shownOrder(inGroup(board('name'), 'g1'), 'name', 'sv')), ['Apple', 'Oscar', 'Zed', 'Äpfel', 'Ärger'], 'sv: Ä sorts after Z');
  assert.deepEqual(titles(shownOrder(inGroup(board('visits'), 'g1'), 'visits', 'en')), ['Oscar', 'Zed', 'Apple', 'Äpfel', 'Ärger'], 'visits: a tie and a missing count keep the stored order');
  const stored = inGroup(board('manual'), 'g1');
  const manual = shownOrder(stored, 'manual', 'en');
  assert.deepEqual(titles(manual), ['Zed', 'Äpfel', 'Apple', 'Oscar', 'Ärger'], 'manual keeps the stored order');
  assert.notEqual(manual, stored, 'manual returns a copy');
  shownOrder(stored, 'name', 'en');
  assert.deepEqual(titles(stored), ['Zed', 'Äpfel', 'Apple', 'Oscar', 'Ärger'], 'sorting does not touch the input');

  const fromName = board('name');
  toManualOrder(fromName, 'de');
  assert.equal(fromName.settings.sortBy, 'manual', 'By name becomes Manual');
  assert.deepEqual(titles(fromName.dials), ['Äpfel', 'Mango', 'Apple', 'Lost', 'Ärger', 'Qux', 'Oscar', 'Zed'], 'every group is sorted in place; the other slots stay');
  assert.deepEqual(titles(shownOrder(inGroup(fromName, 'g1'), 'manual', 'de')), ['Äpfel', 'Apple', 'Ärger', 'Oscar', 'Zed'], 'g1 keeps the order it showed');
  assert.deepEqual(titles(shownOrder(inGroup(fromName, 'g2'), 'manual', 'de')), ['Mango', 'Qux'], 'g2 keeps the order it showed');
  assert.deepEqual(fromName.dials.map((d) => d.id), ['apfel', 'mango', 'apple', 'lost', 'arger', 'qux', 'oscar', 'zed'], 'the same tiles, none lost or doubled');
  assert.deepEqual(titles(shownOrder(inGroup(fromName, 'g1'), 'name', 'de')), ['Äpfel', 'Apple', 'Ärger', 'Oscar', 'Zed'], 'the saved order is a real order: sorting by name again changes nothing');

  const byVisits = board('visits');
  toManualOrder(byVisits, 'en');
  assert.equal(byVisits.settings.sortBy, 'manual', 'By visits becomes Manual');
  assert.deepEqual(titles(byVisits.dials), ['Oscar', 'Mango', 'Zed', 'Lost', 'Apple', 'Qux', 'Äpfel', 'Ärger'], 'a tie keeps its stored order');

  const already = board('manual');
  toManualOrder(already, 'de');
  assert.deepEqual(already, board('manual'), 'Manual already: nothing changes');

  const synced = compactForSync(fromName);
  assert.equal(synced.settings.sortBy, 'manual', 'the synced copy says Manual');
  assert.deepEqual(synced.dials.map((d) => d.id), ['apfel', 'mango', 'apple', 'lost', 'arger', 'qux', 'oscar', 'zed'], 'the synced copy has the new order');
}

// the Google account shown beside "sign in again": the middle of the address stays hidden
{
  assert.equal(maskEmail('jane.doe42@example.com'), 'ja*****42@example.com', 'first 2 and last 2 characters of the local part, full domain');
  assert.equal(maskEmail('abcde@x.com'), 'ab*****de@x.com', '5 characters is long enough for two at each end');
  assert.equal(maskEmail('abcd@x.com'), 'a*****@x.com', '4 characters keep only the first');
  assert.equal(maskEmail('a@x.com'), 'a*****@x.com', '1 character keeps itself');
  assert.equal(maskEmail('a@b@c.com'), 'a*****@c.com', 'the last @ splits local part from domain');
  for (const bad of ['', 'no-at-sign', '@x.com', 'a@', undefined, null, 42]) assert.equal(maskEmail(bad), '', `no usable address: ${String(bad)}`);
  assert.ok(!maskEmail('jane.doe42@example.com').includes('ne.do'), 'the middle is not leaked');
}

// board styles (spec-0002 FR-1, FR-2, FR-5a, FR-7)
{
  const styled = (style: unknown) => normalizeState({ ...emptyState(), settings: { style } as never }).settings.style;
  for (const style of STYLES) assert.equal(styled(style), style);
  for (const junk of ['neon', '', null, 1, 'toString']) assert.equal(styled(junk), 'classic');
  assert.equal(DEFAULT_SETTINGS.style, 'classic');
  assert.deepEqual(STYLES.map((s) => STYLE_RADIUS[s]), [12, 28, 3, 0, 24, 0]);
  assert.deepEqual(styleChange('terminal'), { style: 'terminal', radius: 0 });
  assert.deepEqual(schemeChange('classic'), { theme: 'light', lightTheme: 'zemolu' });
  assert.deepEqual(schemeChange('glass'), { theme: 'dark', darkTheme: 'aurora' });
  assert.deepEqual(schemeChange('calm'), { theme: 'light', lightTheme: 'sand' });
  assert.deepEqual(schemeChange('brutal'), { theme: 'light', lightTheme: 'paper' });
  assert.deepEqual(schemeChange('tactile'), { theme: 'light', lightTheme: 'lilac' });
  assert.deepEqual(schemeChange('terminal'), { theme: 'dark', darkTheme: 'neon' });
  for (const style of STYLES) {
    const { kind, id } = STYLE_SCHEME[style];
    assert.ok(Object.hasOwn(kind === 'light' ? LIGHT_THEMES : DARK_THEMES, id), style + ': its scheme is a preset');
  }
  // an update from an older version keeps what the user set
  const old = normalizeState({ ...emptyState(), settings: { radius: 7, shadow: false, titleAlign: 'right' } }).settings;
  assert.deepEqual([old.radius, old.shadow, old.titleAlign, old.style], [7, false, 'right', 'classic']);
  const calm: State = { ...emptyState(), settings: { ...DEFAULT_SETTINGS, style: 'calm' } };
  assert.equal(compactForSync(calm).settings.style, 'calm');
  assert.equal(parseImport(JSON.parse(serializeBackup(calm))).state.settings.style, 'calm');
}

// presets (FR-9, FR-10b) and their text contrast (FR-17)
{
  assert.equal(LIGHT_THEMES.sand.accent, '#ae5d19');
  assert.equal(LIGHT_THEMES.sand.navActive, '#ae5d19');
  assert.equal(LIGHT_THEMES.lilac.accent, '#7447c9');
  assert.equal(DARK_THEMES.aurora.accent, '#e58bd0');
  assert.equal(DARK_THEMES.neon.accent, '#c5f04a');
  const luminance = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
    .reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);
  const contrast = (a: string, b: string) => {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  };
  const presets = [...Object.entries(LIGHT_THEMES), ...Object.entries(DARK_THEMES)];
  assert.equal(presets.length, 9);
  for (const [id, p] of presets) {
    for (const [pair, fg, bg] of [
      ['text/surface', p.text, p.surface], ['text/bg', p.text, p.bg], ['navText/navBg', p.navText, p.navBg],
      ['on accent', onColor(p.accent), p.accent], ['on navActive', onColor(p.navActive), p.navActive],
    ]) assert.ok(contrast(fg, bg) >= 4.5, `${id} ${pair}: ${contrast(fg, bg).toFixed(2)}`);
  }
}

// a setting this version cannot read (newer version, edited file) must never stop the page before it renders
{
  const load = (settings: object, group: object = {}) => normalizeState({ groups: [{ id: 'g', title: 'G', ...group }], settings: settings as never });
  for (const junk of ['sepia', 'toString', '', null, 1, {}]) assert.equal(load({ theme: junk }).settings.theme, 'auto');
  assert.equal(load({ theme: 'dark' }).settings.theme, 'dark');

  const strings = (p: object | undefined) => Object.keys(LIGHT_THEMES.zemolu).every((k) => typeof (p as Record<string, unknown>)[k] === 'string');
  for (const junk of [null, 'x', 5, { bg: null, surface: 5, accent: {}, navActive: [] }]) {
    const s = load({ customLight: junk, customDark: junk }).settings;
    assert.ok(strings(s.customLight) && strings(s.customDark), JSON.stringify(junk));
  }
  for (const junk of ['x', 5, { bg: '#000000', accent: null }]) {
    assert.ok(strings(load({}, { theme: 'custom', palette: junk }).groups[0].palette), JSON.stringify(junk));
  }
  const own = { ...DARK_THEMES.neon, later: 1 };
  assert.deepEqual(load({}, { theme: 'custom', palette: own }).groups[0].palette, own, 'a good palette and fields of a newer version stay');
  assert.equal(load({}, { theme: 'dark:later' }).groups[0].theme, 'dark:later');

  // only #rrggbb reaches the page: a color goes into CSS, where url() would be fetched
  for (const junk of ['url(https://example.com/x.png)', 'red', '#abc', '#12345', '#1234567', ' #123456', '#12345g', '']) {
    const s = load({ customLight: { accent: junk }, customDark: { navBg: junk } }, { theme: 'custom', palette: { ...LIGHT_THEMES.sand, bg: junk } });
    assert.deepEqual([s.settings.customLight.accent, s.settings.customDark.navBg, s.groups[0].palette!.bg], [LIGHT_THEMES.zemolu.accent, DARK_THEMES.zemolu.navBg, LIGHT_THEMES.zemolu.bg], junk);
  }
  assert.equal(load({ customLight: { bg: '#ABCDEF' } }).settings.customLight.bg, '#ABCDEF');
  assert.equal(load({ bgColorLight: 'url(https://example.com/x.png)' }).settings.customLight.bg, LIGHT_THEMES.zemolu.bg, 'the background color of 0.5 too');

  // preset names of a newer version stay in the data (FR-10); looking one up finds nothing instead of a method of Object
  const kept = load({ lightTheme: 'constructor', darkTheme: 'later' }).settings;
  assert.deepEqual([kept.lightTheme, kept.darkTheme], ['constructor', 'later']);
  assert.equal(presetOf('dark', 'neon'), DARK_THEMES.neon);
  for (const [kind, id] of [['light', 'toString'], ['light', '__proto__'], ['dark', 'later'], ['dim', 'neon'], ['constructor', 'name'], ['light', { toString: 1 }]]) {
    assert.equal(presetOf(kind, id), undefined, JSON.stringify([kind, id]));
  }

  for (const junk of ['abc', null, {}, { toString: 1 }, -1, Number.NaN]) assert.equal(load({ radius: junk }).settings.radius, DEFAULT_SETTINGS.radius);
  assert.equal(load({ radius: 1e9 }).settings.radius, 32);
  assert.equal(load({ radius: 0 }).settings.radius, 0);
}

// a drop moves the dragged one only; the order it reports can be older than the list and name only a part of it (task-0049)
{
  const list = (ids: string) => [...ids].map((id) => ({ id }));
  const move = (items: string, id: string, order: string) => moveIn(list(items), id, [...order]).map((x) => x.id).join('');
  assert.equal(move('abc', 'c', 'cab'), 'cab', 'to the front');
  assert.equal(move('abc', 'a', 'bac'), 'bac', 'to the middle');
  // tabs: A to H, the bar shows A, B and H, the others are under "more"
  assert.equal(move('ABCDEFGH', 'B', 'BAH'), 'BACDEFGH', 'the second tab before the first');
  assert.equal(move('ABCDEFGH', 'A', 'BAH'), 'BACDEFGH', 'the first tab after the second');
  assert.equal(move('ABCDE', 'E', 'EAB'), 'EABCD', 'the far tab to the front: B stays in the bar');
  assert.equal(move('ABCDE', 'A', 'BEA'), 'BCDEA', 'the first tab to the end');
  // changes that arrived during the drag
  assert.equal(move('axbc', 'c', 'cab'), 'caxb', 'an added one stays by its neighbour');
  assert.equal(move('abd', 'a', 'bcad'), 'bad', 'the one before is gone: after the one before that');
  assert.equal(move('abd', 'd', 'dcab'), 'dab', 'the one after is gone: before the next one');
  assert.equal(move('bac', 'c', 'abc'), 'bca', 'another reorder of the rest stays: it lands after the one it was dropped behind');
  assert.equal(move('ab', 'c', 'cab'), 'ab', 'the dragged one is gone');
  const items = list('ab');
  moveIn(items, 'b', ['b', 'a']);
  assert.equal(items[0].id, 'a', 'the list itself is not reordered');
}

console.log('all tests passed');
