# Changelog

Versions follow [Semantic Versioning](https://semver.org/). The version in `public/manifest.json` is the source of truth; every release gets a git tag `vX.Y.Z`.

## 0.12.0 - 2026-12-22

### Added
- Board styles, in Settings > Look. A style changes the shape, material, type and motion of the board, and works with every color theme:
  - Classic: flat cards with the title and the site icon inside.
  - Liquid Glass: the menu, the buttons and the tile titles are glass that bends what lies behind it, over a wallpaper in the theme's colors.
  - Calm: no frames, a serif typeface, a menu of plain words. Screenshots stay faded until you point at them.
  - Neobrutalism: black outlines, hard shadows, folder tabs and the group name as a large heading.
  - Tactile: a soft matte material with round shapes that give when pressed.
  - Terminal: a monospace text look with a framed pane, numbered tiles and a status line with the address.
- Every style keeps all your settings. Picking one moves the corner rounding to the value the style was drawn with, and you can change it again.
- Three color themes: Lilac (light), Aurora and Neon (dark). When a style was drawn for another theme, one button under the styles applies it.

### Changed
- The Classic style is reworked, so your board looks different after the update.
- The accent color of the Sand theme is slightly darker, so it is easier to read.
- Corner rounding now goes up to 32px.

### Fixed
- Reordering group tabs no longer deletes the groups hidden under the "more" menu.
- Tiles of groups lost that way come back in a group named "Restored".
- A tile or tab order that you dropped while a preview was being saved is no longer lost.
- A settings file that was edited by hand or saved by a newer version can no longer leave the new tab empty.

## 0.11.3 - 2026-12-16

### Fixed
- A device that has not received your board from browser sync yet no longer replaces the board on your other devices with its empty board or its first edit. Importing a file or restoring from Google Drive there is your choice and is sent at once (and retried if sending fails). Until that device has synced once, the "arrived only partly" banner cannot be dismissed.

## 0.11.2 - 2026-12-16

### Added
- When Google asks you to sign in to Drive again, the banner and the Google Drive card in Settings now name the account Zemolu was connected with, partly hidden (for example ja*****42@example.com), so with several Google accounts you know which one to pick. The card shows the account whenever Drive is connected. An account connected with a version older than 0.10.2 shows no name until you reconnect.
- A device whose board arrived from browser sync only partly now says so after 5 minutes, in the sync card and in a banner that opens the Backup tab, and suggests restoring from Google Drive or importing a file.
- From 80% of the browser sync space, the sync card and a banner warn that a new device may not receive the whole board, and suggest Google Drive backup or Export.

### Fixed
- Browser sync now reaches your other devices when the board is large: before, a second device could wait for the first sync forever while the first one said "Synced". After this update the device that saved the board sends it again once, in a form that arrives.

## 0.11.1 - 2026-12-10

### Fixed
- Switching groups now plays the tiles' staggered entrance in full; before, it could stop a few milliseconds after it started.
- Starting to drag a tile while that entrance is still playing no longer gives a slightly smaller, lower drag image.

## 0.11.0 - 2026-12-09

### Added
- 15 languages: English, Spanish, German, French, Russian, Ukrainian, Italian, Portuguese, Japanese, Simplified Chinese, Hindi, Turkish, Polish, Korean and Indonesian. The page follows the browser language; the new Language setting (Auto or one of the 15, each written in its own language) changes it at once, with no reload, also in other open new tabs and on other devices through sync. Plurals, dates, file sizes and percentages follow the language, tiles sorted by name use its collation, and "Reset settings" puts the language back to Auto.
- The right-click "Add page to Zemolu" item, the name of the first group and the extension name, description and toolbar tooltip are translated too. The menu item and the first group follow the Language setting, not only the browser language; the name and description follow the browser language.
- Warnings and errors Zemolu saves itself (the backup size warning, the browser sync size error, import and Google sign-in errors) are stored as keys and shown in the current language; text saved by an older version is shown as written. The Google Drive folder is still named "Zemolu Backups" in every language.
- Dragging a tile while Order is Name or Most visited now offers to switch to manual order: Switch saves the order you see, in every group, as the manual order and sets Order to Manual; Cancel changes nothing. Dropping a tile on another group's tab still moves it without a question.

### Changed
- A group with fewer tiles than columns (a short single row, the add tile counted) is now centered instead of sitting at the left; tiles keep the width they have in a full row, and groups with a full row look as before. When a tile is added to or removed from a short row, the tiles slide to their new place and a new tile fades in, except when a tile is dragged to another group. Works with Fit to screen. With reduced motion none of this moves, and neither do the neighbours and the dropped tile while dragging tiles or group tabs.
- Saved settings that are out of range are corrected when the page loads: a board with 1, 11 or 12 columns becomes 2 to 10 columns, an unknown tile shape becomes 16:10, an invalid spacing becomes 20px, a saved spacing above 100px becomes 100px and an unknown Order becomes Manual. The Spacing slider now goes up to 100px, and the grid shrinks the spacing when it would leave a tile narrower than 48px.

### Fixed
- A closed Settings panel no longer takes Tab and arrow keys, and closing it puts keyboard focus back on the gear.
- Escape on a confirmation opened from Settings now closes only the confirmation, not Settings.
- While Settings is open, keyboard focus stays inside it and does not wander to the page behind.
- Fit to screen now honors the narrow-window column limits and gap, so a narrow window no longer scrolls when the tiles could fit, it uses the full width, not a strip of minimum-size tiles, when the tiles cannot fit, and it refits when the backup banner appears or goes.
- Icons and emoji on small tiles (many columns, narrow window) shrink with the tile picture instead of being cut off; the site name hides when there is no room.
- A disabled button (for example "No icon" before you pick an icon) no longer reacts to the mouse.
- The scrollbar of a tall dialog now stays inside its rounded corners.
- Theme colours from a restored or imported backup can only be colours: a colour written as an image address is ignored and the page no longer loads that address.
- If the browser cannot save a change made by dragging a tile (a new order, the switch to manual order, a tile moved to another group), you now get a message to reload the page instead of silently losing the change on the next load.

## 0.10.2 - 2026-12-07

### Fixed
- Google Drive background (silent) sign-in refusals now show a readable message ("Google needs you to sign in again.") instead of a raw code, also for a message saved before the update.
- With several Google accounts signed in, the background sign-in now asks for the account you connected (if Google Drive asks you to reconnect, do it once).

## 0.10.1 - 2026-12-07

### Fixed
- Refresh preview no longer jumps over your window: the capture window loads unfocused behind it and comes to the front only for the instant of the screenshot, then your window gets focus back; a capture that hangs is cancelled after 5 seconds and the old image stays.

## 0.10.0 - 2026-12-07

### Added
- "Add page to Zemolu" now lets you choose the group: with two or more groups the context menu item opens a submenu of them (emoji and name, in group order) and follows renames, deletes and reordering; with one group it stays a single item. The new tab page opens on the group the tile went to and highlights the new tile for a moment (not with reduced motion), and the empty-page hint shows the Zemolu icon the way the menu does.
- Backup settings: choose how often the automatic Google Drive backup runs (Daily, Weekly, Monthly or Off; default Weekly) and how many of the newest backups are kept (2, 5 or 10; default 2) in Settings > Backup. Off stops only the automatic backup, "Back up now" still works. Both choices sync with the other settings and travel in backups; older backups and existing installs keep Weekly and 2. Restoring or importing a backup keeps this device's own choices.
- Daily means every 24 hours: whether a backup is due is checked every 15 minutes and at browser start, so it comes within minutes of the interval, not hours after it. Only one backup runs at a time.
- The backup file is read back the way import reads it before it is uploaded; a file that does not pass is never uploaded and the error shows in Settings > Backup (the first five problems, then how many more).
- Lowering Keep does not clear old backups at once: each new backup removes only the one copy it pushes out, and Settings > Backup offers "Delete them" or "Keep them" for any further older copies. "Delete them" checks Drive again, never deletes inside the newest Keep, and keeps the ones that failed so you can retry.
- The automatic backup does not retry while Google sign-in is needed, and waits an hour after a failed attempt; "Back up now" ignores both.
- If the backup is uploaded but removing older copies fails, it still counts as saved and Settings > Backup says the older copies could not be cleaned up. A network failure of the silent sign-in is an ordinary failure, not "sign-in expired", and a copy that another device already deleted is not a failed cleanup. After updating from an older version a stale "sign-in expired" notice is reset once; later updates keep a real one.
- Stronger wipe guard: an older backup with more than twice the tiles of the newest one is never deleted automatically, and Settings > Backup shows a warning once.
- "Delete them" acts only on the copies shown in the notice and never on kept or protected ones; if it leaves protected copies alone it says how many. Disconnecting resets the last-backup time, and so does connecting, so a different Google account is backed up at once and never shows the previous account's notices.

### Fixed
- The page no longer shakes while you drag the Columns slider in Settings: the page scrollbar now has a reserved lane of its own over the background, so it appearing or disappearing as the column count changes no longer shifts the settings panel under the pointer or changes the page width.
- Google Drive backup list: backups are sorted newest first on our side, so the order no longer depends on the Drive response (backup rotation relies on it too), and the newest one is marked with an accent dot and "Latest".
- A failed refresh no longer deletes a tile's image. A screenshot, site icon or share image is replaced only when a new one was actually obtained: if the icon cannot be fetched, the screenshot cannot be taken (bot check, timeout, closed window, site unreachable) or the site has no share image, the current image stays as it was. Switching a tile to Screenshot keeps its old look until the capture succeeds, and "Take screenshot now" no longer changes the tile before the capture. Switching to Emoji and deleting a tile still remove the image.
- A Google Drive request that does not answer is stopped after 20 seconds (60 for the upload and the download of a backup) with the message "Google Drive did not answer in time. Try again later.", so it can no longer block Dismiss, Disconnect, Keep and Delete.

## 0.9.5 - 2026-12-05

### Added
- "Support on Ko-fi" link in the settings footer (opens https://ko-fi.com/alexwaha in a new tab; inline icon, nothing is loaded from the network), a Ko-fi badge in the README and a GitHub Sponsor button via `.github/FUNDING.yml`.

## 0.9.4 - 2026-12-05

### Fixed
- Previews of sites behind a bot check (Cloudflare "Just a moment...", DDoS-Guard) or with a preloader: the screenshot now waits until the page has really settled (stays loaded for 1.5 s, redirects and reloads included, up to 30 s) instead of capturing the first page that loads. Known bot-check pages (English-titled Cloudflare and DDoS-Guard checks) are recognised and not saved as a preview, other interstitials are covered by the quiet period, and a redirect such as `site.com` to `www.site.com` no longer makes the capture fail.

## 0.9.3 - 2026-12-05

### Fixed
- The round add button in the corner no longer covers the last row of tiles: the grid keeps room for it at the bottom (also with the groups bar at the bottom).

## 0.9.2 - 2026-12-05

### Added
- BETA badge next to the name in the settings footer, switched by the `BETA` flag in `SettingsPanel.tsx` (turn it off for 1.0).

## 0.9.1 - 2026-12-05

### Changed
- Author shown as Alex Vakhovski; the settings footer and the extension's homepage link go to https://zemolu.alexwaha.com.

## 0.9.0 - 2026-12-05

### Added
- Each group can have its own theme and background (Edit group > Theme, Background). The theme is any light or dark preset, or custom colors, and is used for that group in light and dark mode alike; "Default" follows Settings > Look. The page shows the picked theme while the editor is open. A group's uploaded background stays on this device, like the one in Settings; its URL is synced and backed up.
- Settings > Look says when the current group has its own theme.
- UI components `ThemePicks` and `PaletteEditor`, shared by Settings and the group editor.

## 0.8.5 - 2026-12-05

### Fixed
- "Show site address" now also hides the address on tiles still waiting for their first screenshot.

## 0.8.4 - 2026-12-05

### Added
- Group tabs that do not fit the groups bar go to a menu behind a "more" button at the end of the bar, on any screen width. The active group always stays visible.

## 0.8.3 - 2026-12-05

### Fixed
- A dark strip along the right edge of the page: the space reserved for the scrollbar is no longer kept when the page does not scroll.
- With centered group tabs on a narrow window, the tabs and the add group button slid under the settings button.
- On narrow windows the settings sheet now spans the full width (it was shifted to the left).
- Scrollbars are thin and follow the theme colors.

## 0.8.2 - 2026-12-05

### Added
- Settings > Tiles > Add button: in the corner (round "+", as before), as the last tile of the grid (a light dashed slot), or hidden. "Show add button: off" from older versions becomes Hidden.

## 0.8.1 - 2026-12-05

### Fixed
- Blurry tile images: screenshots, share images and uploaded pictures are now stored 1280 px wide (was 480) with high-quality downscaling and JPEG quality 0.9. Screenshots taken by older versions are retaken on the next visit to each site.

## 0.8.0 - 2026-12-05

### Changed
- The new tab page is rewritten on Preact 11 with @preact/signals: reusable components in `src/ui/`, screens in `src/views/`, state in `src/state.ts` (chrome.storage.local stays the source of truth), a CSS file per component. Behavior is unchanged.
- The round "+" add button now has the same glass look as the groups bar buttons.
- Export hint says what the file holds: tiles, groups and settings.

### Added
- UI bible: rules in `docs/ui-bible.md`, every component in every state at `ui.html` under `npm run dev`.

## 0.7.3 - 2026-12-05

### Changed
- Extension name: "Zemolu - Speed Dial & Visual Bookmarks" (also shown in Chrome's new tab footer).

## 0.7.2 - 2026-12-04

### Changed
- Group names are limited to 64 characters.

## 0.7.1 - 2026-12-04

### Fixed
- Long group names no longer stretch the groups bar: a tab is at most 14em wide, the rest is cut with an ellipsis, the full name shows on hover.

## 0.7.0 - 2026-12-04

### Added
- Adding a tile: as soon as the URL is typed (any format), the title is filled in and the look is picked: the site's share image (Image) if it has one, otherwise its icon with an offer to take a screenshot. A look the user picks is never overridden.
- A new tile set to Screenshot is captured right after saving, in its own window.
- Icon and emoji tiles show the site address under the picture; Settings > Tiles > "Show site address" turns it off.

### Changed
- Look tabs order: Image, Screenshot, Site icon, Emoji.

## 0.6.10 - 2026-12-04

### Fixed
- Messages (toasts) were hidden behind open dialogs, so errors like "The site has no share image" or "Choose an image" looked like nothing happened. Toasts are now popovers and show above dialogs.

## 0.6.9 - 2026-12-04

### Changed
- Toolbar button tooltip: "Zemolu New Tab" instead of "Open Zemolu".

## 0.6.8 - 2026-12-04

### Changed
- The Group dropdown in the tile editor is styled like the context menu (customizable select, Chrome 135+).
- Empty image drop zones (tile Image look, background) show an image icon and "Drop an image here".

## 0.6.7 - 2026-12-04

### Fixed
- Auto mode: picking or editing a light or dark theme shows it right away while settings are open, even when the system uses the other scheme. Closing settings returns to the system scheme.

## 0.6.6 - 2026-12-04

### Added
- Tile editor, Image look: "Use share image" sets the site's og:image as the tile picture. Screenshots never replace it.

## 0.6.5 - 2026-12-04

### Changed
- Backups and exports hold the board only (tiles, groups, settings), no images: a few KB instead of megabytes. Older backups with images still restore them.
- Restoring keeps this device's previews for tiles that come back unchanged, and the background image.

### Added
- After a restore, Zemolu offers to refresh missing previews: screenshots in their own window, icons fetched again, one tile at a time.

## 0.6.4 - 2026-12-04

### Changed
- Theme settings show only the themes the mode uses: light themes in Light, dark themes in Dark, both in Auto.

## 0.6.3 - 2026-12-04

### Changed
- Tagline "Your sites, in orbit" in the settings footer and on the store graphics (marquee 1400x560, promo 440x280 in `design/`).

## 0.6.2 - 2026-12-04

### Fixed
- Emoji picker was slow to open: it now shows 40 emoji (8 x 5) and adds 40 more as it scrolls, instead of building all ~1900 buttons.

## 0.6.1 - 2026-12-04

### Changed
- "Refresh preview" opens the site in its own 1280x800 window instead of a tab and closes it after the screenshot: the user's tabs stay untouched and previews have one size.

## 0.6.0 - 2026-12-04

### Added
- Themes: three light (Zemolu, Sand, Paper) and three dark (Zemolu, Graphite, Forest), plus a custom light and a custom dark theme. A theme is seven colors: background, tiles and panels, text, accent, groups bar, groups bar text, active group; the rest is mixed from them. Text on the accent and on the active group turns light or dark by itself.
- Groups bar: position (top, bottom) and alignment (left, center, right) are separate settings.
- Toolbar button: the icon is no longer grey, a click opens a new Zemolu tab.

### Changed
- A background color picked in 0.5.x becomes the custom theme with that background; untouched defaults stay on the Zemolu theme.
- Old groups bar positions migrate: top left, top center, bottom (centered).

## 0.5.1 - 2026-12-04

### Changed
- Screenshots and share images are centered in tiles and in the editor preview, horizontally and vertically (were pinned to the top).

## 0.5.0 - 2026-12-04

### Added
- Full emoji set (Unicode 15, ~1900 emoji) with search and categories, shared by tiles and groups. Loaded on demand as a separate file. Generated from emojibase-data: `npm run emoji`.
- Groups can have an emoji shown before the name; it syncs between browsers.

### Fixed
- Emoji grid scrolled sideways.
- A new tile could lose its fetched page title when its share image arrived at the same time.

### Dev
- `npm run dev` fetches site icons and share images through the dev server, so "Refresh icon", new tile previews and "Refresh preview" (share image only, screenshots need the extension) work in the demo.

## 0.4.0 - 2026-12-04

### Build
- Repository split into `app/` (extension), `design/` (logo, store graphics), `docs/`.
- Extension rewritten in TypeScript, built with Vite into `app/dist` (load unpacked from there). Dev server with a `chrome.*` mock: `npm run dev`. Tests run on Node directly: `npm test`.

### Added
- Tile look picker: screenshot, site icon, emoji or own image. Emoji tiles sync between browsers.
- Screenshot previews fall back to the page's og:image when the page cannot be captured; new tiles show it right away.
- "Refresh icon" for icon tiles, icon fetched from the site's own declared icons.
- Images can be dropped on the background and tile preview fields.
- "Fit to screen": tiles shrink (not below 110 px) so a group fits the window without scrolling.
- Groups bar position (top left, top center, bottom) and size (S, M, L).
- Title alignment: right.
- Round "+" add button that is always visible; replaces the add tile at the end of the grid.
- Close buttons on all dialogs; clicking outside a dialog closes it.
- Reset settings to defaults.
- Logo, version and author in the settings panel. Extension icons from the new logo.

### Changed
- Width setting is in % of the window (40-100, step 5) instead of px.
- Light and dark themes share one palette of logo colors; amber second accent on small details (slider knobs, active tab mark, drag and drop).
- Tile titles and the empty-group text pick light or dark text from the background color, so custom background colors stay readable. Groups bar is more opaque for the same reason.
- Drag and drop rewritten: hand cursor, tiles and groups move aside live while dragging, tiles can be dropped on a group tab.
- Group dropdown in the tile editor has its own chevron with proper padding.

### Fixed
- "null" shown in the Browser sync and Google Drive cards.
- Layout and settings panel jumping when the scrollbar appears or disappears (e.g. switching 3 and 4 columns).
- "Refresh preview" silently did nothing when the site changed its URL right after loading.

## 0.3.0 - 2026-12-04

### Changed
- Default background is a soft gradient built from the theme background color: light to teal tint in the light theme, navy to deep navy in the dark theme. Custom colors get the same gradient.
- Active group tab is filled with the accent color.
- Tiles without a preview use the neutral surface color instead of a per-site color, with a shadow by default and an accent ring on hover.

## 0.2.0 - 2026-12-04

### Changed
- Light and dark themes use the Zemolu logo palette: navy text and outlines, teal accent, amber warnings.
- Default background colors: light `#e9eef3`, dark `#10243a`. Saved 0.1.0 default colors migrate automatically, custom colors stay.
- Primary buttons and menu hover use `--on-accent` so text stays readable on the teal accent in the dark theme.

## 0.1.0 - 2026-12-04

- Initial version: groups and tiles, drag and drop, site previews, light/dark/auto theme, Speed Dial 2 import, JSON export/import, browser sync, Google Drive backup.
