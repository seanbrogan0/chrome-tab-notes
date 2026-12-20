// test/sanitize.test.js
// Unit tests for lib/sanitize.js: the whitelist that keeps scripts and
// attributes out of notes, both on load and on import.

const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { parse } = require('./setup.js');
const { sanitize, isBlank, ALLOWED } = require('../lib/sanitize.js');

// Assert every element in sanitized output is allowed and carries only the
// two permitted attributes. Re-parsing catches anything that only becomes
// dangerous after a serialize/parse round trip.
function assertSafe(html) {
  const out = sanitize(html);
  parse(out).querySelectorAll('*').forEach((el) => {
    assert.ok(ALLOWED.has(el.tagName), `disallowed <${el.tagName}> in ${JSON.stringify(out)}`);
    [...el.attributes].forEach((a) => {
      const ok = (el.tagName === 'UL' && a.name === 'class' && a.value === 'tn-checklist')
              || (el.tagName === 'LI' && a.name === 'data-checked' && a.value === 'true');
      assert.ok(ok, `attribute ${a.name}="${a.value}" on <${el.tagName}> in ${JSON.stringify(out)}`);
    });
  });
  return out;
}

/* --- Allowed formatting is preserved --- */
describe('sanitize: keeps allowed formatting', () => {
  test('inline formatting tags', () => {
    const html = '<b>b</b><strong>s</strong><i>i</i><em>e</em><u>u</u><span>sp</span>';
    assert.equal(sanitize(html), html);
  });

  test('block tags and line breaks', () => {
    const html = '<div>one</div><p>two<br>three</p>';
    assert.equal(sanitize(html), html);
  });

  test('bulleted and numbered lists', () => {
    const html = '<ul><li>a</li></ul><ol><li>1</li></ol>';
    assert.equal(sanitize(html), html);
  });

  test('checklist class and ticked state', () => {
    const html = '<ul class="tn-checklist"><li data-checked="true">done</li><li>todo</li></ul>';
    assert.equal(sanitize(html), html);
  });

  test('uppercase tag names are normalised', () => {
    assert.equal(sanitize('<B>x</B>'), '<b>x</b>');
  });

  test('plain text, including encoded angle brackets, stays text', () => {
    assert.equal(sanitize('a &lt;b&gt; &amp; c'), 'a &lt;b&gt; &amp; c');
  });

  test('empty, null and undefined give an empty string', () => {
    assert.equal(sanitize(''), '');
    assert.equal(sanitize(null), '');
    assert.equal(sanitize(undefined), '');
  });
});

/* --- Disallowed content is removed --- */
describe('sanitize: strips unsafe content', () => {
  // A leading <script> is parsed into <head> (standard HTML parsing), so it
  // is dropped entirely; only <body> content is kept.
  test('leading script element is dropped', () => {
    assert.equal(assertSafe('<script>alert(1)</script>'), '');
  });

  test('script inside the note is unwrapped to inert text', () => {
    assert.equal(assertSafe('hi<script>alert(1)</script>'), 'hialert(1)');
  });

  test('event handlers on allowed tags are dropped', () => {
    assert.equal(sanitize('<b onclick="alert(1)">x</b>'), '<b>x</b>');
  });

  test('style and id attributes are dropped', () => {
    assert.equal(sanitize('<p style="color:red" id="a">x</p>'), '<p>x</p>');
  });

  test('img with onerror disappears entirely', () => {
    assert.equal(assertSafe('<img src=x onerror="alert(1)">'), '');
  });

  test('javascript: link is unwrapped, text kept', () => {
    assert.equal(sanitize('<b><a href="javascript:alert(1)">click</a></b>'), '<b>click</b>');
  });

  test('comments are dropped', () => {
    assert.equal(sanitize('a<!-- secret -->b'), 'ab');
  });

  test('checklist class must match exactly', () => {
    assert.equal(sanitize('<ul class="tn-checklist evil"><li>x</li></ul>'), '<ul><li>x</li></ul>');
    assert.equal(sanitize('<ol class="tn-checklist"><li>x</li></ol>'), '<ol><li>x</li></ol>');
  });

  test('other attributes on a checklist <ul> or ticked <li> are dropped', () => {
    assert.equal(
      sanitize('<ul class="tn-checklist" onclick="alert(1)" style="x"><li data-checked="true" onmouseover="alert(1)">x</li></ul>'),
      '<ul class="tn-checklist"><li data-checked="true">x</li></ul>');
  });

  test('data-checked only survives as "true" on <li>', () => {
    assert.equal(sanitize('<ul><li data-checked="yes">x</li></ul>'), '<ul><li>x</li></ul>');
    assert.equal(sanitize('<p data-checked="true">x</p>'), '<p>x</p>');
  });

  // Known XSS shapes, including ones that rely on parser quirks.
  const payloads = [
    '<svg onload=alert(1)><b>x</b></svg>',
    '<math><mtext><table><mglyph><style><img src=x onerror=alert(1)>',
    '<noscript><p title="</noscript><img src=x onerror=alert(1)>">',
    '<iframe srcdoc="<script>alert(1)</script>"></iframe>',
    '<form><button formaction="javascript:alert(1)">x</button></form>',
    '<div><template><img src=x onerror=alert(1)></template></div>',
    '<a href="&#106;avascript:alert(1)">x</a>',
    '<p><style>*{background:url(javascript:alert(1))}</style>x</p>',
    '<object data="data:text/html,<script>alert(1)</script>"></object>',
    '<li data-checked="true" onclick="alert(1)">x</li>',
  ];
  payloads.forEach((p) => {
    test(`payload is neutralised: ${p}`, () => { assertSafe(p); });
  });

  test('output is stable when sanitized again', () => {
    payloads.concat('<ul class="tn-checklist"><li data-checked="true">a</li></ul>').forEach((p) => {
      const once = sanitize(p);
      assert.equal(sanitize(once), once, p);
    });
  });
});

/* --- isBlank --- */
describe('isBlank', () => {
  test('treats empty, whitespace and markup-only notes as blank', () => {
    ['', null, undefined, '   ', '<br>', '<div><br></div>', '<p>&nbsp;</p>', '<b> </b>'].forEach((v) =>
      assert.equal(isBlank(v), true, JSON.stringify(v)));
  });

  test('treats notes with text as not blank', () => {
    ['x', '<b>hi</b>', '&amp;', '<p> 0 </p>'].forEach((v) =>
      assert.equal(isBlank(v), false, JSON.stringify(v)));
  });

  test('an empty list or checklist is not blank', () => {
    assert.equal(isBlank('<ul class="tn-checklist"><li><br></li></ul>'), false);
  });

  test('text only inside a stripped tag still counts', () => {
    assert.equal(isBlank('<a href="#">link</a>'), false);
  });

  test('an image alone is blank once sanitized', () => {
    assert.equal(isBlank('<img src=x>'), true);
  });
});
