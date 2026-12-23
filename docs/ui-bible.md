# Zemolu UI bible

How the new tab page is built and how to add to it without breaking its look.
The living version of this page is `npm run dev` -> http://localhost:5179/ui.html: every component
in every state, in the current theme (switch the theme in Settings > Look, or the system scheme).

## Stack

- **Preact 11** with JSX (`.tsx`), function components and hooks. No UI libraries.
- **@preact/signals** for state (`src/state.ts`). Components read `signal.value` and redraw on their own.
- **Plain CSS**, one file next to each component (`Button.tsx` + `Button.css`), imported by the component.
  Global tokens, reset and animations live in `src/styles/base.css`.
- Native platform features first: `<dialog>` for modals, `popover` for toasts, customizable `<select>`,
  CSS `color-mix` for theme shades, `IntersectionObserver` for lazy lists.

## Folders

```
src/
  state.ts        signals: board (State), thumbs, bg, backup/sync meta, UI state; update(), setSetting()
  actions.ts      what the user can do across components: delete, move, refresh previews, import, backup
  ui/             reusable components, no knowledge of tiles or groups
  views/          screens built from ui/ components: GroupsBar, Grid, Tile, TileEditor, GroupEditor, settings/
  styles/base.css tokens, reset, shared keyframes
  styles/boards/  one stylesheet per board style (classic, glass, calm, brutal, tactile, terminal)
  i18n/           en.ts source table, 14 language tables, t(), setLanguage(), lang.ts (worker strings)
```

Rule: `ui/` never imports from `views/`, `state.ts` or `actions.ts`. `views/` may import anything.

## State

- `chrome.storage.local` is the source of truth. The page, the service worker, browser sync and other
  tabs all write there; `followStorage()` copies every change into the signals.
- Change the board only through `update((draft) => { ... })`: it edits a copy, publishes it and saves it.
  Settings: `setSetting(key, value)`. Tile images: `setThumb(id, dataUrl | null)`.
- Never keep a `Dial` or `Group` object across an `await` and write to it: look it up again by id
  (the board is replaced by every storage change).
- UI state that is not saved (editor open, theme preview, busy buttons) is a signal in `state.ts` when
  several components need it, otherwise `useState` in the component.
  `settingsTab` is one (the banners open the Backup tab); `partialAt` is not saved either: it is read from
  `chrome.storage.sync` (`refreshPartial()` on load and on every sync change), the only page state that is.

## Tokens (styles/base.css)

| Token | Use |
|---|---|
| `--bg-color`, `--surface`, `--text`, `--accent` | theme base colors, set from the palette in `views/theme.ts` |
| `--nav-bg`, `--nav-text`, `--nav-active` | groups bar and the glass buttons on the background |
| `--on-accent`, `--on-nav-active` | text on accent fills, light or dark picked automatically |
| `--muted`, `--surface-2`, `--line`, `--line-strong` | mixed from the base colors: secondary text, wells, hairlines |
| `--glass`, `--panel` | translucent backgrounds for bars and floating panels |
| `--accent-soft`, `--accent-2` | focus rings and selection; amber second accent from the logo |
| `--danger`, `--warn`, `--warn-bg` | destructive actions, warnings |
| `--tile-shadow`, `--pop-shadow` | resting tiles; menus, dialogs, panels |
| `--on-bg`, `--on-bg-hover` | text drawn straight on the background (tile titles), follows the background tone |
| `--ease` | the one easing curve for every transition |
| `--radius`, `--gap`, `--ratio`, `--cols` | user layout settings |

Never hardcode a color in a component: use a token or `color-mix` of tokens.
Radii: 8-12 px for controls, 14-16 px for cards and menus, 20-22 px for dialogs and the settings panel.
Font: system UI 14 px; labels 12 px semibold muted; titles 18-20 px bold.

The page scroller is `<body>`, not the window (so its scrollbar lane lies over the fixed background and never changes the page width): listen for scroll with capture (`addEventListener('scroll', fn, true)`) and use `document.body.scrollTo/scrollBy`, never `window.scroll*`.

## Components (src/ui)

| Component | When to use |
|---|---|
| `Button` (`variant="primary"`, `"danger"`, `small`) | text actions. One primary per dialog (Save). Danger only for delete, placed at the left of `Actions`. |
| `IconButton` | round glass button on the background (groups bar, add tile). Always give `title`. |
| `GhostButton` | borderless icon button inside panels and dialogs (close). |
| `Field` + `TextInput` / `Select` | labeled form fields in dialogs. `Select` for lists that grow (groups), `Seg` for 2-4 fixed choices. |
| `Seg` | one of 2-4 options, all visible. |
| `Switch` | on/off; put it in `Row tag="label"` so the whole row toggles. |
| `Slider` | numbers with a range; shows the formatted value. |
| `ColorWell` | one color of a custom theme. |
| `Section` + `Row` | settings cards: title above, rows inside, label left, control right (`stack` puts it below). |
| `Modal` + `ModalHead` + `Actions` | dialogs. Mount to open, unmount to close; `onClose` fires on Esc, backdrop, `data-close`. Holds a single `<form>`, which is the scroller (content outside it does not scroll). |
| `confirm(text, okLabel)` | yes/no question; render `ConfirmHost` once. Resolves true on OK. |
| `showMenu(event or element, items)` | context menu at the pointer, or under a button when given the element; render `MenuHost` once. Delete items get `'danger'`. |
| `toast(text)` | short feedback after an action or an error. Shows above dialogs. |
| `DropZone` + `DropHint` | anywhere an image can be dropped. Empty zones always show `DropHint`. Class `bg-preview` makes it an image preview (dashed while empty, add `has-image` when set). |
| `FileButton` | button that opens the file chooser. |
| `EmojiPicker` | searchable emoji grid, renders 40 at a time. |
| `ThemePicks` | choose a theme; each option is drawn as a tiny page in its palette. |
| `StylePicks` | choose a board style; each option is drawn as a tiny board in that style, in the colors in use. |
| `PaletteEditor` | the seven colors of a custom theme, one `ColorWell` row each. |
| `Icon` | stroked 24x24 icons; add new paths to `PATHS` in `Icon.tsx`. |

## Board styles

A style is the shape, material, type and motion of the board; the colors are the theme's. **A style touches the
board only**: the settings panel, dialogs, menus, toasts and banners look the same in every style.

- The setting is `settings.style`; `views/theme.ts` puts it on `<html data-style>`, so the drag ghost gets it too.
- One file per style, `styles/boards/<id>.css`. Every selector starts with `:root[data-style='<id>']` and reaches only
  `.bg`, `.top`, `.groups`, `.group-tab`, `#addGroup`, `#openSettings`, `.fab`, `.board`, `.grid`, `.tile` and its parts,
  `.add-tile`, `.empty`, `.board-title`, `.board-status`, `.drag-ghost`.
- The user's settings outrank the style: corners from `--radius`, no shadows under `body.no-shadow`, the user's
  `--gap`, `--cols`, `--ratio`; titles, hosts and alignment are enforced in `views/Grid.css`. Do not set `--radius`,
  `--gap`, `--ease` or another shared token on `:root`: the settings panel reads them too.
- Parts every tile has: `.thumb` (the frame), `.shot` (the picture, only on tiles that show one), `.tile-title` with
  `.tile-icon`, `.tile-name`, `.tile-host`. `.board-title` is rendered for Brutal only, `.board-status` for Terminal.
- `views/Grid.css`, `GroupsBar.css`, `Background.css` and `Fab.css` hold structure only, no style's look.

## Copy

- All user-facing text goes through `t()` with a key in `app/src/i18n/en.ts` and the 14 other tables; the
  English source text is sentence case: "Add tile", "Take screenshot now".
- Buttons say what happens: "Delete", "Replace", "Refresh", not "OK" when the action is destructive.
- Errors are toasts that say what failed and, if possible, what to do: "The site has no share image".
- No em or en dashes anywhere; use a hyphen, a colon or a new sentence.

## Adding a component

1. `src/ui/Name.tsx` + `Name.css`, props typed, a one-line doc comment saying when to use it.
2. Use tokens only. Hover, active and focus-visible states. Disabled state if it can be busy. Hover rules exclude disabled with `:where(:not(:disabled))` (keeps the specificity, so `.btn.primary` still wins over `.btn:hover`).
3. Add it to `src/dev/ui-bible.tsx` with every state, and to the table above.
4. Add every new text key to `en.ts` and all 14 other tables, then run the linguist pass.
