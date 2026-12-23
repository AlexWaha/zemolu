# Zemolu product summary (release 0.11.0)

For the landing page team. Describes what the product does today. Zemolu - Speed Dial & Visual Bookmarks, by Alex Vakhovski. Site: https://zemolu.alexwaha.com. The project is in public beta.

## Pitch

Zemolu replaces the Chrome new tab page with a speed dial: your sites as tiles with previews, sorted into groups, each group able to have its own theme. A tile shows a real screenshot of the site's first screen, taken when you visit it. Tiles sync through your browser account and back up to your own Google Drive. There are no Zemolu servers, no accounts and no analytics. The tagline is "Your sites, in orbit."

## Features

### Tiles and groups
- Groups as tabs: at the top or bottom, aligned left, center or right, in three sizes. Each group has an optional emoji. Tabs that do not fit go to a "more" menu.
- Drag and drop: reorder tiles and groups; drop a tile on a group tab to move it.
- Sorting: manual, by name, or by most visited. Dragging a tile under Name or Most visited offers to switch to manual order and save the order you see.
- Right-click "Add page to Zemolu" on any page; with several groups it offers a submenu to choose one.
- Adding a tile fills in the title and picks a look automatically.
- Add button: in the corner, as the last tile, or hidden. Tiles can open in a new tab.

### Previews
- Screenshot of the site's first screen, taken when you visit the site and refreshed on later visits. "Refresh preview" retakes it on demand.
- Fallback to the site's share image (og:image) when a screenshot cannot be taken.
- Other looks per tile: site icon, emoji, or your own image (upload, paste or drop).
- A failed refresh keeps the current image.

### Look and layout
- Styles: six looks of the board (Classic, Liquid Glass, Calm, Neobrutalism, Tactile, Terminal) that change shapes, materials and type, not only colors. Every color theme and every layout setting works in each style; Settings and dialogs keep one look.
- Themes: light, dark or auto (follows the system). Four light and five dark presets, plus a custom light and a custom dark theme made of seven colors.
- Per-group theme and background.
- Background image with dimming.
- Layout: 2 to 10 columns, width 40 to 100 percent of the window, spacing, tile shape (16:10, 16:9, 4:3, 1:1), corner radius, shadow, title alignment, optional titles and site address.
- Fit to screen shrinks tiles so a group fits without scrolling. A short single row of tiles is centered and slides when tiles are added or removed.
- Accessibility: keyboard navigation, focus kept inside Settings while it is open, reduced motion respected.

### Your data
- Browser sync: tiles, groups and settings through the browser account (compact data; images other than emoji stay on the device).
- Google Drive backup: daily, weekly (default), monthly or off, plus "Back up now". Keeps the 2 (default), 5 or 10 newest copies. Restore from a list in Settings. Backups hold tiles, groups and settings, not images; after a restore Zemolu offers to take the previews again.
- Safety: an older backup with more than twice the tiles of the newest is never deleted automatically, and a backup file is checked before upload.
- Import from Speed Dial 2 or a Zemolu JSON file; export to JSON.

### Languages
Fifteen: English, Spanish, German, French, Russian, Ukrainian, Italian, Portuguese, Japanese, Simplified Chinese, Hindi, Turkish, Polish, Korean and Indonesian. Zemolu follows the browser language. Settings > Look > Language switches it at once, with no reload, and the choice syncs to other devices. The right-click menu item and the first group's name follow that setting.

## Privacy and permissions

Everything stays in the browser. Zemolu has no server. It contacts only the sites you add (to read their title, icon and share image) and, if you connect it, Google Drive. No analytics or tracking code is in the extension. Google Drive access uses the `drive.file` scope, so Zemolu sees only files it created, in a "Zemolu Backups" folder. When Drive is connected, the Google account email is kept on the device and used only as a sign-in hint. Full policy: https://zemolu.alexwaha.com/privacy/

| Permission | Why it is requested |
|---|---|
| Access to all sites | Read a site's title, icon and share image when you add it, and take its screenshot when you visit it. |
| `storage`, `unlimitedStorage` | Keep tiles, groups, settings and preview images on this device. |
| `identity` | Sign in to Google Drive for backups, only when you connect it. |
| `alarms` | Check on a schedule whether an automatic backup is due. |
| `contextMenus` | The "Add page to Zemolu" item. |
| `favicon` | Site icons from the browser's own cache. |

## New in 0.11.0

- 15 interface languages with a Language setting that applies at once and syncs between devices.
- Translated right-click menu item, first group name and extension name and description.
- Dragging a tile under Name or Most visited sort offers to switch to manual order.
- Short rows of tiles are centered and animate when tiles are added or removed (not with reduced motion).
- Keyboard fixes: a closed Settings panel no longer takes Tab or arrow keys, focus returns to the gear, Escape closes only a confirmation.
- Fit to screen and small-tile fixes for narrow windows.

## Install

Chrome Web Store: https://chromewebstore.google.com/detail/zemolu-speed-dial-visual/bjiiinfheifkfjolemfogfdmlepdnagj

## Do not claim

- Do not say "no libraries" or "zero dependencies". The page is built on Preact; the accurate claim is no tracking, no analytics and no Zemolu servers.
- Do not give user counts, ratings, reviews or benchmark numbers. None exist in the project sources.
- Do not say previews always work. Sites behind a bot check may fall back to the share image or keep the old image.
- Do not say backups include images. They hold tiles, groups and settings only.
- Do not say Zemolu syncs to non-Chrome sync services or works on mobile. Sync uses the browser account; it is a Chrome extension (other Chromium browsers load it from the extensions page).
- Do not say it can read or back up your whole Google Drive. It sees only its own files.
- Do not say the Drive backup is on by default without connecting. The user connects Google Drive first.
- Do not call it a full bookmark manager. It has no folders tree, no browser bookmarks import and no search across the web; the import sources are Speed Dial 2 and Zemolu JSON.
- Do not say "stable 1.0". The current state is public beta.
