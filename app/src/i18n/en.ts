// English source table for Zemolu.
//
// Reading guide for translators:
// - Keys are flat: <screen>.<name>. The comment above each key says where the text appears and what kind
//   of control it is (button, toast, confirm, hint, menu item, label, tooltip, placeholder).
// - {name} is a placeholder. Keep it verbatim, never translate or reformat it, and keep every placeholder
//   that the English text has. Word order around a placeholder may change.
// - A plural entry is an object. Provide the CLDR plural forms your language needs (Intl.PluralRules):
//   one, two, few, many, other. `other` is required and is the fallback. {count} must be in every form.
// - Brand names stay as written: Zemolu, Google Drive, Chrome, Ko-fi, Speed Dial 2.
// - Texts that embed a user-typed name ({title}, {group}) must not need grammatical agreement with that
//   name, so the name is always quoted or placed in a position that needs no declension.
// - Limits ("aim for N chars") are soft targets for tight UI. The settings panel is 460 px wide, dialogs
//   520 px (confirm dialog 380 px), body text 14 px, segmented controls 13 px.
// - No em dash or en dash anywhere. Use a plain hyphen.

export interface Plural {
  one?: string;
  two?: string;
  few?: string;
  many?: string;
  other: string;
}

export type Entry = string | Plural;

export const en = {
  // ---------------------------------------------------------------- common (shared by several screens)

  // Default label of the confirm button in a yes/no dialog when the caller gives none. Button. Aim for 10 chars or fewer.
  'common.ok': 'OK',
  // Cancel button in every dialog (tile editor, group editor, confirm). Button. Aim for 14 chars or fewer.
  'common.cancel': 'Cancel',
  // Submit button of the tile editor and the group editor. Button. Aim for 14 chars or fewer.
  'common.save': 'Save',
  // Delete: red button in the tile and group editors, confirm button of delete questions, item in the tile and group right-click menus. Aim for 14 chars or fewer.
  'common.delete': 'Delete',
  // Edit: item in the tile and group right-click menus. Menu item. Aim for 20 chars or fewer.
  'common.edit': 'Edit',
  // Tooltip and screen reader name of the X button that closes the settings panel and dialogs. Tooltip. Aim for 20 chars or fewer.
  'common.close': 'Close',
  // Button that opens a file picker to choose an image from the computer (tile editor, group editor, background in settings). Button. Aim for 14 chars or fewer.
  'common.upload': 'Upload',
  // Button that clears the chosen image (group editor, background in settings). Button. Aim for 14 chars or fewer.
  'common.remove': 'Remove',
  // Button that signs in to Google again (banner and Google Drive card). Button. Aim for 16 chars or fewer.
  'common.reconnect': 'Reconnect',
  // Left of three alignment choices (titles alignment, groups bar alignment). Segmented control option, 3 side by side. Aim for 10 chars or fewer.
  'common.left': 'Left',
  // Center of three alignment choices (titles alignment, groups bar alignment). Segmented control option. Aim for 10 chars or fewer.
  'common.center': 'Center',
  // Right of three alignment choices (titles alignment, groups bar alignment). Segmented control option. Aim for 10 chars or fewer.
  'common.right': 'Right',
  // Row label of the alignment choice: of the tile titles (Tiles tab) and of the group tabs (Layout tab). Label in the settings panel. Aim for 16 chars or fewer.
  'common.alignment': 'Alignment',
  // Placeholder of the text field where a link to a background image is pasted (group editor, Look tab). Placeholder. Aim for 24 chars or fewer.
  'common.pasteImageUrl': 'Paste image URL',

  // ---------------------------------------------------------------- app shell

  // Title of the browser tab of the new tab page (document.title), shown in the tab strip. Aim for 24 chars or fewer.
  'app.tabTitle': 'New Tab',

  // ---------------------------------------------------------------- add tile button (corner + and last tile in the grid)

  // Tooltip of the round + button in the corner and of the "add" tile at the end of the grid. Tooltip. Aim for 24 chars or fewer.
  'fab.addTile': 'Add tile',

  // ---------------------------------------------------------------- empty grid

  // Text shown in the empty grid when the add button is in the corner. {menu} is the name of the right-click menu item (already translated, shown in quotes, do not translate it here). Whole sentence, two lines at most.
  'grid.emptyCorner': 'No tiles yet. Press + or right-click any page and choose "{menu}".',
  // Text shown in the empty grid when there is no corner button. {menu} is the name of the right-click menu item. Whole sentence, two lines at most.
  'grid.emptyMenuOnly': 'No tiles yet. Right-click any page and choose "{menu}".',

  // ---------------------------------------------------------------- banner above the tiles

  // Banner text when the Google Drive sign-in expired and automatic backup is paused. Banner message, one or two lines.
  'banner.driveExpired': 'Google Drive backup is paused: sign-in expired.',
  // Same banner when the connected Google account is known, so the user can pick the right one in the Google account chooser. {account} is the account email with the middle hidden, for example ja*****42@example.com: keep it as is, never translate or reformat it. Keep "Google Drive". Banner message, one or two lines.
  'banner.driveExpiredAccount': 'Google Drive backup is paused: sign-in expired. Account: {account}',
  // Button in the banner that hides the warning. Button. Aim for 14 chars or fewer.
  'banner.dismiss': 'Dismiss',
  // Button in the sync banners that opens the Backup tab of the settings. Normally the same word as the tab name settings.tabBackup; use wording that leads to the settings when the tab name would read ambiguously on a button (e.g. ru, uk, pl). Button. Aim for 14 chars or fewer.
  'banner.openBackup': 'Open backup',

  // ---------------------------------------------------------------- groups bar (top or bottom of the page)

  // Tooltip of the button that opens a menu with the group tabs that do not fit. Tooltip. Aim for 24 chars or fewer.
  'groups.more': 'More groups',
  // Tooltip of the + button that opens the add group dialog. Tooltip. Aim for 24 chars or fewer.
  'groups.add': 'Add group',
  // Tooltip of the gear button that opens or closes the settings panel. Tooltip. Aim for 24 chars or fewer.
  'groups.settings': 'Settings',

  // ---------------------------------------------------------------- tile right-click menu (Edit and Delete are common.*)

  // Menu item on a tile: opens the site in a new background tab right now. Not the same as the setting tiles.openInNewTab. Menu item. Aim for 24 chars or fewer.
  'tile.menuOpenNewTab': 'Open in new tab',
  // Menu item on a tile: takes a new screenshot of the site. Shown only for tiles with a screenshot. Menu item. Aim for 24 chars or fewer.
  'tile.menuRefreshPreview': 'Refresh preview',
  // Menu item on a tile that shows the site icon: downloads the icon again. Menu item. Aim for 24 chars or fewer.
  'tile.menuRefreshIcon': 'Refresh icon',

  // ---------------------------------------------------------------- tile editor dialog

  // Title of the dialog for a new tile. Dialog heading. Aim for 24 chars or fewer.
  'tileEditor.addTitle': 'Add tile',
  // Title of the dialog when an existing tile is edited. Dialog heading. Aim for 24 chars or fewer.
  'tileEditor.editTitle': 'Edit tile',
  // Label above the field for the site address. Keep "URL" if that is the common term in your language. Field label. Aim for 16 chars or fewer.
  'tileEditor.url': 'URL',
  // Label above the field for the tile name. Field label. Aim for 16 chars or fewer.
  'tileEditor.title': 'Title',
  // Placeholder of the title field: if left empty, the site title is used. Placeholder. Aim for 32 chars or fewer.
  'tileEditor.titlePlaceholder': 'Taken from the page if empty',
  // Label above the drop-down that chooses which group the tile belongs to. Field label. Aim for 16 chars or fewer.
  'tileEditor.group': 'Group',
  // Label above the choice of how the tile picture is made (image, screenshot, site icon, emoji). Not the settings tab "Look" (settings.tabLook). Field label. Aim for 16 chars or fewer.
  'tileEditor.look': 'Look',
  // First option of the picture choice: a picture the user provides (upload, link or share image). Segmented control option, 4 side by side. Aim for 10 chars or fewer.
  'tileEditor.lookImage': 'Image',
  // Option of the picture choice: a screenshot of the site. Segmented control option. Aim for 10 chars or fewer.
  'tileEditor.lookScreenshot': 'Screenshot',
  // Option of the picture choice: the small icon (favicon) of the site. Segmented control option. Aim for 10 chars or fewer.
  'tileEditor.lookSiteIcon': 'Site icon',
  // Option of the picture choice: an emoji. Segmented control option. Aim for 10 chars or fewer.
  'tileEditor.lookEmoji': 'Emoji',
  // Hint under the Screenshot option when an existing tile is edited. Hint, up to three lines.
  'tileEditor.shotHintEdit': 'Taken automatically when you open the site. If the page cannot be captured, its share image is used.',
  // Hint under the Screenshot option when a new tile is added. Hint, up to two lines.
  'tileEditor.shotHintNew': 'Taken right after you save: the site opens for a moment in its own window.',
  // Button that takes a screenshot immediately (edit mode only). Button. Aim for 28 chars or fewer.
  'tileEditor.takeShot': 'Take screenshot now',
  // Hint under the Site icon option. Hint, one line.
  'tileEditor.iconHint': 'The icon the site declares for itself.',
  // Button that downloads the site icon again. Not the tile menu item tile.menuRefreshIcon. Button. Aim for 20 chars or fewer.
  'tileEditor.refreshIcon': 'Refresh icon',
  // Hint shown when the site has no share image and the icon was picked instead. Hint, up to three lines.
  'tileEditor.noShareHint': 'This site has no share image. A screenshot of its first screen may look better.',
  // Button next to that hint: switches the picture to a screenshot. Button. Aim for 32 chars or fewer.
  'tileEditor.takeShotInstead': 'Take a screenshot instead',
  // Placeholder of the field next to the emoji list: the user can paste any emoji. Placeholder. Aim for 24 chars or fewer.
  'tileEditor.emojiPlaceholder': 'Or paste any emoji',
  // Placeholder of the field for a link to the tile picture. Placeholder. Aim for 20 chars or fewer.
  'tileEditor.imageUrlPlaceholder': 'Image URL',
  // Button that takes the picture the site shows in link previews. Button. Aim for 22 chars or fewer.
  'tileEditor.useShareImage': 'Use share image',
  // Hint under the share image button. "og:image" is a technical name, keep it as is. Hint, up to two lines.
  'tileEditor.shareImageHint': 'The share image is the picture the site shows in link previews (og:image).',
  // Toast when the user asks for an icon or a share image before typing the address. Toast, one line.
  'tileEditor.enterUrl': 'Enter the URL first',
  // Toast when the site has no share image. Toast, one line.
  'tileEditor.noShareImage': 'The site has no share image',
  // Toast when the Emoji option is chosen but no emoji was picked and the user presses Save. Toast, one line.
  'tileEditor.pickEmoji': 'Pick an emoji',
  // Toast when the Image option is chosen but no image was given and the user presses Save. Toast, one line.
  'tileEditor.chooseImage': 'Choose an image',

  // ---------------------------------------------------------------- group editor dialog

  // Title of the dialog for a new group. Dialog heading. Aim for 24 chars or fewer.
  'groupEditor.addTitle': 'Add group',
  // Title of the dialog when an existing group is edited. The Look tab hint (look.groupThemeHint) quotes it. Dialog heading. Aim for 24 chars or fewer.
  'groupEditor.editTitle': 'Edit group',
  // Label above the group name field. Not the sort option tiles.sortName. Field label. Aim for 16 chars or fewer.
  'groupEditor.name': 'Name',
  // Label above the group icon (an emoji shown before the name). Field label. Aim for 16 chars or fewer.
  'groupEditor.icon': 'Icon',
  // Hint next to the icon preview. Hint, one line.
  'groupEditor.iconHint': 'Shown before the group name',
  // Button that removes the group emoji. Button, small. Aim for 16 chars or fewer.
  'groupEditor.noIcon': 'No icon',
  // Label above the theme (colors) choice of the group. Not the Look tab section. Field label. Aim for 16 chars or fewer.
  'groupEditor.theme': 'Theme',
  // Hint under the group theme choice. "Settings" is the name of the settings panel (settings.title). Hint, up to three lines.
  'groupEditor.themeHint': 'Default follows Settings. Any other theme is used for this group in light and dark mode alike.',
  // Label above the group background image area. Not the color label palette.bg and not the Look tab section. Field label. Aim for 16 chars or fewer.
  'groupEditor.background': 'Background',
  // Hint under the group background when a global background image exists. "Settings" is the settings panel. Hint, up to two lines.
  'groupEditor.bgHintGlobal': 'Without its own image the group uses the background from Settings.',
  // Hint under the group background when there is no global image. Hint, up to two lines.
  'groupEditor.bgHintTheme': 'Without an image the group shows its theme colors.',

  // ---------------------------------------------------------------- theme names (color presets and choices)

  // Name of the "follow the current settings" choice in the group theme picker. Theme chip. Aim for 12 chars or fewer.
  'theme.default': 'Default',
  // Name of the user-defined colors choice (group theme picker and Look tab). Theme chip. Aim for 12 chars or fewer.
  'theme.custom': 'Custom',
  // Name of a light preset theme (warm beige). Theme chip. Aim for 12 chars or fewer. The preset "Zemolu" is a brand name and has no key.
  'theme.sand': 'Sand',
  // Name of a light preset theme (neutral light grey). Theme chip. Aim for 12 chars or fewer.
  'theme.paper': 'Paper',
  // Name of a dark preset theme (neutral dark grey). Theme chip. Aim for 12 chars or fewer.
  'theme.graphite': 'Graphite',
  // Name of a dark preset theme (dark green). Theme chip. Aim for 12 chars or fewer.
  'theme.forest': 'Forest',
  // Name of a light preset theme (soft violet). Theme chip. Aim for 12 chars or fewer.
  'theme.lilac': 'Lilac',
  // Name of a dark preset theme (violet night with pink accent, like polar lights). Theme chip. Aim for 12 chars or fewer.
  'theme.aurora': 'Aurora',
  // Name of a dark preset theme (black with a bright lime accent). Theme chip. Aim for 12 chars or fewer.
  'theme.neon': 'Neon',

  // ---------------------------------------------------------------- Board styles (shape, material and type of the board; not colors)

  // Name of the default style: flat cards. Chip under a tiny preview, 3 side by side. Aim for 14 chars or fewer.
  'style.classic': 'Classic',
  // Name of the style with refracting glass, after the material of that name in Apple's systems. Chip, 3 side by side. Aim for 14 chars or fewer.
  'style.glass': 'Liquid Glass',
  // Name of a quiet style: no frames, a serif face, faded pictures. Chip, 3 side by side. Aim for 14 chars or fewer.
  'style.calm': 'Calm',
  // Name of the web design trend with black outlines and hard shadows. Chip, 3 side by side. Aim for 16 chars or fewer.
  'style.brutal': 'Neobrutalism',
  // Name of a soft matte style that looks pleasant to press. Chip, 3 side by side. Aim for 14 chars or fewer.
  'style.tactile': 'Tactile',
  // Name of a style like a computer terminal window: monospace text in a frame. Chip, 3 side by side. Aim for 14 chars or fewer.
  'style.terminal': 'Terminal',

  // ---------------------------------------------------------------- custom palette editor (seven color rows)

  // Row label: the page background color (a color, not an image). Label with a color swatch. Aim for 20 chars or fewer.
  'palette.bg': 'Background',
  // Row label: the color of tiles and panels. Label with a color swatch. Aim for 22 chars or fewer.
  'palette.surface': 'Tiles and panels',
  // Row label: the text color. Label with a color swatch. Aim for 16 chars or fewer.
  'palette.text': 'Text',
  // Row label: the accent color (buttons, highlights). Label with a color swatch. Aim for 16 chars or fewer.
  'palette.accent': 'Accent',
  // Row label: the background color of the groups bar. Label with a color swatch. Aim for 22 chars or fewer.
  'palette.navBg': 'Groups bar',
  // Row label: the text color of the groups bar. Label with a color swatch. Aim for 24 chars or fewer.
  'palette.navText': 'Groups bar text',
  // Row label: the color of the selected group tab. Label with a color swatch. Aim for 22 chars or fewer.
  'palette.navActive': 'Active group',

  // ---------------------------------------------------------------- emoji picker

  // Placeholder of the search box above the emoji grid. Placeholder. Aim for 20 chars or fewer.
  'emoji.search': 'Search emoji',
  // Emoji category heading no. 0 (smiley faces). Heading inside the emoji grid. Aim for 24 chars or fewer.
  'emoji.cat0': 'Smileys',
  // Emoji category heading no. 1 (people and body). Heading. Aim for 24 chars or fewer.
  'emoji.cat1': 'People',
  // Emoji category heading no. 2. Heading. Aim for 24 chars or fewer.
  'emoji.cat2': 'Animals & nature',
  // Emoji category heading no. 3. Heading. Aim for 24 chars or fewer.
  'emoji.cat3': 'Food & drink',
  // Emoji category heading no. 4. Heading. Aim for 24 chars or fewer.
  'emoji.cat4': 'Travel & places',
  // Emoji category heading no. 5 (sports and hobbies). Heading. Aim for 24 chars or fewer.
  'emoji.cat5': 'Activities',
  // Emoji category heading no. 6 (everyday objects). Heading. Aim for 24 chars or fewer.
  'emoji.cat6': 'Objects',
  // Emoji category heading no. 7 (signs and symbols). Heading. Aim for 24 chars or fewer.
  'emoji.cat7': 'Symbols',
  // Emoji category heading no. 8 (country and other flags). Heading. Aim for 24 chars or fewer.
  'emoji.cat8': 'Flags',

  // ---------------------------------------------------------------- image drop area

  // Text with an image icon inside every empty image drop area (tile editor, group editor, background in settings). Placeholder text, one line. Aim for 28 chars or fewer.
  'drop.hint': 'Drop an image here',

  // ---------------------------------------------------------------- settings panel shell

  // Heading of the settings side panel. Aim for 20 chars or fewer.
  'settings.title': 'Settings',
  // Tab: layout of the page (columns, width, groups bar). Tab, 4 side by side in a 460 px panel. Aim for 10 chars or fewer.
  'settings.tabLayout': 'Layout',
  // Tab: tile appearance and behavior. Tab. Aim for 10 chars or fewer.
  'settings.tabTiles': 'Tiles',
  // Tab: colors, themes and page background. Not the tile editor field tileEditor.look or the language setting. Tab. Aim for 10 chars or fewer.
  'settings.tabLook': 'Look',
  // Tab: browser sync, Google Drive backup, export and import. Tab. Aim for 10 chars or fewer.
  'settings.tabBackup': 'Backup',
  // Small badge next to the product name in the panel footer. Badge, one word. Aim for 8 chars or fewer.
  'settings.beta': 'Beta',
  // Slogan in the panel footer under the name, before the author. A slogan: translate freely, keep it short. Aim for 28 chars or fewer.
  'settings.tagline': 'Your sites, in orbit.',
  // Word before the author name link in the footer, as in "By Alex Vakhovski". Translate so it reads right before a name, for example "Author:". Aim for 12 chars or fewer.
  'settings.by': 'By',
  // Button in the panel footer that restores every setting to its default. Button, small. Aim for 18 chars or fewer.
  'settings.reset': 'Reset settings',
  // Link button in the panel footer to the Ko-fi donation page. Keep "Ko-fi". Button with an icon. Aim for 24 chars or fewer.
  'settings.kofi': 'Support on Ko-fi',
  // Label of the drop-down that chooses the interface language. Row label. Aim for 16 chars or fewer.
  'settings.language': 'Language',
  // First option of the language drop-down: use the language of the browser. The 15 languages after it are written in their own language and are never translated. Drop-down option. Aim for 28 chars or fewer.
  'settings.languageAuto': 'Auto (browser language)',

  // ---------------------------------------------------------------- Layout tab

  // Row label of the slider for the number of tile columns. Label next to a slider, about 104 px wide. Aim for 14 chars or fewer.
  'layout.columns': 'Columns',
  // Row label of the slider for the width of the tile area. Label next to a slider. Aim for 14 chars or fewer.
  'layout.width': 'Width',
  // Small hint under the Width label: the width is a share of the window width. Hint, one short line. Aim for 20 chars or fewer.
  'layout.widthHint': 'Of the window',
  // Row label of the slider for the gap between tiles. Label next to a slider. Aim for 14 chars or fewer.
  'layout.spacing': 'Spacing',
  // Row label of the switch that makes tiles fit the screen without scrolling. Switch label. Aim for 22 chars or fewer.
  'layout.fitScreen': 'Fit to screen',
  // Hint under the Fit to screen label. Hint, up to two lines.
  'layout.fitScreenHint': 'Shrink tiles so a group fits without scrolling',
  // Row label of the switch that vertically centers the tiles. Switch label. Aim for 22 chars or fewer.
  'layout.centerVertically': 'Center vertically',
  // Hint under the Center vertically label. Hint, up to two lines.
  'layout.centerVerticallyHint': 'Keep tiles in the middle of the screen',
  // Section title (shown in capitals) for the settings of the bar with group tabs. Section heading. Aim for 22 chars or fewer.
  'layout.groupsBar': 'Groups bar',
  // Row label for the placement of the groups bar (top or bottom of the page). Row label. Aim for 14 chars or fewer.
  'layout.position': 'Position',
  // Option: groups bar at the top of the page. Segmented control option. Aim for 10 chars or fewer.
  'layout.top': 'Top',
  // Option: groups bar at the bottom of the page. Segmented control option. Aim for 10 chars or fewer.
  'layout.bottom': 'Bottom',
  // Row label for the size of the groups bar (small, medium, large). Row label. Aim for 14 chars or fewer.
  'layout.size': 'Size',
  // Option: small groups bar. One letter in English. Use the usual short size abbreviation of your language (for CJK one character). Segmented control option. Aim for 3 chars or fewer.
  'layout.sizeS': 'S',
  // Option: medium groups bar. Segmented control option. Aim for 3 chars or fewer.
  'layout.sizeM': 'M',
  // Option: large groups bar. Segmented control option. Aim for 3 chars or fewer.
  'layout.sizeL': 'L',

  // ---------------------------------------------------------------- Tiles tab

  // Section title (shown in capitals) for the tile picture settings. Section heading. Aim for 22 chars or fewer.
  'tiles.sectionPreview': 'Preview',
  // Row label for the aspect ratio choice (16:10, 16:9, 4:3, 1:1). Row label. Aim for 14 chars or fewer.
  'tiles.shape': 'Shape',
  // Row label of the slider for how round the tile corners are. Label next to a slider. Aim for 14 chars or fewer.
  'tiles.radius': 'Corner radius',
  // Row label of the switch for the tile shadow. Switch label. Aim for 22 chars or fewer.
  'tiles.shadow': 'Shadow',
  // Section title (shown in capitals) for the settings of the tile names under the picture. Section heading. Aim for 22 chars or fewer.
  'tiles.sectionTitles': 'Titles',
  // Row label of the switch that shows or hides tile names. Switch label. Aim for 22 chars or fewer.
  'tiles.showTitles': 'Show titles',
  // Row label of the switch that shows the site address on tiles. Switch label. Aim for 26 chars or fewer.
  'tiles.showHost': 'Show site address',
  // Hint under Show site address: the address appears only on tiles that have no screenshot; the Terminal style (style.terminal) shows it on all tiles. Hint, up to two lines.
  'tiles.showHostHint': 'On tiles without a screenshot, and on every tile in the Terminal style',
  // Section title (shown in capitals) for how tiles behave. Section heading. Aim for 22 chars or fewer.
  'tiles.sectionBehavior': 'Behavior',
  // Row label for the sort order of tiles in a group. Row label. Aim for 14 chars or fewer.
  'tiles.order': 'Order',
  // Sort option: the user arranges tiles by dragging. Segmented control option, 3 side by side below the label. Aim for 14 chars or fewer.
  'tiles.sortManual': 'Manual',
  // Sort option: tiles are sorted by title alphabetically. Not the group editor field groupEditor.name. Segmented control option. Aim for 14 chars or fewer.
  'tiles.sortName': 'Name',
  // Sort option: tiles with the most opens come first. Segmented control option. Aim for 16 chars or fewer.
  'tiles.sortVisits': 'Most visited',
  // Row label of the switch: clicking a tile opens the site in a new tab. A setting, not the tile menu item tile.menuOpenNewTab. Switch label. Aim for 26 chars or fewer.
  'tiles.openInNewTab': 'Open in new tab',
  // Row label for where the add tile button is. Row label. Aim for 16 chars or fewer.
  'tiles.addButton': 'Add button',
  // Option: add button as a round + in the corner. Segmented control option, 3 side by side. Aim for 10 chars or fewer.
  'tiles.addCorner': 'Corner',
  // Option: add button as the last tile of the grid. Segmented control option. Aim for 12 chars or fewer.
  'tiles.addLast': 'Last tile',
  // Option: no add button. Segmented control option. Aim for 10 chars or fewer.
  'tiles.addHidden': 'Hidden',

  // ---------------------------------------------------------------- Look tab

  // Hint at the top of the Look tab, under the Language row, when the current group has its own theme. "Edit group" is the name of the dialog (groupEditor.editTitle). Hint, up to two lines.
  'look.groupThemeHint': 'This group has its own theme. Change it in Edit group.',
  // Section title (shown in capitals) above the board style choice. Section heading. Aim for 22 chars or fewer.
  'look.sectionStyle': 'Style',
  // Button under the style choice: switches to the color theme drawn for that style. {name} is the theme name (theme.* key or "Zemolu"). Button, up to two lines.
  'look.useStyleColors': 'Use {name} colors',
  // Section title (shown in capitals) for the light, dark or auto mode choice. Not the group editor label. Section heading. Aim for 22 chars or fewer.
  'look.sectionTheme': 'Theme',
  // Option: follow the system light or dark mode. Segmented control option with an icon, 3 side by side. Aim for 10 chars or fewer.
  'look.themeAuto': 'Auto',
  // Option: always light mode. Segmented control option with an icon. Aim for 10 chars or fewer.
  'look.themeLight': 'Light',
  // Option: always dark mode. Segmented control option with an icon. Aim for 10 chars or fewer.
  'look.themeDark': 'Dark',
  // Section title (shown in capitals) above the light theme presets. Section heading. Aim for 22 chars or fewer.
  'look.lightTheme': 'Light theme',
  // Section title (shown in capitals) above the dark theme presets. Section heading. Aim for 22 chars or fewer.
  'look.darkTheme': 'Dark theme',
  // Section title (shown in capitals) for the page background picture. Not the color label palette.bg. Section heading. Aim for 22 chars or fewer.
  'look.sectionBackground': 'Background',
  // Row label above the background image area and its upload buttons. Row label. Aim for 14 chars or fewer.
  'look.image': 'Image',
  // Row label of the slider that darkens the background image. Label next to a slider, about 104 px wide. Aim for 14 chars or fewer.
  'look.dimImage': 'Dim image',

  // ---------------------------------------------------------------- Backup tab: browser sync card

  // Name of the first card (backup through the browser account). Card heading. Aim for 22 chars or fewer.
  'backup.syncName': 'Browser sync',
  // Status line of the sync card when syncing failed. Status line, one line. Aim for 24 chars or fewer.
  'backup.syncFailed': 'Not syncing',
  // Status line when sync worked. {date} is a short date and time already formatted for the language. Status line, one line.
  'backup.syncDone': 'Synced {date}',
  // Status line before the first sync happened. Status line, one line. Aim for 28 chars or fewer.
  'backup.syncWaiting': 'Waiting for first sync',
  // Hint in the sync card. Hint, up to three lines.
  'backup.syncHint': 'Tiles, groups and settings follow your browser account and come back after a reinstall. Previews are not synced.',
  // Second sentence of the sync card hint, shown after backup.syncHint. {used} and {total} are sizes already formatted with their unit (for example "97 kB" and "100 kB"). Hint, one line.
  'backup.syncUsage': 'Using {used} of {total}.',
  // Status line of the sync card when the board from another device reached browser sync only partly (some pieces never arrived). Status line, one line. Aim for 28 chars or fewer.
  'backup.syncPartial': 'Board arrived only partly',
  // Error paragraph of the sync card and text of the page banner, same meaning in both. The board is the tiles and groups. Recovery is the Google Drive restore or importing an export file. Error text, up to three lines.
  'backup.syncPartialText': 'The board from your other device arrived only partly through browser sync. Restore it from Google Drive or import an export file.',
  // Warning paragraph of the sync card and text of the page banner, same meaning in both. Shown when browser sync is almost full. Keep "Google Drive". Warning, up to three lines.
  'backup.syncNearFull': 'Browser sync is almost full, so a new device may not receive the whole board. Turn on Google Drive backup or use Export.',

  // ---------------------------------------------------------------- Backup tab: Google Drive card

  // Status line of the Google Drive card when the extension has no Google client configured. Status line. Aim for 24 chars or fewer.
  'backup.driveNotConfigured': 'Not configured',
  // Status line of the Google Drive card when the user has not signed in. Status line. Aim for 24 chars or fewer.
  'backup.driveNotConnected': 'Not connected',
  // Button that starts the Google sign-in. Keep "Google Drive". Button. Aim for 28 chars or fewer.
  'backup.driveConnect': 'Connect Google Drive',
  // Status line when connected and a backup exists. {date} is a short date and time already formatted for the language. Status line, one line.
  'backup.driveLast': 'Last backup {date}',
  // Status line when connected and no backup exists yet. Status line. Aim for 24 chars or fewer.
  'backup.driveNone': 'No backups yet',
  // Line in the Google Drive card showing which Google account is connected. {account} is the account email with the middle hidden, for example ja*****42@example.com: keep it as is, never translate or reformat it. Status line, one line.
  'backup.driveAccount': 'Account: {account}',
  // Notice when more backups exist than the Keep limit. "Keep" is the label of the control backup.keepLabel, name it the same way. Notice, up to two lines.
  'backup.surplusNotice': {
    one: '{count} older backup is over your Keep limit.',
    other: '{count} older backups are over your Keep limit.',
  },
  // Button under that notice: delete the surplus backups from Google Drive. "Them" means those older backups. Button. Aim for 16 chars or fewer.
  'backup.deleteThem': 'Delete them',
  // Button under that notice: keep the surplus backups and stop warning. Button. Aim for 16 chars or fewer.
  'backup.keepThem': 'Keep them',
  // Line under a backup in the list: how many tiles it holds and its file size. {size} is already formatted with a unit (for example "12 KB"). Small text, one line.
  'backup.fileInfo': {
    one: '{count} tile, {size}',
    other: '{count} tiles, {size}',
  },
  // Button next to a backup in the list: replace the board with it. Button. Aim for 14 chars or fewer.
  'backup.restore': 'Restore',
  // Small text shown when the Google Drive folder has no backup. Small text, one line. Aim for 32 chars or fewer.
  'backup.cloudEmpty': 'No backups in the cloud yet',
  // Button: upload a backup to Google Drive now. Also quoted inside backup.hintUseNow ({button}). Button. Aim for 18 chars or fewer.
  'backup.backUpNow': 'Back up now',
  // Button: sign out of Google Drive. Button. Aim for 16 chars or fewer.
  'backup.disconnect': 'Disconnect',
  // Small label with an accent dot on the newest backup in the Google Drive list. Label, one word. Aim for 12 chars or fewer.
  'backup.latest': 'Latest',
  // Notice in the Google Drive card, and the same text as a toast, when a backup was saved but removing the surplus older backups failed. Notice, one line. Aim for 52 chars or fewer.
  'backup.cleanupFailed': 'Backup saved; older copies could not be cleaned up',

  // ---------------------------------------------------------------- Backup tab: automatic backup

  // Section title (shown in capitals) for the schedule settings. Section heading. Aim for 24 chars or fewer.
  'backup.sectionAuto': 'Automatic backup',
  // Row label for how often a backup runs. Row label. Aim for 14 chars or fewer.
  'backup.frequency': 'Frequency',
  // Option: a backup every day. Segmented control option, 4 side by side. Aim for 10 chars or fewer.
  'backup.freqDaily': 'Daily',
  // Option: a backup every week (default). Segmented control option. Aim for 10 chars or fewer.
  'backup.freqWeekly': 'Weekly',
  // Option: a backup every month. Segmented control option. Aim for 10 chars or fewer.
  'backup.freqMonthly': 'Monthly',
  // Option: no automatic backup. Segmented control option. Aim for 10 chars or fewer.
  'backup.freqOff': 'Off',
  // Row label for how many backups stay on Google Drive. Read it as "how many backups to keep", not as the verb alone. It is read together with backup.keepHint. Row label. Aim for 14 chars or fewer.
  'backup.keepLabel': 'Keep',
  // Small hint under the Keep label; the options are the numbers 2, 5 and 10. Together they read "Keep: newest backups". Hint, one short line. Aim for 20 chars or fewer.
  'backup.keepHint': 'Newest backups',
  // Hint for the daily schedule. {folder} is the real Google Drive folder name "Zemolu Backups": never translate it. Hint, up to two lines. A second sentence (backup.keepNewest) follows after a space.
  'backup.hintDaily': 'Automatic daily backup to a "{folder}" folder.',
  // Hint for the weekly schedule. {folder} is the Google Drive folder name, never translate it. Hint, up to two lines.
  'backup.hintWeekly': 'Automatic weekly backup to a "{folder}" folder.',
  // Hint for the monthly schedule. {folder} is the Google Drive folder name, never translate it. Hint, up to two lines.
  'backup.hintMonthly': 'Automatic monthly backup to a "{folder}" folder.',
  // Hint when automatic backup is off. Hint, one line.
  'backup.hintOff': 'Automatic backup is off.',
  // Extra sentence added after the "off" hint on the Google Drive screen. {button} is the label of the button backup.backUpNow, already translated. Hint, one line.
  'backup.hintUseNow': 'Use "{button}" to save a copy.',
  // Last sentence of the schedule hint: how many backups are kept. {count} is only 2, 5 or 10, so provide the plural forms those numbers need in your language. Hint, one line.
  'backup.keepNewest': {
    other: 'The {count} newest backups are kept.',
  },

  // ---------------------------------------------------------------- Backup tab: file export and import

  // Section title (shown in capitals) for saving to and loading from a file. Section heading. Aim for 22 chars or fewer.
  'backup.sectionFile': 'File',
  // Row label of the export row. Not the button backup.exportButton. Row label. Aim for 16 chars or fewer.
  'backup.exportLabel': 'Export',
  // Hint under the Export label. Hint, up to two lines.
  'backup.exportHint': 'Save tiles, groups and settings to a JSON file in Downloads',
  // Button that saves the file. Not the row label backup.exportLabel. Button. Aim for 14 chars or fewer.
  'backup.exportButton': 'Export',
  // Row label of the import row. Not the button backup.importButton. Row label. Aim for 16 chars or fewer.
  'backup.importLabel': 'Import',
  // Hint under the Import label. "Speed Dial 2" is the name of another extension, keep it. Hint, up to two lines.
  'backup.importHint': "This extension's backups or Speed Dial 2 exports",
  // Button that opens a file picker to load a file. Not the row label backup.importLabel. Button. Aim for 14 chars or fewer.
  'backup.importButton': 'Import',

  // ---------------------------------------------------------------- phrases for the two-count replace question (each is inserted into confirm.replaceBoard)

  // A number of tiles as a short noun phrase. Used inside confirm.replaceBoard, so it must read well on its own ("5 tiles"). Inline phrase.
  'phrase.tiles': {
    one: '{count} tile',
    other: '{count} tiles',
  },
  // A number of groups as a short noun phrase. Used inside confirm.replaceBoard ("2 groups"). Inline phrase.
  'phrase.groups': {
    one: '{count} group',
    other: '{count} groups',
  },

  // ---------------------------------------------------------------- confirm dialogs (question text and its action button; Cancel is common.cancel)

  // Question before deleting one tile. {title} is the tile title typed by the user, it stays in quotes. Confirm text, up to three lines in a 380 px dialog. The button is common.delete.
  'confirm.deleteDial': 'Delete "{title}"?',
  // Question before deleting an empty group. {title} is the group name typed by the user. Confirm text. The button is common.delete.
  'confirm.deleteGroup': 'Delete group "{title}"?',
  // Question before deleting a group that holds tiles. {title} is the group name, {count} the number of tiles. Confirm text, up to three lines. The button is common.delete.
  'confirm.deleteGroupWithTiles': {
    one: 'Delete group "{title}" and its {count} tile?',
    other: 'Delete group "{title}" and its {count} tiles?',
  },
  // Question before resetting settings. Confirm text, up to three lines. The button is confirm.resetButton.
  'confirm.resetSettings': 'Reset all settings to their defaults? Tiles and groups stay as they are.',
  // Confirm button of the reset question. Button. Aim for 14 chars or fewer.
  'confirm.resetButton': 'Reset',
  // Question shown when the user drags a tile while Settings > Tiles > Order is "Name" (tiles.sortName). Confirm text, up to three lines. The button is confirm.manualOrderButton. Keep the words for "name" and "manual order" consistent with the options tiles.sortName and tiles.sortManual.
  'confirm.sortedByName': 'Tiles are sorted by name. Switch to manual order to arrange them yourself?',
  // Same question for Order "Most visited" (tiles.sortVisits). Confirm text, up to three lines. The button is confirm.manualOrderButton. Keep the wording of the option tiles.sortVisits.
  'confirm.sortedByVisits': 'Tiles are sorted by most visited. Switch to manual order to arrange them yourself?',
  // Confirm button of the two questions above: it sets Order to Manual. Button. Aim for 14 chars or fewer.
  'confirm.manualOrderButton': 'Switch',
  // Question before an import or restore replaces the board. {tiles} and {groups} are the already pluralized phrases phrase.tiles and phrase.groups (for example "5 tiles" and "2 groups"). You may reshape the sentence so the phrases stay in a neutral form, for example with a colon, if your language needs case endings. Confirm text, up to three lines. The button is confirm.replaceButton.
  'confirm.replaceBoard': 'Replace the current board with {tiles} in {groups}?',
  // Confirm button of the replace question. Button. Aim for 14 chars or fewer.
  'confirm.replaceButton': 'Replace',
  // Question after an import when tiles have no picture yet. {count} tiles. Confirm text, up to four lines. The button is confirm.refreshButton.
  'confirm.refreshPreviews': {
    one: 'Refresh previews for {count} tile? Each site opens for a moment in its own window.',
    other: 'Refresh previews for {count} tiles? Each site opens for a moment in its own window.',
  },
  // Confirm button of the refresh question. Not the tile menu item tile.menuRefreshPreview. Button. Aim for 14 chars or fewer.
  'confirm.refreshButton': 'Refresh',
  // Question before deleting older backups from Google Drive. {count} backups. Keep "Google Drive". Confirm text, up to three lines. The button is common.delete.
  'confirm.deleteOlderBackups': {
    one: 'Delete {count} older backup from Google Drive?',
    other: 'Delete {count} older backups from Google Drive?',
  },

  // ---------------------------------------------------------------- toasts (short message at the bottom, disappears after about 2.5 seconds)

  // Toast when a screenshot starts. Ends with three dots. Toast, one line. Aim for 44 chars or fewer.
  'toast.previewOpening': 'Opening the site to take a preview...',
  // Toast when the screenshot could not be made. Toast, one line. Aim for 40 chars or fewer.
  'toast.previewFailed': 'Could not take a preview',
  // Toast when no icon could be found for a site (tile menu and tile editor). Toast, one line. Aim for 40 chars or fewer.
  'toast.noIcon': 'The site has no icon we can use',
  // Toast after a tile is dropped on another group tab. {group} is the group name typed by the user: keep it in quotes and word the sentence so the name needs no case ending. Toast, one line. Aim for 40 chars or fewer.
  'toast.movedToGroup': 'Moved to the group "{group}"',
  // Toast when the user tries to delete the only group. Toast, one line. Aim for 44 chars or fewer.
  'toast.lastGroup': 'The last group cannot be deleted',
  // Toast when a change made by dragging a tile (new order, Order switched to manual, tile moved to another group) could not be saved. The page still shows the change but a reload would not. No technical message. Toast, one line. Aim for 44 chars or fewer.
  'toast.saveFailed': 'Could not save the change. Reload the page.',
  // Toast after the settings were reset. Toast, one line. Aim for 32 chars or fewer.
  'toast.settingsReset': 'Settings reset',
  // Toast when a file could not be imported. {error} is a technical message from the browser or from msg.* texts. Toast, one line. Aim for 32 chars before the placeholder.
  'toast.importFailed': 'Import failed: {error}',
  // Toast when restoring a Google Drive backup failed. {error} is a technical message. Toast, one line.
  'toast.restoreFailed': 'Restore failed: {error}',
  // Toast after a successful import or restore. Toast, one line. Aim for 24 chars or fewer.
  'toast.imported': 'Imported',
  // Toast after all missing previews were refreshed without errors. Toast, one line. Aim for 32 chars or fewer.
  'toast.previewsRefreshed': 'Previews refreshed',
  // Toast after previews were refreshed but some failed. {count} is the number of failures. English uses one form for both; other languages may need their plural forms. Toast, one line.
  'toast.previewsRefreshedFailed': {
    one: 'Previews refreshed, {count} failed',
    other: 'Previews refreshed, {count} failed',
  },
  // Toast when the Google sign-in failed. {error} is a technical message. Keep "Google". Toast, one line.
  'toast.signInFailed': 'Google sign-in failed: {error}',
  // Toast when a manual backup failed. {error} is a technical message. Toast, one line.
  'toast.backupFailed': 'Backup failed: {error}',
  // Toast after a manual backup succeeded. Keep "Google Drive". Toast, one line. Aim for 40 chars or fewer.
  'toast.backupSaved': 'Backup saved to Google Drive',
  // Toast when the Google sign-in worked but finishing the connection failed. {error} is a technical message. Toast, one line. Aim for 40 chars before the placeholder.
  'toast.connectFailed': 'Could not finish connecting: {error}',
  // Toast when signing out of Google Drive failed. {error} is a technical message. Toast, one line. Aim for 32 chars before the placeholder.
  'toast.disconnectFailed': 'Disconnect failed: {error}',
  // Toast when Back up now was pressed after Google Drive had been disconnected. Keep "Google Drive". Toast, one line. Aim for 52 chars or fewer.
  'toast.backupNotConnected': 'Google Drive is not connected, nothing was backed up',
  // Toast when the Dismiss button of the warning banner could not save its choice. {error} is a technical message. Toast, one line. Aim for 40 chars before the placeholder.
  'toast.dismissWarningFailed': 'Could not dismiss the warning: {error}',
  // Toast when the Keep them button under the older-backups notice could not save its choice. {error} is a technical message. Toast, one line. Aim for 40 chars before the placeholder.
  'toast.saveChoiceFailed': 'Could not save the choice: {error}',
  // Toast when Delete them could not remove any older backup from Google Drive. {error} is a technical message. Toast, one line. Aim for 32 chars before the placeholder.
  'toast.deleteFailed': 'Delete failed: {error}',
  // Toast part after Delete them when some backups were not removed because they are protected (inside the Keep window or kept by the user). {count} is the number of backups. Toast, one line. When toast.deleteOlderFailed also applies, the two texts are joined with a full stop and a space.
  'toast.backupsProtected': {
    one: '{count} backup was kept because it is protected',
    other: '{count} backups were kept because they are protected',
  },
  // Toast after Delete them when some of the older backups could not be removed from Google Drive. {count} is the number of backups that failed. Toast, one line. Aim for 44 chars or fewer.
  'toast.deleteOlderFailed': {
    one: '{count} older backup could not be deleted',
    other: '{count} older backups could not be deleted',
  },
  // Separator placed between two toast sentences shown together, here the parts of the Delete them result (toast.deleteOlderFailed and toast.backupsProtected). Include the trailing space when the language writes one after the sentence end, as in ". ". It is also the space between two sentences of one hint (the backup pane), so keep it a plain sentence separator. Inline text, a few characters.
  'toast.join': '. ',

  // ---------------------------------------------------------------- stored and error messages (saved or thrown by the extension, shown through tMsg)

  // Warning kept in storage after a backup holds far fewer tiles than an earlier one. Shown in the Backup tab and in the banner. {folder} is the Google Drive folder name "Zemolu Backups", never translate it. Notice, up to four lines.
  'msg.backupShrunk': 'Last backup has far fewer tiles than a previous one. Older backups were kept. Delete the older copies in the {folder} folder on Google Drive if the smaller board is intended.',
  // Error of the sync card when the board is too big for browser sync. {used} and {total} are sizes already formatted with their unit in the language of the page (for example "97 kB" and "100 kB"; the unit text differs by language, and the sync card hint uses the same text): do not add a unit. Error text, up to two lines.
  'msg.syncQuota': 'Too many tiles for browser sync ({used} of {total})',
  // Error when a backup file fails its self-check before upload. {problem} is a short technical English diagnostic such as "group 3: id is not text", never translate it. Error text, up to two lines.
  'msg.importBadStructure': 'The backup failed its structure check ({problem}) and was not uploaded.',
  // Error when an imported file is neither a Zemolu backup nor a Speed Dial 2 export. Shown inside toast.importFailed. Error text, one line.
  'msg.importUnknownFormat': 'Unknown file format',
  // Error when the user closed the Google sign-in window. Error text, one line.
  'msg.signInCancelled': 'Sign-in was cancelled',
  // Error when Google returned no access token. Error text, one line.
  'msg.noAccessToken': 'No access token',
  // Error when the background part of the extension did not reply to a backup request. Shown inside toast.backupFailed. Error text, one line.
  'msg.extensionNoAnswer': 'The extension did not answer',
  // Error when a Google Drive request took too long and was cancelled. Shown in the Google Drive card error line and inside toasts such as toast.backupFailed. Keep "Google Drive". Error text, up to two lines.
  'msg.driveTimeout': 'Google Drive did not answer in time. Try again later.',
  // Error when Google refused a background (silent) sign-in, or Google Drive rejected the saved sign-in twice, and the user must connect again. Keep "Google". Error text, one line.
  'msg.driveSignInAgain': 'Google needs you to sign in again.',
  // Error when the Keep setting was changed while the older-backups notice was open, so Delete them or Keep them did nothing. "Keep" is the label of the control backup.keepLabel, name it the same way. Shown inside toast.deleteFailed or toast.saveChoiceFailed. Error text, up to two lines.
  'msg.keepChanged': 'Your Keep setting changed since this list was made, nothing was changed.',
} satisfies Record<string, Entry>;

export type Key = keyof typeof en;

/** The shape every language file must have: the same keys, a string where English has a string, a Plural where it has one. */
export type Table = { [K in Key]: (typeof en)[K] extends string ? string : Plural };
