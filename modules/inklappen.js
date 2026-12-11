/* Secties inklappen op de opdrachtenpagina van een groep (/groups/school/<id>/assignments).
 * Een sectie is een rij met td.divider-title (Meetmomenten, Opdrachten, of de naam van een plan) plus de rijen eronder
 * tot de volgende sectie. Klik op de kop klapt de rijen in of uit; ingeklapt staat het aantal rijen erbij.
 * Onthouden per sectienaam in chrome.storage.local ingeklapt = { <naam>: true }, dus voor alle groepen tegelijk.
 * Alleen sectienamen, geen gegevens van studenten. De rijen zelf blijven van Vue: we zetten er alleen een attribuut op
 * (stijl.css verbergt tr[data-ext-verborgen]) en een eigen span.ext-klap in de kop. */
Ext.register({
  id: 'inklappen',

  init(Ext) {
    this.aan = true;
    this.ingeklapt = {};
    Ext.root.setAttribute('data-ext-inklappen', '');
    this.klik = (e) => {
      const kop = e.target.closest?.('table.table-group-assignments-overview td.divider-title');
      if (!kop || e.target.closest('a, button, input')) return;
      const naam = this.naam(kop);
      if (!naam) return;
      if (this.ingeklapt[naam]) delete this.ingeklapt[naam]; else this.ingeklapt[naam] = true;
      chrome.storage.local.set({ ingeklapt: this.ingeklapt });
      this.pas();
    };
    document.addEventListener('click', this.klik);
    chrome.storage.local.get('ingeklapt').then(({ ingeklapt }) => {
      if (!this.aan) return;
      this.ingeklapt = ingeklapt && typeof ingeklapt === 'object' ? ingeklapt : {};
      Ext.klaar(() => {
        if (!this.aan) return;
        this.pas();
        this._stop = Ext.volg(() => this.pas(), 300);
      });
    });
  },

  /* De naam van een sectie: de tekst in de kop zonder de uitleg (small) en zonder ons eigen pijltje. */
  naam(kop) {
    let t = '';
    for (const n of kop.childNodes) if (n.nodeType === Node.TEXT_NODE) t += n.textContent;
    return t.replace(/\s+/g, ' ').trim().slice(0, 80);
  },

  /* Zet pijltjes en verborgen rijen goed. Mag vaak draaien: verandert alleen wat afwijkt. */
  pas() {
    for (const tabel of document.querySelectorAll('table.table-group-assignments-overview')) {
      let dicht = false, teller = null, aantal = 0;
      const sluit = () => {                     // alleen schrijven als het verandert, anders blijft Ext.volg afgaan
        const t = dicht ? `${aantal}` : '';
        if (teller && teller.textContent !== t) teller.textContent = t;
      };
      for (const tbody of tabel.tBodies) for (const rij of tbody.rows) {
        const kop = rij.querySelector(':scope > td.divider-title');
        if (kop) {
          sluit();
          dicht = !!this.ingeklapt[this.naam(kop)];
          aantal = 0;
          let klap = kop.querySelector(':scope > .ext-klap');
          if (!klap) {
            klap = document.createElement('span');
            klap.className = 'ext-klap';
            klap.innerHTML = '<span class="ext-pijl" aria-hidden="true"></span><span class="ext-aantal"></span>';
            kop.prepend(klap);
          }
          teller = klap.querySelector('.ext-aantal');
          klap.classList.toggle('ext-dicht', dicht);
          const zet = (a, w) => { if (kop.getAttribute(a) !== w) kop.setAttribute(a, w); };
          zet('role', 'button');
          zet('aria-expanded', String(!dicht));
          zet('title', dicht ? 'Klik om uit te klappen' : 'Klik om in te klappen');
          continue;
        }
        const tussen = rij.cells.length === 1;        // lege tussenrij tussen twee secties: blijft staan
        if (!tussen && dicht) aantal++;
        const verberg = dicht && !tussen;
        if (verberg !== rij.hasAttribute('data-ext-verborgen')) rij.toggleAttribute('data-ext-verborgen', verberg);
      }
      sluit();
    }
  },

  destroy(Ext) {
    this.aan = false;
    this._stop?.();
    document.removeEventListener('click', this.klik);
    Ext.root.removeAttribute('data-ext-inklappen');
    document.querySelectorAll('.ext-klap').forEach((k) => {
      const kop = k.parentElement;
      k.remove();
      kop?.removeAttribute('role'); kop?.removeAttribute('aria-expanded'); kop?.removeAttribute('title');
    });
    document.querySelectorAll('tr[data-ext-verborgen]').forEach((r) => r.removeAttribute('data-ext-verborgen'));
  },
});
