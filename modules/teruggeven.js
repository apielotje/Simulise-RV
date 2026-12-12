/* "Portfolio opdracht teruggeven" automatisch aanvinken op het beoordeelscherm (/@gebruiker/assignment/<id>/review),
 * op verzoek van de gebruiker.
 *
 * Gemeten op de echte pagina: in de balk onderin (.assignment-status-bar) staat een keuzevak van Vue
 * (.group-list-items > div.cursor-pointer, tekst in .meta) met modelvalue="-1" (uit) of "1" (aan). Een klik zet het aan,
 * daarna is Afronden actief. In de code van Simulise (assignments.js) is dat optie 1: bij een meetmoment stuurt Afronden
 * dan "dooverWithFeedback" (de student krijgt de opdracht terug om opnieuw in te leveren). Dat is wat de gebruiker wil.
 *
 * Eén keer per student/opdracht (adres van de pagina): zet de docent het vinkje daarna zelf uit, dan blijft het uit.
 * Alleen een klik op het vak van Simulise zelf; er wordt niets verstuurd. Afronden blijft altijd aan de docent.
 */
Ext.register({
  id: 'teruggeven',

  init(Ext) {
    this.aan = true;
    this.gedaan = new Set();
    Ext.klaar(() => {
      if (!this.aan) return;
      this.pas();
      this._stop = Ext.volg(() => this.pas(), 300);
    });
  },

  pas() {
    if (!this.aan) return;
    const id = location.pathname.match(/^\/@[^/]+\/assignment\/([^/]+)\/review(?:$|\/)/) ? location.pathname : null;
    if (!id || this.gedaan.has(id)) return;
    const vak = [...document.querySelectorAll('.assignment-status-bar .group-list-items > .cursor-pointer')]
      .find((d) => d.querySelector('.meta')?.textContent.trim() === 'Portfolio opdracht teruggeven');
    if (!vak) return;
    this.gedaan.add(id);
    if (vak.getAttribute('modelvalue') !== '1') vak.click();
  },

  destroy() {
    this.aan = false;
    this._stop?.();
  },
});
