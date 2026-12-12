/* Zijpaneel: een schakelaar per module uit modules.js, in inklapbare groepen. Wijzigingen gaan direct naar
 * chrome.storage.sync; kern.js in de open Simulise-tabbladen hoort dat en zet de module aan of uit.
 * De in-/uitgeklapte stand van de groepen staat in chrome.storage.local `paneelDicht`. */
(async () => {
  const [inst, { paneelDicht = {} }] = await Promise.all([
    chrome.storage.sync.get(globalThis.STANDAARD),
    chrome.storage.local.get('paneelDicht'),
  ]);
  const lijst = document.getElementById('lijst');
  const dicht = { ...paneelDicht };
  for (const g of globalThis.GROEPEN) {
    const mods = globalThis.MODULES.filter((m) => m.groep === g.id);
    if (!mods.length) continue;
    const groep = document.createElement('details');
    groep.className = 'ext-groep';
    const kop = document.createElement('summary');
    kop.textContent = g.naam;
    if (g.uitleg) { const u = document.createElement('small'); u.textContent = g.uitleg; kop.append(u); }
    groep.append(kop);
    const inhoud = document.createElement('div');
    inhoud.className = 'ext-groep-inhoud';
    for (const m of mods) {
      const label = document.createElement('label');
      const vak = document.createElement('input');
      vak.type = 'checkbox';
      vak.checked = inst[m.sleutel] !== false;
      vak.onchange = () => chrome.storage.sync.set({ [m.sleutel]: vak.checked });
      const tekst = document.createElement('span');
      tekst.textContent = m.naam;
      const uitleg = document.createElement('small');
      uitleg.textContent = m.uitleg;
      tekst.append(uitleg);
      label.append(vak, tekst);
      inhoud.append(label);
    }
    groep.append(inhoud);
    groep.open = !dicht[g.id];
    groep.addEventListener('toggle', () => {
      if (groep.open) delete dicht[g.id]; else dicht[g.id] = true;
      chrome.storage.local.set({ paneelDicht: dicht });
    });
    lijst.append(groep);
  }
})();

/* Als zijpaneel (niet als tabblad): verbinding met background.js houden, zodat de knop Extensie in Simulise weet dat
 * het paneel open is. Op een tweede klik vraagt background.js het paneel te sluiten. */
(async () => {
  if (await chrome.tabs.getCurrent()) return;   // als tabblad geopend: niet meedoen
  const { id: windowId } = await chrome.windows.getCurrent();
  const verbind = () => {
    const port = chrome.runtime.connect({ name: 'zijpaneel' });
    port.postMessage({ windowId });
    port.onMessage.addListener((b) => { if (b?.type === 'sluit') window.close(); });
    port.onDisconnect.addListener(() => setTimeout(verbind, 200));   // achtergrond herstart: opnieuw melden
  };
  verbind();
})();
