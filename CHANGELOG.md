# Changelog

All notable changes to this project are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [Semantic Versioning](https://semver.org/).

## Unreleased

### Fixed

- A number selected at the end of an Urdu sentence, followed by the Urdu full stop (`۔`), was rejected as invalid.

## 1.0.2 - 2026-12-21

### Fixed

- Numbers selected from a sentence with a trailing comma, semicolon, colon or exclamation mark (including the Urdu comma), or wrapped in straight or curly quotes, are no longer rejected as invalid by the "Chat on WhatsApp" menu and the popup.
- International numbers with the trunk zero in brackets, such as `+44 (0)7911 123456`, opened a chat with a wrong number (`4407911123456`). The `(0)` is now dropped. `+92 (0)300 1234567` was rejected and now works too.
- Turning recent numbers off in one browser deleted the list there, but another browser with the same profile kept showing the numbers saved on that device, although the synced setting was off. The list is now deleted there too, the next time the popup or the options page opens.

## 1.0.1 - 2026-12-16

### Changed

- Renamed the extension to *Quick Chat Opener for WhatsApp* (manifest name, toolbar tooltip, shortcut description, popup and options page titles) so the name no longer starts with the WhatsApp trademark.
- New icon: a white chat bubble with an amber lightning bolt on indigo, replacing the green speech bubble that looked too close to the WhatsApp logo. All PNG sizes regenerated from `assets/icon.svg`.

### Added

- "Not affiliated with WhatsApp or Meta." in the README and in the popup and options page footers.
- Branding tests that check the name, the notice and the icon colours.

## [1.0.0] - 2026-12-16

### Added

- Right-click menu *Chat on WhatsApp with "..."* for selected text.
- Phone number normalisation for Pakistani mobiles in all common formats, international numbers with `+` or `00`, Urdu and Arabic-Indic digits, and a configurable default country code.
- Red `!` badge with an explanatory tooltip when a selection is not a valid number; the popup then shows the error and pre-fills the number for correction.
- Popup with live validation, optional message, `wa.me` or WhatsApp Web mode, and the last 10 numbers.
- Message templates: add, edit, delete, insert, and choose a default.
- Options page: default country code, opening mode, new or current tab, default template, right-click template toggle, recent-number privacy controls.
- `Alt+Shift+W` keyboard shortcut to open the popup.
- Light and dark theme.
- Unit tests, headless Chromium smoke test and a zip packaging script.
