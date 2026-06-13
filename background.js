// Service worker: bridges the toolbar icon and the in-note gear to the
// content script / options page, and drives the toolbar badge that shows
// when the current site has a saved note.

const ACCENTS = {
  yellow: '#E65100',
  pink:   '#AD1457',
  blue:   '#0D47A1',
  green:  '#1B5E20',
};

chrome.action.onClicked.addListener((tab) => {
  if (!tab || !tab.id) return;
  chrome.tabs.sendMessage(tab.id, { type: 'toggleNote' }).catch(() => {
    // No content script on this page (e.g. chrome:// or the page predates
    // install). Nothing to toggle — fail quietly.
  });
});

chrome.runtime.onMessage.addListener((msg, sender) => {
  if (msg && msg.type === 'openOptions') {
    chrome.runtime.openOptionsPage();
    return;
  }

  // Per-tab badge: the content script reports whether its site has a note.
  if (msg && msg.type === 'noteBadge' && sender.tab && sender.tab.id != null) {
    const tabId = sender.tab.id;
    if (msg.hasNote) {
      chrome.action.setBadgeText({ tabId, text: '●' }); // ●
      chrome.storage.local.get('tab_notes_settings', (r) => {
        const color = (r.tab_notes_settings && r.tab_notes_settings.color) || 'yellow';
        chrome.action.setBadgeBackgroundColor({ tabId, color: ACCENTS[color] || ACCENTS.yellow });
        if (chrome.action.setBadgeTextColor) {
          chrome.action.setBadgeTextColor({ tabId, color: '#FFFFFF' });
        }
      });
    } else {
      chrome.action.setBadgeText({ tabId, text: '' });
    }
  }
});
