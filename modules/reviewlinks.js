/* Links in de opdrachtenpagina van een groep naar het beoordeelscherm in plaats van het bekijkscherm.
 *
 * Gemeten op de echte pagina (RV1A): cellen met data-status FINISHED linken allemaal naar /@student/assignment/<id>/view,
 * HANDED_IN meestal naar /review en soms naar /view. Op /view zet Simulise geen blok "Beoordelen" (geen leerlijnenweb);
 * op /review van een afgeronde opdracht wel (alleen-lezen, zonder statusbalk onderin, dus teruggeven.js doet daar niets).
 * Wissel je daarna in de studentenlijst van student, dan linkt die lijst wel naar /review: daardoor leek het web soms
 * weg te zijn (wens gebruiker: altijd het web).
 *
 * Alleen afgerond en ingeleverd; niet gestart en deadline verlopen blijven /view. De oude link staat in
 * data-ext-view; uit = terugzetten. De pagina is HTML van de server, dus href aanpassen mag.
 */
Ext.register({
  id: 'reviewlinks',

  init(Ext) {
    this.aan = true;
    Ext.klaar(() => {
      if (!this.aan) return;
      this.pas();
      this._stop = Ext.volg(() => this.pas(), 500);
    });
  },

  pas() {
    for (const a of document.querySelectorAll('table.table-group-assignments-overview td[data-status=FINISHED] a[href*="/assignment/"], table.table-group-assignments-overview td[data-status=HANDED_IN] a[href*="/assignment/"]')) {
      const h = a.getAttribute('href');
      const n = h.replace(/(\/@[^/?#]+\/assignment\/[^/?#]+)\/view(?=$|[?#])/, '$1/review');
      if (n === h) continue;
      a.setAttribute('data-ext-view', h);
      a.setAttribute('href', n);
    }
  },

  destroy() {
    this.aan = false;
    this._stop?.();
    for (const a of document.querySelectorAll('a[data-ext-view]')) {
      a.setAttribute('href', a.getAttribute('data-ext-view'));
      a.removeAttribute('data-ext-view');
    }
  },
});
