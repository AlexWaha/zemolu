# Changelog

Versions follow [Semantic Versioning](https://semver.org/). The version in `manifest.json` is the source of truth; every release gets a git tag `vX.Y.Z`.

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
