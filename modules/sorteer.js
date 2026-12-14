/* Sorteerkeuze boven de studentenlijst op het bekijk- en beoordeelscherm (/@gebruiker/assignment/<id>/view|review).
 * Kies achternaam (standaard), voornaam of status/beoordeling; met het pijltje keert de richting om.
 * De volgorde gaat via CSS `order` op de items (de lijst wordt een flex-kolom), zodat Vue de DOM niet hoeft te
 * herordenen. Status gebruikt `data-ext-ll` van de module leerlijnen (vol/bijna/deels/weinig/geen), anders het
 * statusicoon (vinkje of uitroepteken). De keuze staat in chrome.storage.local `sorteerKeuze`, zonder namen. */
Ext.register({
  id: 'sorteer',

  init(Ext) {
    this.aan = true;
    Ext.root.setAttribute('data-ext-sorteer', '');
    this.keuze = { sleutel: 'achternaam', oplopend: true };
    this.laden = chrome.storage.local.get('sorteerKeuze').then(({ sorteerKeuze: k }) => {
      if (k && ['achternaam', 'voornaam', 'status'].includes(k.sleutel)) {
        this.keuze = { sleutel: k.sleutel, oplopend: k.oplopend !== false };
      }
    }).catch(() => {});
    Ext.klaar(() => {
      if (!this.aan) return;
      this.laden.then(() => this.pas());
      this._stop = Ext.volg(() => this.pas(), 300);
    });
  },

  bewaar() { chrome.storage.local.set({ sorteerKeuze: this.keuze }).catch(() => {}); },

  pagina() { return /\/assignment\/[^/]+\/(view|review)(?:$|[/?#])/.test(location.pathname); },

  /* Volledige naam uit de uitgeklapte lijst; ingeklapt staat de naam in de tooltip van de avatar. */
  naam(item) {
    const n = item.querySelector('.user-name')?.textContent;
    if (n?.trim()) return n.trim();
    const a = item.querySelector('.avatar');
    return (a?.getAttribute('data-original-title') || a?.getAttribute('title') || '').trim();
  },

  delen(naam) {
    const w = String(naam).trim().split(/\s+/).filter(Boolean);
    return { voornaam: w[0] || '', achternaam: w.length > 1 ? w[w.length - 1] : '' };
  },

  rang(item) {
    const ll = item.getAttribute('data-ext-ll');
    const llRang = { vol: 0, bijna: 1, deels: 2, weinig: 3, geen: 4 }[ll];
    if (llRang != null) return llRang;
    const st = item.querySelector('.user-status');
    if (!st) return 7;
    if (st.querySelector('.fa-check')) return 0;
    if (st.querySelector('.fa-exclamation-circle')) return 5;
    if (st.querySelector('.fa-clock')) return 6;
    return 7;
  },

  vergelijk(a, b) {
    const k = this.keuze.sleutel;
    if (k === 'status') {
      // Geen tiebreak op naam: ingeklapt zijn de namen niet in de DOM, dan zou de volgorde bij in-/uitklappen wisselen.
      return this.rang(a.item) - this.rang(b.item);
    } else {
      const va = this.delen(a.naam), vb = this.delen(b.naam);
      const eerste = k === 'voornaam' ? 'voornaam' : 'achternaam';
      const tweede = k === 'voornaam' ? 'achternaam' : 'voornaam';
      const d = va[eerste].localeCompare(vb[eerste], 'nl', { numeric: true, sensitivity: 'base' });
      if (d) return d;
      const d2 = va[tweede].localeCompare(vb[tweede], 'nl', { numeric: true, sensitivity: 'base' });
      if (d2) return d2;
    }
    return a.naam.localeCompare(b.naam, 'nl', { numeric: true, sensitivity: 'base' });
  },

  sorteer(tabel) {
    const items = [...tabel.querySelectorAll(':scope > .item')];
    if (!items.length) return;
    const rijen = items.map((item) => ({ item, naam: this.naam(item) }));
    rijen.sort((a, b) => this.vergelijk(a, b));
    if (!this.keuze.oplopend) rijen.reverse();
    rijen.forEach((r, i) => { if (r.item.style.order !== String(i)) r.item.style.order = String(i); });
  },

  knoppen(bar) {
    const knop = bar.querySelector('button');
    if (!knop) return;
    const t = this.keuze.oplopend ? '\u2191' : '\u2193';
    if (knop.textContent !== t) knop.textContent = t;
    knop.title = this.keuze.oplopend ? 'Oplopend; klik voor aflopend' : 'Aflopend; klik voor oplopend';
  },

  pas() {
    if (!this.aan || !this.pagina()) { this.weg(); return; }
    const paneel = document.querySelector('.review-group-panel');
    const tabel = paneel?.querySelector('.groups-table');
    if (!tabel) { this.weg(); return; }
    let bar = paneel.querySelector('.ext-sorteer');
    if (!bar?.isConnected) {
      bar = document.createElement('div');
      bar.className = 'ext-sorteer';
      bar.innerHTML = '<select aria-label="Sorteer de studentenlijst">'
        + '<option value="achternaam">Achternaam</option><option value="voornaam">Voornaam</option>'
        + '<option value="status">Status/beoordeling</option></select><button type="button"></button>';
      bar.querySelector('select').addEventListener('change', (e) => {
        this.keuze.sleutel = e.target.value;
        this.keuze.oplopend = true;
        this.bewaar();
        this.pas();
      });
      bar.querySelector('button').addEventListener('click', () => {
        this.keuze.oplopend = !this.keuze.oplopend;
        this.bewaar();
        this.pas();
      });
      tabel.before(bar);
    }
    const sel = bar.querySelector('select');
    if (sel.value !== this.keuze.sleutel) sel.value = this.keuze.sleutel;
    this.knoppen(bar);
    this.sorteer(tabel);
  },

  weg() {
    document.querySelector('.review-group-panel .ext-sorteer')?.remove();
  },

  destroy(Ext) {
    this.aan = false;
    this._stop?.();
    this.weg();
    document.querySelectorAll('.review-group-panel .groups-table > .item[style*="order"]')
      .forEach((e) => e.style.removeProperty('order'));
    Ext.root.removeAttribute('data-ext-sorteer');
  },
});
