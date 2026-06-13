// Service worker: bridges the toolbar icon and the in-note gear to the
// content script / options page. Content scripts can't call openOptionsPage
// directly, so they message us instead.

chrome.action.onClicked.addListener((tab) => {
  if (!tab || !tab.id) return;
  chrome.tabs.sendMessage(tab.id, { type: 'toggleNote' }).catch(() => {
    // No content script on this page (e.g. chrome:// or the page predates
    // install). Nothing to toggle — fail quietly.
  });
});

chrome.runtime.onMessage.addListener((msg) => {
  if (msg && msg.type === 'openOptions') {
    chrome.runtime.openOptionsPage();
  }
});
