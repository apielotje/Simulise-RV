/* Compacte opdrachtenpagina van een groep (/groups/school/<id>/assignments): smallere kolommen per student,
 * een lagere kop met schuine namen, lagere rijen en sectiekoppen zonder de vaste uitleg. Op het bekijk- en
 * beoordeelscherm een compacte lijst met studenten: lage rijen, korte namen, kolom zo breed als de langste naam.
 * Vooral CSS onder html[data-ext-compact] in stijl.css. Hier alleen de korte naam: voornaam en eerste letter van het
 * laatste woord ("Anna van Dijk" -> "Anna D.") in data-ext-kort op .user-name; de CSS toont die in plaats van de hele
 * naam. De tekst van Simulise blijft staan (Vue), niets wordt bewaard. Alleen schrijven als het verandert. */
Ext.register({
  id: 'compact',
  init(Ext) {
    this.aan = true;
    Ext.root.setAttribute('data-ext-compact', '');
    Ext.klaar(() => { if (!this.aan) return; this.namen(); this._stop = Ext.volg(() => this.namen(), 300); });
  },
  kort(naam) {
    const w = String(naam).trim().split(/\s+/).filter(Boolean);
    return w.length < 2 ? w.join('') : `${w[0]} ${w[w.length - 1][0].toUpperCase()}.`;
  },
  namen() {
    for (const e of document.querySelectorAll('.review-group-panel .groups-table > .item .user-name')) {
      const k = this.kort(e.textContent);
      if (k && e.getAttribute('data-ext-kort') !== k) e.setAttribute('data-ext-kort', k);
    }
  },
  destroy(Ext) {
    this.aan = false;
    this._stop?.();
    document.querySelectorAll('[data-ext-kort]').forEach((e) => e.removeAttribute('data-ext-kort'));
    Ext.root.removeAttribute('data-ext-compact');
  },
});
