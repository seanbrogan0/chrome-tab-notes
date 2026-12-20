// test/setup.js
// Gives Node the one browser API lib/sanitize.js needs: DOMParser, from jsdom.
// Each test file requires this before loading anything from lib/.

const { JSDOM } = require('jsdom');

const { window } = new JSDOM('<!DOCTYPE html>');
globalThis.DOMParser = window.DOMParser;

// Parse sanitizer output the way the extension does (innerHTML), so tests can
// inspect the resulting DOM rather than compare strings.
function parse(html) {
  return new window.DOMParser().parseFromString(html, 'text/html').body;
}

module.exports = { parse };
