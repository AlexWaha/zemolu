<p align="center">
  <img alt="Chrome Manifest V3" src="https://img.shields.io/badge/Chrome-Manifest%20V3-4285F4?logo=googlechrome&logoColor=white">
  <img alt="Preact 11" src="https://img.shields.io/badge/Preact-11-673AB8?logo=preact&logoColor=white">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white">
  <img alt="Vite 8" src="https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white">
  <img alt="License GPL-3.0" src="https://img.shields.io/badge/License-GPL--3.0-2b8a3e">
  <img alt="Public beta" src="https://img.shields.io/badge/status-public%20beta-f0b429">
</p>

<p align="center">
  <a href="https://ko-fi.com/alexwaha"><img alt="Support on Ko-fi" src="https://img.shields.io/badge/Support%20on-Ko--fi-FF5E5B?logo=kofi&logoColor=white"></a>
</p>

<p align="center">
  <img alt="Zemolu: your sites, in orbit" src="design/zemolu-marquee-1400x560.png" width="820">
</p>

<p align="center">
  <b>Your sites, in orbit.</b><br>
  Zemolu is a speed dial new tab page for Chrome and other Chromium browsers: your sites as tiles with live previews,
  sorted into groups, each group in its own theme. Tiles sync through the browser and back up to your own Google Drive.
  No Zemolu servers, no accounts, no analytics.
</p>

<p align="center">
  <img alt="Switching groups, each with its own theme, and dragging a tile" src="design/readme/hero.gif" width="820">
</p>

<p align="center">
  <a href="https://zemolu.alexwaha.com">Website</a> ·
  <a href="https://zemolu.alexwaha.com/privacy/">Privacy policy</a> ·
  <a href="app/CHANGELOG.md">Changelog</a>
</p>

## What it does

- **Groups** in a bar at the top or bottom. Each group can have its own **theme and background**: a light or dark
  preset, your own seven colours, your own picture. Tabs that do not fit go to a menu.
- **Tiles with previews**. A screenshot is taken when you visit the site (and refreshed every two weeks), or pick another
  look: the site's share image (og:image), its icon, an emoji or any picture you upload, paste or drop.
- **Adding a site** fills in the title by itself and picks the look: the share image if the site has one, otherwise
  the icon with an offer to take a screenshot. Right-click any page and choose "Add page to Zemolu" to add it in one go.
- **Drag and drop** to reorder tiles and groups; drop a tile on a group tab to move it there. Or sort by name or by
  most visited.
- **Layout**: columns, width, spacing, fit to screen, centered tiles, tile shape and corners, titles and site addresses,
  the add button in the corner, as the last tile or hidden.
- **Styles**: six looks of the board (Classic, Liquid Glass, Calm, Neobrutalism, Tactile, Terminal); every theme and
  setting works in each.
- **Themes**: Auto follows the system, or always light or dark; four light and five dark presets plus custom colours; a background
  image with dimming.
- **15 languages**: English, Spanish, German, French, Russian, Ukrainian, Italian, Portuguese, Japanese, Simplified Chinese, Hindi, Turkish, Polish, Korean and Indonesian. Zemolu follows your browser language; pick another one in Settings > Look > Language (it applies at once). The setting also sets the language of the right-click "Add page to Zemolu" item and of the first group's name.
- **Browser sync**: tiles, groups and settings follow your browser account and come back after a reinstall.
- **Google Drive backup**: daily, weekly (default), monthly or off, plus on demand, into a "Zemolu Backups" folder; you choose how many of the newest are kept (2, 5 or 10; default 2). After you lower it, each new backup removes only the one copy it pushes out; any further
  older copies stay until you pick "Delete them" or "Keep them" in Settings > Backup. An older backup with more than
  twice the tiles of the newest one is never deleted automatically, and you get a warning. Restore from the list; restoring keeps this device's backup settings.
- **Import and export**: a JSON file of your own, or an export from Speed Dial 2. Backups carry no images, so after a
  restore Zemolu offers to take the previews again.

<p align="center">
  <img alt="Adding a tile: the title and the share image are found by themselves" src="design/readme/add-tile.gif" width="820">
</p>

## Screenshots

<p align="center">
  <img alt="The Zemolu new tab board with the same twelve sites in six styles: Classic, Liquid Glass, Calm, Neobrutalism, Tactile and Terminal" src="design/readme/styles.png" width="820">
</p>

| Light | Dark |
|---|---|
| <img alt="Light theme" src="design/readme/light.png"> | <img alt="Dark theme" src="design/readme/dark.png"> |
| **A group in its own theme** (Reading in Sand) | **Settings** |
| <img alt="Reading group in the Sand theme" src="design/readme/reading.png"> | <img alt="Settings, Look" src="design/readme/settings.png"> |

<p align="center">
  <img alt="Picking a theme for a group, shown live" src="design/readme/group-theme.gif" width="820">
</p>

<p align="center">
  <img alt="On a phone-sized window: tabs that do not fit go to a menu" src="design/readme/mobile-menu.png" width="300">
</p>

## Privacy

Everything stays in your browser. Zemolu has no server; the extension talks only to the sites you add (to read their
title, icon and share image) and, if you connect it, to your Google Drive.

| Permission | Why |
|---|---|
| Access to all sites | Read a site's title, icon and share image when you add it; take its screenshot when you visit it |
| `storage`, `unlimitedStorage` | Keep tiles, groups, settings and preview images on this device |
| `identity` | Sign in to Google Drive for backups, only when you connect it |
| `alarms` | The automatic backup check |
| `contextMenus` | "Add page to Zemolu" on any page |
| `favicon` | Site icons from the browser's own cache |

Google Drive access is limited to the files Zemolu creates (`drive.file` scope). When you connect Google Drive, the
extension reads your Google account email from Drive and keeps it only on this device and sends it only to Google's sign-in page as an
account hint. Its own pages show it only masked (for example `ja*****42@example.com`), so you know which account to
sign in with when Google asks again. Full policy:
https://zemolu.alexwaha.com/privacy/

## Install

**Chrome Web Store**: [Zemolu - Speed Dial & Visual Bookmarks](https://chromewebstore.google.com/detail/zemolu-speed-dial-visual/bjiiinfheifkfjolemfogfdmlepdnagj).

**From source** (Node.js 24):

```
cd app
npm ci
npm run build
```

Open `chrome://extensions`, turn on Developer mode, choose Load unpacked and pick `app/dist`. Edge, Brave and Vivaldi
load it the same way from their extensions page.

## Development

```
cd app
npm run dev        # the page in a normal tab with a chrome.* mock, at /newtab.html on the printed address
npm test           # logic tests (Node runs the TypeScript directly)
npm run build      # typecheck and bundle into dist/
```

| Path | What |
|---|---|
| `app/src/state.ts` | State in Preact signals. `chrome.storage.local` is the source of truth; every change goes through `update()` |
| `app/src/actions.ts` | What the user can do across components: tiles, groups, previews, import, backup |
| `app/src/ui/` | Reusable components, each with its own CSS. Rules in [docs/ui-bible.md](docs/ui-bible.md), every component live at `/ui.html` under `npm run dev` |
| `app/src/views/` | Screens: groups bar, grid, tile and group editors, settings |
| `app/src/background.ts` | Service worker: screenshots, context menu, automatic backup |
| `app/src/i18n/` | Translations: `en.ts` is the source, one file per other language (loaded when chosen); `lang.ts` is the small part the service worker may import |
| `app/src/drive.ts`, `backup.ts`, `sync.ts` | Google Drive backup and browser sync |

Build details and the Google Drive setup for your own build: [app/README.md](app/README.md).

**Releases**: the version lives in `app/public/manifest.json`. Every release gets a `CHANGELOG.md` entry and a tag
`vX.Y.Z`; pushing the tag builds the Web Store zip and attaches it to a GitHub release. To get an equivalent package locally,
run `npm run zip` in `app/` (writes `app/release/zemolu-<version>.zip`). The GitHub release text is that version's `## X.Y.Z - date` section of `app/CHANGELOG.md` (a missing section fails the release), and the release of the highest version is marked Latest.

## License

Copyright (C) 2026 Alex Vakhovski

Zemolu is free software: you can redistribute it and/or modify it under the terms of the GNU General Public License
version 3 as published by the Free Software Foundation. It is distributed WITHOUT ANY WARRANTY. See [LICENSE](LICENSE).
