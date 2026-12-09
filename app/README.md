# Zemolu - Speed Dial & Visual Bookmarks

Speed dial new tab page for Chromium browsers (Chrome, Edge, Brave, Vivaldi, Opera).

What it does, screenshots and privacy: see the [main README](../README.md).

## Build and install

Vite + TypeScript, no runtime dependencies.

```
npm install
npm run build      # typecheck + bundle into dist/
npm run watch      # rebuild dist/ on every change
npm run zip        # build + Web Store package in release/
```

1. Open `chrome://extensions`, enable Developer mode
2. Load unpacked, select the `app/dist` folder

`npm run zip` runs the build and writes `release/zemolu-<version>.zip` (git-ignored) with the contents of `dist/` at the archive root. Upload that file in the Chrome Web Store dashboard. The `key` field is removed from the zipped `manifest.json` only, `dist/` and `public/manifest.json` keep it.

The `key` in `manifest.json` is the Chrome Web Store public key, so local unpacked builds and the store build share the extension ID `bjiiinfheifkfjolemfogfdmlepdnagj`.

## Google Drive backup setup

1. Google Cloud Console: create a project, enable **Google Drive API**
2. OAuth consent screen: External, add scope `https://www.googleapis.com/auth/drive.file`, add yourself as a test user
3. Credentials, Create OAuth client ID, type **Web application**,
   authorized redirect URI: `https://bjiiinfheifkfjolemfogfdmlepdnagj.chromiumapp.org/` (local and Chrome Web Store builds share this ID). An older `https://kefacikchdfdnlfnnijgngkifladmcbj.chromiumapp.org/` URI can be removed from the OAuth client
4. Put the client ID into `src/config.ts`, rebuild, reload the extension
5. Settings, Backup, Connect Google Drive

Backups go to a "Zemolu Backups" folder in your Drive. The extension can only see files it created.

## Languages

The page speaks 15 languages. The Language setting (Settings > Look) is "Auto" by default, which follows the browser language; choosing another language applies at once and also sets the language of the right-click "Add page to Zemolu" item. English is bundled, every other language is its own chunk in `dist/assets/`, loaded from the extension package when chosen. Strings live in `src/i18n/en.ts` (the source, one comment per key); each other language is `src/i18n/<code>.ts`, and `public/_locales/<folder>/messages.json` holds the extension name, description and toolbar tooltip. The service worker imports only `src/i18n/lang.ts`.

## Development

- `npm test` runs logic tests (Node runs the TypeScript directly); `node tests/run.ts <speed-dial-2-export.json>` adds a smoke test on a real export
- `npm run dev` serves the page with a `chrome.*` mock (`src/dev/chrome-mock.ts`) for UI work in a normal tab
- `npm run typecheck` runs `tsc`

## Versioning

Semantic versioning. `public/manifest.json` is the source of truth (`package.json` follows it), every release is a git tag `vX.Y.Z` and an entry in `CHANGELOG.md`. The GitHub release text is that version's `## X.Y.Z - date` section of `CHANGELOG.md` (a missing section fails the release), and the release of the highest version is marked Latest.
