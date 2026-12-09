# Zemolu 0.11.0: Chrome Web Store listing text

Paste each block below into the matching field of the Chrome Web Store dashboard. The store shows plain text only, so the blocks use short paragraphs and "- " lines.

## Short description

Current `extDescription` (`app/public/_locales/en/messages.json`), 93 characters, under the 132 limit:

```
New tab shortcuts with groups, site previews, browser sync and automatic Google Drive backup.
```

Kept as is. It is accurate for 0.11.0, so no change to the 16 `_locales/*/messages.json` files is needed.

Optional longer candidate (126 characters). Adopting it means updating `extDescription` in all 16 locales:

```
Speed dial new tab with groups, real site previews, themes, browser sync and automatic Google Drive backup. 15 languages.
```

## Detailed description

```
Zemolu replaces the Chrome new tab page with a speed dial: your sites as tiles with previews, sorted into groups. It is for people who open the same sites every day and want them one click away, in a layout they control.

TILES AND GROUPS
- Groups appear as tabs at the top or bottom of the page, each with an optional emoji. Tabs that do not fit go to a menu.
- Drag tiles to reorder them, or drop a tile on a group tab to move it there.
- Sort by manual order, name or most visited. If you drag a tile while a sort is on, Zemolu offers to switch to manual order.
- Right-click any page and choose "Add page to Zemolu" to add it to the group you pick.

PREVIEWS
- The default tile is a real screenshot of the site's first screen, taken when you visit the site.
- If a screenshot cannot be taken, Zemolu uses the site's share image (og:image).
- You can also pick the site icon, an emoji or your own image for any tile.

LOOK AND LAYOUT
- Light, dark or auto theme, with presets and custom colors. Each group can have its own theme and background.
- Background image with adjustable dimming.
- Set columns, width, spacing, tile shape and title alignment, or fit the group to the window. A short row of tiles is centered.

YOUR DATA
- Browser sync keeps tiles, groups and settings with your browser account.
- Automatic backup to your own Google Drive: daily, weekly, monthly or off, keeping the 2, 5 or 10 newest copies. Zemolu uses the drive.file scope, so it can only see the files it created.
- Import from Speed Dial 2 or a JSON file. Export your board to JSON at any time.

LANGUAGES
English, Spanish, German, French, Russian, Ukrainian, Italian, Portuguese, Japanese, Simplified Chinese, Hindi, Turkish, Polish, Korean and Indonesian. Zemolu follows your browser language; change it in Settings > Look.

PRIVACY
No Zemolu servers, no accounts, no analytics. The extension talks only to the sites you add, to read their title, icon and share image, and to your Google Drive if you connect it.

Zemolu works from the keyboard and respects the reduced motion setting.

Feedback and details: https://zemolu.alexwaha.com
```

Length: about 2,300 characters (within the 1,500 to 2,500 target).

## What's new in 0.11.0

```
- 15 interface languages. Zemolu follows your browser language; pick another in Settings > Look > Language, applied at once.
- The right-click "Add page to Zemolu" item and the first group's name are translated too.
- Dragging a tile while sorted by Name or Most visited now offers to switch to manual order.
- A short row of tiles is centered, and tiles slide into place when you add or remove one.
- Settings no longer lets Tab and arrow keys reach the page behind it, and closing it returns focus to the gear.
- Fit to screen respects narrow windows, and icons and emoji on small tiles no longer get cut off.
```
