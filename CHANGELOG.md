# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/).

## [1.0.0] - 2026-12-16

### Added

- Right-click menu *Chat on WhatsApp with "..."* for selected text.
- Phone number normalisation for Pakistani mobiles in all common formats,
  international numbers with `+` or `00`, Urdu and Arabic-Indic digits, and a
  configurable default country code.
- Red `!` badge with an explanatory tooltip when a selection is not a valid
  number; the popup then shows the error and pre-fills the number for correction.
- Popup with live validation, optional message, `wa.me` or WhatsApp Web mode,
  and the last 10 numbers.
- Message templates: add, edit, delete, insert, and choose a default.
- Options page: default country code, opening mode, new or current tab, default
  template, right-click template toggle, recent-number privacy controls.
- `Alt+Shift+W` keyboard shortcut to open the popup.
- Light and dark theme.
- Unit tests, headless Chromium smoke test and a zip packaging script.
