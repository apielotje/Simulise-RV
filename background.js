importScripts('github.js');

// Klik op het icoon van de extensie opent het zijpaneel (paneel.html).
chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {});

// Knop "Extensie" in het menu van Simulise (modules/instellingen.js): open het zijpaneel in dat tabblad.
// Lukt dat niet (Chrome staat het alleen toe direct na een klik), dan openen we het paneel als tabblad.
chrome.runtime.onMessage.addListener((bericht, afzender) => {
  if (bericht?.type !== 'open-paneel') return;
  const tab = afzender.tab;
  chrome.sidePanel.open({ tabId: tab.id, windowId: tab.windowId })
    .catch(() => chrome.runtime.openOptionsPage());
});

// Elk uur kijken of er op GitHub een nieuwere versie staat (zie github.js); ook bij installeren, bijwerken en opstarten.
chrome.alarms.create('controleer', { delayInMinutes: 1, periodInMinutes: 60 });
chrome.alarms.onAlarm.addListener((a) => { if (a.name === 'controleer') GH.controleer(); });
chrome.runtime.onInstalled.addListener(({ reason }) => {
  GH.controleer();
  // Direct na het installeren: welkomstpagina om de extensiemap aan te wijzen (niet bij bijwerken of herladen).
  if (reason === 'install') chrome.tabs.create({ url: chrome.runtime.getURL('welkom.html') });
});
chrome.runtime.onStartup.addListener(() => GH.controleer());
