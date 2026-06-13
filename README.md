# Tab Notes 📝

A Chrome extension that gives you a sticky note on every website you visit. Jot down thoughts about a site, and they'll be right there waiting the next time you come back — on any page of that site, in any tab or window.

![Tab Notes demo](assets/demo.gif)

## Features

- **One note per website** — notes are keyed by domain, so your note for `github.com` follows you across every page on GitHub
- **Rich-text formatting** — a Word-style toolbar with **Bold**, *Italic*, <u>Underline</u>, bullet lists, and numbered lists
- **Color eyedropper** — pick any color on the page and drop its code straight into the note (Hex or RGB)
- **Auto-save** — notes save as you type, no buttons to press
- **Draggable** — grab the note by its header and put it anywhere on the page
- **Persistent** — notes are stored locally with `chrome.storage.local` and survive restarts, new tabs, and new windows
- **Settings page** — customize the look and manage every note you've saved (see below)
- **Unobtrusive** — just a small sticky-pad button in the corner until you need it; rendered in a Shadow DOM so it never clashes with the site's own styles

## Install

1. Clone or download this repository
2. Open `chrome://extensions` in Chrome
3. Enable **Developer mode** (toggle in the top-right)
4. Click **Load unpacked** and select this folder

That's it — visit any website and look for the amber button in the bottom-right corner.

## Using it

- **Open a note:** click the floating sticky-pad button in the bottom-right corner, or click the **Tab Notes toolbar icon** to toggle the note on the current tab.
- **Format text:** use the toolbar inside the note (Bold / Italic / Underline / bullet list / numbered list).
- **Pick a color:** click the eyedropper icon in the note's header, then click any color on the page — its code is appended to the note on its own line. Choose Hex or RGB output in settings.
- **Move it:** drag the note by its colored header.
- **Open settings:** click the ⚙️ gear icon in the note's header.

> The eyedropper uses the browser's native [`EyeDropper` API](https://developer.mozilla.org/docs/Web/API/EyeDropper), which requires a secure context — it works on `https://` pages (and `localhost`), but not on plain `http://` sites.

## Settings

The settings page can be reached two ways:

1. The **⚙️ gear icon** in any note's header
2. `chrome://extensions` → **Tab Notes** → **Details** → **Extension options**

It offers:

| Section | What you can do |
|---|---|
| **Appearance** | Pick a note **color** (Yellow / Pink / Blue / Green), set the **default size** (Small / Medium / Large), choose the **eyedropper color format** (Hex or RGB), and toggle whether the floating note button **auto-shows on every site** (when off, open notes with the toolbar icon instead). Changes apply live to open tabs. |
| **Saved notes** | See every site you have a note for. **View** a note's contents, **Open** that site in a new tab, or **Delete** a note. |
| **Backup** | **Export** all notes to a JSON file, or **Import** them back — handy for backups or moving to another computer (storage is local-only). |

## How it works

| File | Purpose |
|---|---|
| `manifest.json` | Manifest V3 config — requests only the `storage` permission |
| `content.js` | Injects the sticky note UI into every page via a content script |
| `background.js` | Service worker — opens settings from the in-note gear and toggles the note when the toolbar icon is clicked |
| `options.html` / `options.css` / `options.js` | The settings page |
| `icons/` | Extension icons |

Notes are stored under a key derived from the page's hostname (`tab_notes_v1_<hostname>`), so every tab on the same site reads and writes the same note. Settings live under `tab_notes_settings`. Stored note content is sanitized to basic formatting tags (so imported files can't smuggle scripts). Nothing ever leaves your machine.
