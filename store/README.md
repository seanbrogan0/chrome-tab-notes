# Chrome Web Store assets

Marketing assets for the Tab Notes store listing. All images were generated
from the real extension running in Chrome.

## Files

| File | Size | Use in the listing |
|---|---|---|
| `screenshot-1.png` | 1280×800 | Screenshot — notes & checklists on any site |
| `screenshot-2.png` | 1280×800 | Screenshot — color eyedropper |
| `screenshot-3.png` | 1280×800 | Screenshot — checklists, formatting & dark mode |
| `screenshot-4.png` | 1280×800 | Screenshot — settings (search, customize, back up) |
| `promo-tile-440x280.png` | 440×280 | Small promo tile |

The store icon (128×128) lives at [`../icons/icon128.png`](../icons/icon128.png).

## Submission checklist (Developer Dashboard)

These steps happen in the Chrome Web Store Developer Dashboard, not in this repo:

- [ ] Create a developer account and pay the one-time **$5** registration fee
- [ ] Upload a ZIP of the extension (everything in the repo root except this
      `store/` folder, `assets/`, the dev/markdown files and the test tooling:
      `node_modules/`, `test/`, `.github/`, `package.json`, `package-lock.json`. Keep
      `lib/`, which the extension loads)
- [ ] Add the screenshots above (at least one is required)
- [ ] Add the promo tile (optional but recommended)
- [ ] Write the listing description and pick a category (e.g. Productivity)
- [ ] Complete the **Privacy practices** tab:
      - Single purpose: per-website note taking
      - Justify `storage` (saving notes/settings locally)
      - Justify host access (`http://*/*`, `https://*/*`) — needed to show the
        on-page note button on any site; no page content is collected
      - Declare that no user data is collected or transmitted
- [ ] Provide a privacy policy URL — host [`../PRIVACY.md`](../PRIVACY.md)
      publicly (its GitHub URL works, or enable GitHub Pages)
- [ ] Confirm the name "Tab Notes" is available / not misleading

## Regenerating

These assets are produced by `gen-store.js` (kept outside the repo). They are
checked in so the listing imagery is versioned alongside the code.
