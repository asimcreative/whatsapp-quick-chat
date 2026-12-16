# Privacy Policy

**Quick Chat Opener for WhatsApp** - last updated 16 December 2026

Quick Chat Opener for WhatsApp is a browser extension by Muhammad Asim Saleem. It is built
to do one thing, open a WhatsApp chat link, without collecting anything about you.

## What the extension stores

| Data | Where | Why |
| --- | --- | --- |
| Settings (default country code, `wa.me` or WhatsApp Web, new or current tab, template options) | `chrome.storage.sync` | So your preferences follow your browser profile. |
| Message templates you create | `chrome.storage.sync` | So you can reuse them, on any browser signed in to your profile. |
| Your last 10 opened numbers | `chrome.storage.local` (this device only) | One-click access in the popup. Can be turned off or cleared on the options page. |
| The last invalid right-click selection | `chrome.storage.session` (memory, cleared when the browser closes) | So the popup can show why it failed and let you fix it. |

`chrome.storage.sync` is synchronised by your browser vendor (for example Google
for Chrome, Microsoft for Edge) as part of your own browser profile, under their
privacy policies. The extension author has no access to it.

## What the extension does not do

- It does not collect, transmit, sell or share any personal data.
- It has no analytics, telemetry, crash reporting or advertising.
- It makes no network requests of its own and loads no remote code.
- It cannot read the pages you visit: it has no host permissions and no content
  scripts. Selected text is passed to it by the browser only when you click its
  right-click menu item.

## What happens when you open a chat

The extension opens a link to `https://wa.me/...` or
`https://web.whatsapp.com/send?...` containing the phone number and, if you
added one, the message. From that point the page is provided by WhatsApp and is
covered by WhatsApp's own privacy policy.

## Removing your data

Clear recent numbers on the options page, or uninstall the extension; the
browser deletes all of its stored data on uninstall.

## Contact

Questions or concerns: open an issue at
https://github.com/asimcreative/whatsapp-quick-chat/issues
