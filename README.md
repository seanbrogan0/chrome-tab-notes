# Tab Notes 📝

A Chrome extension that gives you a sticky note on every website you visit. Jot down thoughts about a site, and they'll be right there waiting the next time you come back — on any page of that site, in any tab or window.

![Tab Notes demo](assets/demo.gif)

## Features

- **One note per website** — notes are keyed by domain, so your note for `github.com` follows you across every page on GitHub
- **Rich-text formatting** — a Word-style toolbar with **Bold**, *Italic*, <u>Underline</u>, bullet lists, and numbered lists
- **Auto-save** — notes save as you type, no buttons to press
- **Draggable** — grab the note by its header and put it anywhere on the page
- **Persistent** — notes are stored locally with `chrome.storage.local` and survive restarts, new tabs, and new windows
- **Unobtrusive** — just a small sticky-pad button in the corner until you need it; rendered in a Shadow DOM so it never clashes with the site's own styles

## Install

1. Clone or download this repository
2. Open `chrome://extensions` in Chrome
3. Enable **Developer mode** (toggle in the top-right)
4. Click **Load unpacked** and select this folder

That's it — visit any website and look for the amber button in the bottom-right corner.

## How it works

| File | Purpose |
|---|---|
| `manifest.json` | Manifest V3 config — requests only the `storage` permission |
| `content.js` | Injects the sticky note UI into every page via a content script |
| `icons/` | Extension icons |

Notes are stored under a key derived from the page's hostname (`tab_notes_v1_<hostname>`), so every tab on the same site reads and writes the same note. Nothing ever leaves your machine.
