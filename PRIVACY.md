# Privacy Policy — Tab Notes

_Last updated: 13 June 2026_

Tab Notes is a browser extension that lets you keep personal notes about the
websites you visit. This policy explains exactly what the extension does and
does not do with your data.

## The short version

**Tab Notes does not collect, transmit, sell, or share any of your data.**
Everything you type stays on your own device.

## What data the extension stores

- **Your notes.** The text and formatting you enter in a note.
- **Your settings.** Your chosen note color, size, eyedropper color format,
  dark-mode preference, and whether the note button auto-shows.

## Where it is stored

All of the above is saved **locally on your computer** using the browser's
[`chrome.storage.local`](https://developer.chrome.com/docs/extensions/reference/api/storage)
API. It never leaves your device. There is no account, no sign-in, and no
server operated by this extension.

- Notes are keyed by website hostname (for example, a note saved on
  `github.com` is associated with that hostname).
- The extension makes **no network requests** of any kind and contains no
  remote or third-party code, analytics, or tracking.

## Permissions and why they are needed

- **`storage`** — to save your notes and settings on your device.
- **Access to websites (`http://*/*`, `https://*/*`)** — the extension injects
  the on-page sticky-note button and panel into the pages you visit so you can
  open a note on any site. This access is used **only** to display the note
  interface and to read/write your own note for the current site. The extension
  does not read, collect, or transmit the content of the web pages you visit.

## Your control over your data

- **Export / Import** — you can export all of your notes to a file from the
  settings page, and import them back, at any time.
- **Deletion** — you can delete any note from the settings page. Removing the
  extension, or clearing the browser's extension data, permanently deletes all
  notes and settings.

## Optional eyedropper feature

The color eyedropper uses the browser's built-in
[`EyeDropper` API](https://developer.mozilla.org/docs/Web/API/EyeDropper). The
color you pick is written into your note as text. No image or screen data is
captured, stored, or transmitted by the extension.

## Changes to this policy

If this policy changes, the updated version will be published in this
repository with a new "Last updated" date.

## Contact

Questions about this policy can be sent to **sean.brogan@hotmail.com**.
