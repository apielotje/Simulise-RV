/* Compacte opdrachtenpagina van een groep (/groups/school/<id>/assignments): smallere kolommen per student,
 * een lagere kop met schuine namen, lagere rijen en sectiekoppen zonder de vaste uitleg. Op het bekijk- en
 * beoordeelscherm een compacte lijst met studenten: lage rijen, korte namen, kolom zo breed als de langste naam.
 * Vooral CSS onder html[data-ext-compact] in stijl.css. Hier alleen de korte naam: voornaam en eerste letter van het
 * laatste woord ("Anna van Dijk" -> "Anna D.") in data-ext-kort op .user-name; de CSS toont die in plaats van de hele
 * naam. De tekst van Simulise blijft staan (Vue), niets wordt bewaard. Alleen schrijven als het verandert.
 * Ook: het blok Omschrijving is in te klappen (klik op de kop) en staat standaard dicht; open per opdracht onthouden
 * zolang de pagina openstaat. */
Ext.register({
  id: 'compact',
  init(Ext) {
    this.aan = true;
    Ext.root.setAttribute('data-ext-compact', '');
    this.open = new Set();
    this.klik = (e) => {
      const h = e.target.closest?.('h2[data-ext-klap]');
      if (!h) return;
      const id = location.pathname;
      if (this.open.has(id)) this.open.delete(id); else this.open.add(id);
      this.namen();
    };
    document.addEventListener('click', this.klik);
    Ext.klaar(() => { if (!this.aan) return; this.namen(); this._stop = Ext.volg(() => this.namen(), 300); });
  },
  kort(naam) {
    const w = String(naam).trim().split(/\s+/).filter(Boolean);
    return w.length < 2 ? w.join('') : `${w[0]} ${w[w.length - 1][0].toUpperCase()}.`;
  },
  /* Pdf-viewer (embedpdf, open shadow root) in het ingeleverde werk zonder eigen scrollbalk: het vak wordt zo hoog als
   * het hele document, zodat je alleen de pagina scrolt. Een ResizeObserver op de inhoud past de hoogte aan bij zoomen. */
  pdfs() {
    this.pdfKijk ||= new WeakSet();
    for (const h of document.querySelectorAll('.ui-file-preview-inline-wrapper embedpdf-container')) {
      if (this.pdfKijk.has(h) || !h.shadowRoot) continue;
      const sc = [...h.shadowRoot.querySelectorAll('div')].find((e) => /auto|scroll/.test(getComputedStyle(e).overflowY));
      const w = h.closest('.ui-file-preview-inline-wrapper');
      if (!sc || !sc.firstElementChild || !w) continue;
      this.pdfKijk.add(h);
      const extra = Math.max(0, w.getBoundingClientRect().height - sc.clientHeight);
      const pas = () => {
        if (!this.aan) return;
        const hoog = `${Math.ceil(sc.scrollHeight + extra)}px`;
        if (w.style.height !== hoog) { w.setAttribute('data-ext-pdf', ''); w.style.setProperty('height', hoog, 'important'); }
      };
      (this.pdfObs ||= []).push(new ResizeObserver(pas));
      this.pdfObs.at(-1).observe(sc.firstElementChild);
      pas();
    }
  },

  namen() {
    this.pdfs();
    for (const e of document.querySelectorAll('.review-group-panel .groups-table > .item .user-name')) {
      const k = this.kort(e.textContent);
      if (k && e.getAttribute('data-ext-kort') !== k) e.setAttribute('data-ext-kort', k);
    }
    // Feedback en beoordelen (Reflecties/rubric, Beoordeling) naast elkaar: data-ext-naast op hun blok; de CSS zet de
    // container op een raster van twee kolommen waarin de rest de hele breedte neemt. Alleen als beide er zijn.
    const blokken = [...document.querySelectorAll('.review-group-panel + .flex-column > .fluid-container-max-width > div')];
    const kop = (b) => (b.querySelector(':scope > h2')?.textContent || '').trim().toLowerCase();
    const naast = blokken.filter((b) => /^(feedback|reflecties|beoordel|rubric)/.test(kop(b)));
    const twee = naast.some((b) => kop(b).startsWith('feedback')) && naast.length >= 2;
    for (const b of blokken) {
      const w = twee && naast.includes(b) ? (kop(b).startsWith('feedback') ? 'fb' : 'oordeel') : null;
      if (w !== b.getAttribute('data-ext-naast')) { if (w) b.setAttribute('data-ext-naast', w); else b.removeAttribute('data-ext-naast'); }
    }
    const h = [...document.querySelectorAll('.fluid-container-max-width > .spacing-bottom-30 > h2')].find((x) => x.textContent.trim() === 'Omschrijving');
    if (h) {
      if (!h.hasAttribute('data-ext-klap')) h.setAttribute('data-ext-klap', '');
      const dicht = !this.open.has(location.pathname);
      if (dicht !== h.parentElement.hasAttribute('data-ext-dicht')) h.parentElement.toggleAttribute('data-ext-dicht', dicht);
    }
  },
  destroy(Ext) {
    this.aan = false;
    this._stop?.();
    this.pdfObs?.forEach((o) => o.disconnect());
    this.pdfObs = [];
    this.pdfKijk = new WeakSet();
    document.querySelectorAll('[data-ext-pdf]').forEach((e) => { e.style.removeProperty('height'); e.removeAttribute('data-ext-pdf'); });
    document.removeEventListener('click', this.klik);
    document.querySelectorAll('[data-ext-kort]').forEach((e) => e.removeAttribute('data-ext-kort'));
    document.querySelectorAll('[data-ext-klap]').forEach((e) => e.removeAttribute('data-ext-klap'));
    document.querySelectorAll('[data-ext-dicht]').forEach((e) => e.removeAttribute('data-ext-dicht'));
    document.querySelectorAll('[data-ext-naast]').forEach((e) => e.removeAttribute('data-ext-naast'));
    Ext.root.removeAttribute('data-ext-compact');
  },
});
