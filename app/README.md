# Zemolu - Speed Dial & Visual Bookmarks

Speed dial new tab page for Chromium browsers (Chrome, Edge, Brave, Vivaldi, Opera).

- Groups and tiles, drag and drop between groups
- Site previews: captured automatically when you visit a tile's site, or a custom image
- Light/dark/auto theme, background color or image
- Tile look: screenshot, og:image, site icon, emoji or own image
- Import from Speed Dial 2 exports, export/import to a JSON file
- Browser sync of tiles and settings (survives reinstall)
- Automatic weekly Google Drive backup, 2 newest kept

## Build and install

Vite + TypeScript, no runtime dependencies.

```
npm install
npm run build      # typecheck + bundle into dist/
npm run watch      # rebuild dist/ on every change
```

1. Open `chrome://extensions`, enable Developer mode
2. Load unpacked, select the `app/dist` folder

The `key` in `manifest.json` pins the extension ID to `kefacikchdfdnlfnnijgngkifladmcbj`.

## Google Drive backup setup

1. Google Cloud Console: create a project, enable **Google Drive API**
2. OAuth consent screen: External, add scope `https://www.googleapis.com/auth/drive.file`, add yourself as a test user
3. Credentials, Create OAuth client ID, type **Web application**,
   authorized redirect URI: `https://kefacikchdfdnlfnnijgngkifladmcbj.chromiumapp.org/`
4. Put the client ID into `src/config.ts`, rebuild, reload the extension
5. Settings, Backup, Connect Google Drive

Backups go to a "Zemolu Backups" folder in your Drive. The extension can only see files it created.

## Development

- `npm test` runs logic tests (Node runs the TypeScript directly); `node tests/run.ts <speed-dial-2-export.json>` adds a smoke test on a real export
- `npm run dev` serves the page with a `chrome.*` mock (`src/dev/chrome-mock.ts`) for UI work in a normal tab
- `npm run typecheck` runs `tsc`

## Versioning

Semantic versioning. `public/manifest.json` is the source of truth (`package.json` follows it), every release is a git tag `vX.Y.Z` and an entry in `CHANGELOG.md`.
