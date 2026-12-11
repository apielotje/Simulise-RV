importScripts('github.js');

// Klik op het icoon van de extensie opent het zijpaneel (paneel.html).
chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {});

// Welke vensters het zijpaneel open hebben. Het paneel (paneel.js) houdt zolang het open is een verbinding open
// ("zijpaneel") en zegt in welk venster het staat; sluit het, dan valt de verbinding weg. Stopt Chrome deze
// achtergrond tussendoor, dan maakt het paneel meteen opnieuw verbinding, zodat deze lijst weer klopt.
const openPanelen = new Map();   // windowId -> port
chrome.runtime.onConnect.addListener((port) => {
  if (port.name !== 'zijpaneel') return;
  port.onMessage.addListener((b) => { if (b?.windowId != null) { port.windowId = b.windowId; openPanelen.set(b.windowId, port); } });
  port.onDisconnect.addListener(() => { if (openPanelen.get(port.windowId) === port) openPanelen.delete(port.windowId); });
});

// Knop "Extensie" in het menu van Simulise (modules/instellingen.js): zijpaneel open of dicht.
// Openen moet direct (zonder await), want Chrome staat het alleen toe meteen na een klik. Lukt het niet,
// dan openen we het paneel als tabblad.
chrome.runtime.onMessage.addListener((bericht, afzender) => {
  if (bericht?.type !== 'open-paneel') return;
  const tab = afzender.tab;
  const open = openPanelen.get(tab.windowId);
  if (open) { open.postMessage({ type: 'sluit' }); return; }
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
