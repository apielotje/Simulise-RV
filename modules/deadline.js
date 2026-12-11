/* Opdrachten op deadline, op de opdrachtenpagina van een groep (/groups/school/<id>/assignments).
 * Simulise zet de rijen per sectie (Meetmomenten, Opdrachten, een plan) op naam. Deze module zet ze binnen elke sectie
 * op deadline: eerst de vroegste, opdrachten zonder deadline ("Deadline aanpassen") onderaan in hun oude volgorde.
 * De deadline staat in de eerste cel als "Deadline: 06-11-2026 16:30". De pagina is HTML van de server (geen Vue), dus
 * rijen verplaatsen mag. De oude plek staat in data-ext-plek; uitzetten zet alles terug. Alleen verplaatsen als de
 * volgorde afwijkt, anders blijft Ext.volg afgaan.
 */
Ext.register({
  id: 'deadline',

  init(Ext) {
    this.aan = true;
    Ext.klaar(() => {
      if (!this.aan) return;
      this.pas();
      this._stop = Ext.volg(() => this.pas(), 300);
    });
  },

  /* Tijd in ms uit "Deadline: d-m-jjjj uu:mm", of Infinity als er geen deadline is. */
  tijd(rij) {
    const m = (rij.cells[0]?.textContent || '').match(/Deadline:\s*(\d{1,2})-(\d{1,2})-(\d{4})(?:\s+(\d{1,2}):(\d{2}))?/);
    return m ? new Date(+m[3], +m[2] - 1, +m[1], +(m[4] || 23), +(m[5] || 59)).getTime() : Infinity;
  },

  /* Groepen rijen tussen twee koppen (td.divider-title) of tussenrijen (één cel). */
  groepen(tbody) {
    const uit = [];
    let g = [];
    for (const rij of tbody.rows) {
      if (rij.querySelector(':scope > td.divider-title') || rij.cells.length === 1) { if (g.length) uit.push(g); g = []; }
      else g.push(rij);
    }
    if (g.length) uit.push(g);
    return uit;
  },

  pas() {
    for (const tbody of document.querySelectorAll('table.table-group-assignments-overview > tbody')) {
      [...tbody.rows].forEach((rij, i) => { if (!rij.hasAttribute('data-ext-plek')) rij.setAttribute('data-ext-plek', String(i)); });
      for (const g of this.groepen(tbody)) {
        const goed = [...g].sort((a, b) => (this.tijd(a) - this.tijd(b)) || (+a.dataset.extPlek - +b.dataset.extPlek));
        if (goed.every((r, i) => r === g[i])) continue;
        const na = g[g.length - 1].nextSibling;
        for (const r of goed) tbody.insertBefore(r, na);
      }
    }
  },

  destroy() {
    this.aan = false;
    this._stop?.();
    for (const tbody of document.querySelectorAll('table.table-group-assignments-overview > tbody')) {
      const rijen = [...tbody.rows];
      if (!rijen.some((r) => r.hasAttribute('data-ext-plek'))) continue;
      rijen.sort((a, b) => (+(a.dataset.extPlek ?? 1e9)) - (+(b.dataset.extPlek ?? 1e9))).forEach((r) => tbody.append(r));
      rijen.forEach((r) => r.removeAttribute('data-ext-plek'));
    }
  },
});
