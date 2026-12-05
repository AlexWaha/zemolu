# Zemolu - New Tab Shortcuts

Speed dial new tab page for Chromium browsers (Chrome, Edge, Brave, Vivaldi, Opera).

- Groups and tiles, drag and drop between groups
- Site previews: captured automatically when you visit a tile's site, or a custom image
- Light/dark/auto theme, background color or image
- Import from Speed Dial 2 exports, export/import to a JSON file
- Browser sync of tiles and settings (survives reinstall)
- Automatic weekly Google Drive backup, 2 newest kept

## Install (development)

1. Open `chrome://extensions`, enable Developer mode
2. Load unpacked, select this folder

The `key` in `manifest.json` pins the extension ID to `kefacikchdfdnlfnnijgngkifladmcbj`.

## Google Drive backup setup

1. Google Cloud Console: create a project, enable **Google Drive API**
2. OAuth consent screen: External, add scope `https://www.googleapis.com/auth/drive.file`, add yourself as a test user
3. Credentials, Create OAuth client ID, type **Web application**,
   authorized redirect URI: `https://kefacikchdfdnlfnnijgngkifladmcbj.chromiumapp.org/`
4. Put the client ID into `js/config.js`, reload the extension
5. Settings, Backup, Connect Google Drive

Backups go to a "Zemolu Backups" folder in your Drive. The extension can only see files it created.

## Development

- `node tests/run.mjs [speed-dial-2-export.json]` runs logic tests
- `node dev/serve.mjs` serves the page at http://localhost:5179/ with a `chrome.*` mock for UI work
