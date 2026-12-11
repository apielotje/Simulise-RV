/* Zijpaneel: een schakelaar per module uit modules.js. Wijzigingen gaan direct naar chrome.storage.sync;
 * kern.js in de open Simulise-tabbladen hoort dat en zet de module aan of uit. */
(async () => {
  const inst = await chrome.storage.sync.get(globalThis.STANDAARD);
  const lijst = document.getElementById('lijst');
  for (const m of globalThis.MODULES) {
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
    lijst.append(label);
  }
})();
