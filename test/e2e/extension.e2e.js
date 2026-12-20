// test/e2e/extension.e2e.js
// End-to-end tests: load the unpacked extension into real Chromium and drive
// it through pages, tabs and the settings page. Run with `npm run test:e2e`.
// Needs a Playwright Chromium (`npx playwright install chromium`), or set
// CHROMIUM_PATH to an existing Chromium binary.

const { test, describe, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const { chromium } = require('playwright');

const EXT = path.resolve(__dirname, '../..');
const KEY = 'tab_notes_v1_localhost';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* --- Helpers --- */

// Launch Chromium with the extension at `extDir`. Extensions need full
// Chromium (new headless), not the stripped headless shell.
function launch(extDir, profileDir = '') {
  const opts = {
    headless: true,
    args: [`--disable-extensions-except=${extDir}`, `--load-extension=${extDir}`],
  };
  if (process.env.CHROMIUM_PATH) opts.executablePath = process.env.CHROMIUM_PATH;
  else opts.channel = 'chromium';
  return chromium.launchPersistentContext(profileDir, opts);
}

async function serviceWorker(ctx) {
  const [sw] = ctx.serviceWorkers();
  return sw || ctx.waitForEvent('serviceworker');
}

// Copy just the shipped extension files, so a test can change the manifest.
function copyExtension() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tab-notes-ext-'));
  const skip = new Set(['.git', 'node_modules', 'test', 'store', 'assets']);
  fs.cpSync(EXT, dir, { recursive: true, filter: (src) => !skip.has(path.basename(src)) });
  return dir;
}

function setVersion(dir, version) {
  const p = path.join(dir, 'manifest.json');
  const m = JSON.parse(fs.readFileSync(p, 'utf8'));
  m.version = version;
  fs.writeFileSync(p, JSON.stringify(m, null, 2));
}

/* --- Main suite: one browser, storage cleared before each test --- */
describe('Tab Notes extension', () => {
  let server, url, ctx, sw;

  // Local page that counts keydown events reaching the page itself.
  before(async () => {
    server = http.createServer((req, res) => {
      res.setHeader('content-type', 'text/html');
      res.end('<!DOCTYPE html><h1>test page</h1><script>window.keys = 0; document.addEventListener("keydown", () => window.keys++);</script>');
    });
    await new Promise((r) => server.listen(0, '127.0.0.1', r));
    url = `http://localhost:${server.address().port}/`;
    ctx = await launch(EXT);
    sw = await serviceWorker(ctx);
  });

  after(async () => {
    await ctx?.close();
    server?.close();
  });

  // Close the previous test's tabs first: closing flushes any unsaved edits,
  // which would otherwise land in storage after it was cleared.
  beforeEach(async () => {
    for (const p of ctx.pages()) await p.close();
    await sleep(300);
    await sw.evaluate(() => chrome.storage.local.clear());
  });

  const storage = () => sw.evaluate(() => chrome.storage.local.get(null));
  const note = (page) => page.locator('#__tab-notes-root__');

  // Open the test page and show its note.
  async function openNote() {
    const page = await ctx.newPage();
    await page.goto(url);
    await page.waitForSelector('#__tab-notes-root__');
    await note(page).locator('.toggle-btn').click();
    return page;
  }

  async function typeInNote(page, text) {
    await page.bringToFront();
    await note(page).locator('#editor').click();
    await page.keyboard.press('End');
    await page.keyboard.type(text);
  }

  test('registers the toggle-note keyboard command', async () => {
    const cmds = await sw.evaluate(() => chrome.commands.getAll());
    assert.ok(cmds.some((c) => c.name === 'toggle-note'));
  });

  test('saves typed text after the debounce', async () => {
    const page = await openNote();
    await typeInNote(page, 'hello');
    await sleep(1200);
    assert.equal((await storage())[KEY], 'hello');
  });

  test('keystrokes in the note do not reach the page', async () => {
    const page = await openNote();
    await typeInNote(page, 'k j / s');
    assert.equal(await page.evaluate(() => window.keys), 0);
  });

  test('flushes unsaved edits when the tab closes', async () => {
    const page = await openNote();
    await typeInNote(page, 'closing fast');
    await page.close({ runBeforeUnload: true }); // well inside the 800ms debounce
    await sleep(500);
    assert.equal((await storage())[KEY], 'closing fast');
  });

  test('removes the note from storage when emptied', async () => {
    const page = await openNote();
    await typeInNote(page, 'temp');
    await sleep(1200);
    await page.keyboard.press('Control+A');
    await page.keyboard.press('Backspace');
    await sleep(1200);
    assert.ok(!(KEY in await storage()));
  });

  test('two tabs: conflict bar, then "Keep mine" wins in both', async () => {
    await sw.evaluate((k) => chrome.storage.local.set({ [k]: 'base' }), KEY);
    const a = await openNote();
    const b = await openNote();
    await typeInNote(a, ' A');
    await typeInNote(b, ' B');
    await sleep(1500);

    const bar = (p) => note(p).locator('#conflict-bar').isVisible();
    const [barA, barB] = [await bar(a), await bar(b)];
    assert.notEqual(barA, barB, 'exactly one tab should show the conflict bar');

    const loser = barA ? a : b;
    const winner = barA ? b : a;
    assert.equal(await note(loser).locator('#save-status').textContent(), 'Not saved');

    await note(loser).locator('#keep-mine-btn').click();
    await sleep(400);
    const mine = await note(loser).locator('#editor').innerHTML();
    assert.equal((await storage())[KEY], mine);
    assert.equal(await note(winner).locator('#editor').innerHTML(), mine);
  });

  test('two tabs: "Load theirs" discards local edits', async () => {
    await sw.evaluate((k) => chrome.storage.local.set({ [k]: 'base' }), KEY);
    const a = await openNote();
    const b = await openNote();
    await typeInNote(a, ' A');
    await typeInNote(b, ' B');
    await sleep(1500);

    const loser = (await note(a).locator('#conflict-bar').isVisible()) ? a : b;
    const stored = (await storage())[KEY];
    await note(loser).locator('#load-theirs-btn').click();
    await sleep(400);
    assert.equal(await note(loser).locator('#editor').innerHTML(), stored);
    assert.equal(await note(loser).locator('#conflict-bar').isVisible(), false);
    assert.equal((await storage())[KEY], stored);
  });

  /* --- Settings page import --- */
  describe('backup import', () => {
    let backupFile;

    before(() => {
      backupFile = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'tab-notes-bk-')), 'backup.json');
      fs.writeFileSync(backupFile, JSON.stringify({
        settings: { color: 'pink', evil: 1 },
        notes: { a: 'theirs', b: 'same', c: 'new<img src=x onerror=alert(1)>', d: '' },
      }));
    });

    async function startImport() {
      await sw.evaluate(() => chrome.storage.local.set({ tab_notes_v1_a: 'mine', tab_notes_v1_b: 'same' }));
      const id = sw.url().split('/')[2];
      const page = await ctx.newPage();
      await page.goto(`chrome-extension://${id}/options.html`);
      await page.setInputFiles('#import-file', backupFile);
      await page.waitForSelector('#import-modal:not(.hidden)');
      return page;
    }

    test('summary counts new and clashing notes', async () => {
      const page = await startImport();
      assert.equal(await page.textContent('#import-summary'),
        'This backup has 1 note for new sites and 1 note for sites that already have a different note.');
    });

    test('"Keep existing" leaves clashes and settings alone', async () => {
      const page = await startImport();
      await page.click('#import-keep');
      await sleep(300);
      const s = await storage();
      assert.equal(s.tab_notes_v1_a, 'mine');
      assert.equal(s.tab_notes_v1_c, 'new');
      assert.ok(!('tab_notes_v1_d' in s));
      assert.ok(!('tab_notes_settings' in s));
    });

    test('"Overwrite matches" with settings replaces both, settings validated', async () => {
      const page = await startImport();
      await page.check('#import-settings');
      await page.click('#import-overwrite');
      await sleep(300);
      const s = await storage();
      assert.equal(s.tab_notes_v1_a, 'theirs');
      assert.equal(s.tab_notes_settings.color, 'pink');
      assert.ok(!('evil' in s.tab_notes_settings));
    });

    test('Cancel writes nothing', async () => {
      const page = await startImport();
      await page.click('#import-cancel');
      await sleep(300);
      const s = await storage();
      assert.equal(s.tab_notes_v1_a, 'mine');
      assert.ok(!('tab_notes_v1_c' in s));
    });
  });
});

/* --- Upgrade path: blank notes from older versions are cleaned up --- */
describe('upgrade cleanup', () => {
  test('removes blank notes on update, keeps real ones', async () => {
    const ext = copyExtension();
    const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'tab-notes-prof-'));
    try {
      // Install as 1.2.0 and seed notes an older version could have left.
      setVersion(ext, '1.2.0');
      let ctx = await launch(ext, profile);
      let sw = await serviceWorker(ctx);
      await sw.evaluate(() => chrome.storage.local.set({
        tab_notes_v1_empty: '', tab_notes_v1_br: '<br>', tab_notes_v1_nbsp: '<div>&nbsp; </div>', tab_notes_v1_ws: '   ',
        tab_notes_v1_text: '<b>hi</b>', tab_notes_v1_amp: '&amp;', tab_notes_v1_list: '<ul class="tn-checklist"><li><br></li></ul>',
        tab_notes_settings: { color: 'blue' },
      }));
      await ctx.close();

      // Relaunch the same profile on a newer version: onInstalled('update') runs.
      setVersion(ext, '1.3.0');
      ctx = await launch(ext, profile);
      sw = await serviceWorker(ctx);
      await sleep(1500);
      const keys = Object.keys(await sw.evaluate(() => chrome.storage.local.get(null))).sort();
      await ctx.close();

      assert.deepEqual(keys, ['tab_notes_settings', 'tab_notes_v1_amp', 'tab_notes_v1_list', 'tab_notes_v1_text']);
    } finally {
      fs.rmSync(ext, { recursive: true, force: true });
      fs.rmSync(profile, { recursive: true, force: true });
    }
  });
});
