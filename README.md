# Quick Chat Opener for WhatsApp

Quick Chat Opener for WhatsApp is a free, open-source Chrome extension for anyone who needs to message a phone number on WhatsApp without saving it as a contact: select a number on any web page and right-click, or type it into the popup and press Enter. Built by [Muhammad Asim Saleem](https://www.asimsaleem.dev).

**Install:** `git clone https://github.com/asimcreative/whatsapp-quick-chat.git`, then load the `extension` folder unpacked ([steps below](#install)). It is not on the Chrome Web Store yet.

[![CI](https://github.com/asimcreative/whatsapp-quick-chat/actions/workflows/ci.yml/badge.svg)](https://github.com/asimcreative/whatsapp-quick-chat/actions/workflows/ci.yml)

| Popup, light theme | Popup, dark theme |
| --- | --- |
| ![Quick Chat Opener for WhatsApp popup in light theme with the number 0300 1234567 recognised as +92 300 1234567 and a message ready to send](docs/popup-light.png) | ![Quick Chat Opener for WhatsApp popup in dark theme](docs/popup-dark.png) |

Built for the way numbers are actually written in Pakistan (`0300-1234567`, `+92 300 1234567`, `0092...`, even Urdu digits), and it works for every other country too.

Works in Google Chrome, Microsoft Edge, Brave and other Chromium browsers (Manifest V3).

Not affiliated with WhatsApp or Meta. This is an independent tool that opens standard `wa.me` and WhatsApp Web chat links.

## Features

- **Right-click any selected number** and choose *Chat on WhatsApp with "..."*. The number is cleaned up and opened as `https://wa.me/<number>`, optionally with your default message already filled in.
- **Smart number normalisation**
  - Pakistani mobiles in every common form: `03001234567`, `0300-1234567`, `(0300) 123 4567`, `+92 300 1234567`, `0092 300 1234567`, `923001234567`, `3001234567`. All become `923001234567`.
  - Any international number that starts with `+` or `00`, e.g. `+44 7911 123456` or `+44 (0)7911 123456`.
  - Spaces, dashes, dots, brackets, non-breaking spaces and invisible RTL marks are ignored.
  - Urdu (`۰۳۰۰`) and Arabic-Indic (`٠٣٠٠`) digits are converted.
  - Configurable default country code (default `92`) for numbers written without one.
- **Clear feedback for bad selections.** If the selected text is not a valid number, the toolbar icon shows a red `!` badge with the reason in its tooltip. Open the popup and the number is waiting there for you to fix.
- **Popup**
  - Number field with live validation (`Opens chat with +92 300 1234567`).
  - Optional message, with Urdu and emoji support.
  - Choose between a `wa.me` link (lets you pick the app or the web) and WhatsApp Web directly (`web.whatsapp.com/send`).
  - Last 10 numbers as one-click chips, each removable, with *Clear all*.
- **Message templates.** Add, edit and delete templates, insert one with a click, and choose a default that is pre-filled in the popup and (optionally) used for right-click chats.
- **Options page.** Default country code, `wa.me` vs WhatsApp Web, open in a new tab or the current tab, default template, and privacy controls.
- **Keyboard friendly.** `Alt+Shift+W` opens the popup, `Enter` opens the chat, `Ctrl+Enter` opens it from the message box. Every control is reachable with Tab and has a visible focus ring.
- **Light and dark theme** that follows your system setting.

## Screenshots

The images at the top are the real popup, rendered from `extension/popup/popup.html` with the unpacked extension loaded in Chromium. Other parts of the UI:

- **Right-click menu:** select `0300-1234567` on a page and the context menu shows *Chat on WhatsApp with "0300-1234567"*.
- **Invalid selection:** the toolbar icon gets a small red `!` badge for a few seconds; hovering it shows *Not a valid phone number* and the reason.
- **Options page:** cards for *Numbers* (default country code), *Opening chats*, *Message templates*, *Privacy* and *Keyboard shortcut*.

`npm run smoke` saves screenshots of the popup and options page in both themes to `dist/smoke/`.

## Install

The extension is not on the Chrome Web Store yet. Install it from source:

### Chrome / Brave

1. Download or clone this repository: `git clone https://github.com/asimcreative/whatsapp-quick-chat.git`
2. Open `chrome://extensions` (Brave: `brave://extensions`).
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and select the `extension` folder inside the repository.
5. Pin *Quick Chat Opener for WhatsApp* from the puzzle-piece menu so the icon is always visible.

### Microsoft Edge

1. Clone or download the repository.
2. Open `edge://extensions`.
3. Turn on **Developer mode** (left sidebar).
4. Click **Load unpacked** and select the `extension` folder.

To update, pull the latest code and click the reload icon on the extension card.

## Usage

- **From a web page:** select a phone number, right-click, choose *Chat on WhatsApp with "..."*.
- **From the toolbar:** click the icon (or press `Alt+Shift+W`), type or paste a number, optionally write a message, press `Enter`.
- **Templates:** open *Templates* in the popup or go to the options page. Click *Set default* on the one you use most.
- **Other countries:** set your default country code on the options page. Numbers that start with `+` or `00` always keep their own country code.

## Permissions

| Permission | Why it is needed |
| --- | --- |
| `contextMenus` | Adds the *Chat on WhatsApp with "..."* item to the right-click menu when text is selected. |
| `storage` | Saves your settings and templates (`storage.sync`, so they follow your browser profile) and your recent numbers (`storage.local`, this device only). |

That is all. The extension has **no host permissions**, injects **no content scripts**, and cannot read the pages you visit. The selected text reaches it only when you click its menu item. Opening a chat uses `chrome.tabs.create` / `chrome.tabs.update`, which do not require the `tabs` permission.

## Privacy

- No analytics, tracking, ads or remote code.
- The extension makes **no network requests** of its own. The only URL it ever opens is the WhatsApp chat link you asked for (`wa.me` or `web.whatsapp.com`).
- Recent numbers stay on your device and can be cleared or turned off at any time.

Full details in [PRIVACY.md](PRIVACY.md).

## FAQ

### Can I message a WhatsApp number without saving it as a contact?

Yes. The extension turns the number into a standard `https://wa.me/<number>` link (or a `web.whatsapp.com/send` link if you prefer WhatsApp Web) and opens it, so nothing is added to your contacts.

### What data does the extension read, and does it send anything?

It only sees the text you selected when you click its right-click menu item, or the number you type into the popup. It has no host permissions and no content scripts, makes no network requests of its own and has no analytics. Settings and templates are kept in `chrome.storage`, and recent numbers stay on your device and can be turned off.

### How do I install it from GitHub?

It is not on the Chrome Web Store yet. Clone or download this repository, open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked** and choose the `extension` folder. Full steps are in [Install](#install).

### Is there a keyboard shortcut?

`Alt+Shift+W` opens the popup, `Enter` opens the chat and `Ctrl+Enter` opens it from the message box. You can change the shortcut at `chrome://extensions/shortcuts`.

### Which browsers are supported?

Google Chrome, Microsoft Edge, Brave and other Chromium browsers, version 111 or newer (Manifest V3). Firefox and Safari are not supported.

### Does it work with Pakistani numbers like 0300-1234567?

Yes. Every common Pakistani mobile format, including `+92`, `0092` and Urdu digits, becomes `923001234567`. Numbers from other countries work when they start with `+` or `00`, or when you set your default country code in the options.

## Development

Requirements: Node.js 22 or newer.

```bash
npm install        # dev tools only: sharp (icons) and playwright-core (smoke test)
npm test           # unit tests (node:test)
npm run smoke      # load the extension in headless Chromium and drive the UI
npm run icons      # re-render extension/icons/*.png from assets/icon.svg
npm run zip        # package extension/ into dist/whatsapp-quick-chat-<version>.zip
```

### Project layout

```
extension/            Load-unpacked folder (what ships)
  manifest.json
  background.js       Service worker: context menu + badge feedback
  lib/                Pure ES modules, unit tested
    phone.js          Number normalisation and display formatting
    url.js            wa.me / WhatsApp Web link building and encoding
    templates.js      Template and recent-number state helpers
    settings.js       chrome.storage wrapper with validation
    open.js           Open a URL in a new or the current tab
  popup/              Toolbar popup
  options/            Options page
  ui/                 Shared styles, DOM helpers and the template editor
  icons/              16, 32, 48 and 128 px PNG icons
assets/icon.svg       Icon source
scripts/              Icon rendering, zip packaging and smoke test
tests/                Unit tests
```

### Tests

- `tests/phone.test.js` covers Pakistani formats, Urdu digits, international numbers, the configurable country code and invalid input.
- `tests/url.test.js` covers link building and encoding of Urdu text, emojis (including ZWJ sequences and flags), newlines and reserved characters.
- `tests/templates.test.js` and `tests/settings.test.js` cover template add/edit/delete/default logic, recent numbers and storage (against an in-memory `chrome.storage` double).
- `scripts/smoke.mjs` loads the real extension in Chromium with networking disabled and checks the popup, recents, templates and options page. Branded Google Chrome no longer honours `--load-extension`, so the script uses a Playwright Chromium build (`npx playwright-core install chromium`) or the binary in `CHROME_PATH`.

### Packaging

`npm run zip` writes `dist/whatsapp-quick-chat-1.0.2.zip`, ready to upload to the Chrome Web Store or Edge Add-ons. The script refuses to run if the versions in `package.json` and `manifest.json` differ.

## Roadmap

- Right-click on `tel:` links.
- Detect numbers inside a larger selection (e.g. "Call 0300-1234567 after 5pm").
- Template placeholders such as `{date}`.
- Import / export of templates.
- Translations (Urdu UI).
- Chrome Web Store and Edge Add-ons listings.

## License

[MIT](LICENSE) © 2026 Muhammad Asim Saleem

WhatsApp is a trademark of its respective owner. This is an independent project and is not affiliated with or endorsed by WhatsApp or Meta.

---

Developed by [Asim Saleem](https://www.asimsaleem.dev)
