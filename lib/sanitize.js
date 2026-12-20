// lib/sanitize.js
// Shared HTML sanitizer, loaded by the content script (manifest), the options
// page (<script>) and the Node tests (require). It needs only a global
// DOMParser: in the extension that's the browser's, in tests it's jsdom's.

(function (root) {
  // Tags a note may contain. Everything else is unwrapped (its text kept).
  const ALLOWED = new Set(['B', 'STRONG', 'I', 'EM', 'U', 'UL', 'OL', 'LI', 'BR', 'DIV', 'SPAN', 'P']);

  // Copy across the only two attributes we allow: the checklist marker on
  // <ul> and the ticked state on <li>. All others (on*, style, href...) drop.
  function keepAttrs(src, el) {
    if (src.tagName === 'UL' && src.getAttribute('class') === 'tn-checklist') {
      el.setAttribute('class', 'tn-checklist');
    }
    if (src.tagName === 'LI' && src.getAttribute('data-checked') === 'true') {
      el.setAttribute('data-checked', 'true');
    }
  }

  // Whitelist-walk the parsed tree, rebuilding it from fresh elements so no
  // attribute or node type we didn't explicitly allow can survive.
  function sanitize(html) {
    const doc = new DOMParser().parseFromString(html || '', 'text/html');

    function clean(node) {
      const frag = doc.createDocumentFragment();
      node.childNodes.forEach((child) => {
        if (child.nodeType === 3) {
          frag.appendChild(doc.createTextNode(child.nodeValue));
        } else if (child.nodeType === 1) {
          const inner = clean(child);
          if (ALLOWED.has(child.tagName)) {
            const el = doc.createElement(child.tagName.toLowerCase());
            keepAttrs(child, el);
            el.appendChild(inner);
            frag.appendChild(el);
          } else {
            frag.appendChild(inner); // unwrap disallowed tag, keep its text
          }
        }
        // Comments, processing instructions etc. are dropped.
      });
      return frag;
    }

    const out = doc.createElement('div');
    out.appendChild(clean(doc.body));
    return out.innerHTML;
  }

  // A note with no visible text and no list items counts as nonexistent.
  function isBlank(html) {
    if (!html) return true;
    const body = new DOMParser().parseFromString(sanitize(html), 'text/html').body;
    return body.textContent.trim() === '' && !body.querySelector('li');
  }

  // Export for Node (tests) or expose as a global in the browser.
  const api = { sanitize, isBlank, ALLOWED };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.TabNotesSanitize = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
