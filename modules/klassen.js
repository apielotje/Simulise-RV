/* Klassen op de startpagina: een balk met knoppen naar de opdrachten van je klassen (RV1A, RV1B, ...).
 * Elke knop gaat naar /groups/school/<id>/assignments?filters= van die klas. Welke klassen en hun id's: klassenlijst.js.
 *
 * De startpagina herkennen: Simulise heeft er geen eigen adres voor (een profiel van een student staat ook onder
 * /@naam). Daarom: de tegels (.s-card) staan in beeld, en het menu-item Start (li[data-page="dashboard"]) is actief,
 * of het adres is "/", of er staat een tegel met een link naar Beoordelen (/assignments/assigned; alleen op de
 * startpagina van een docent, niet op het profiel van een student). De balk komt boven het blok met tegels; de tegels zelf staan absoluut (Masonry), daar
 * komt niets tussen.
 */
Ext.register({
  id: 'klassen',
  CSS: `
    :host { all: initial; display: block; margin: 0 0 16px; }
    .balk { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 12px 16px; border-radius: 10px;
      background: var(--sim-surface, #fff); border: 1px solid var(--sim-border, #e3e6ea); font: 14px system-ui, sans-serif; }
    .kop { font-weight: 600; color: var(--sim-text, #1e2328); margin-right: 6px; }
    a, span.klas { display: inline-block; padding: 6px 14px; border-radius: 999px; font-weight: 600; text-decoration: none; }
    a { background: #0e8a74; color: #fff; }
    a:hover { background: #0b6f5e; }
    a:focus-visible { outline: 2px solid #0e8a74; outline-offset: 2px; }
    span.klas { background: #eef1f4; color: #8a93a0; cursor: help; }
    .melding { color: #8a93a0; }
  `,

  init(Ext) {
    this.aan = true;
    this.Ext = Ext;
    Ext.klaar(() => {
      if (!this.aan) return;
      this.plaats();
      this._stop = Ext.volg(() => this.plaats(), 700);
    });
  },

  isStartpagina() {
    if (!document.querySelector('#content .s-card')) return false;
    return !!(document.querySelector('aside#nav li[data-page="dashboard"].active') || location.pathname === '/'
      || document.querySelector('#content .s-card a[href*="/assignments/assigned"]'));
  },

  plaats() {
    const host = document.getElementById('ext-klassen');
    if (!this.isStartpagina()) { host?.remove(); return; }
    const grid = document.querySelector('#content .s-card').parentElement;   // het blok met tegels
    if (host && host.nextElementSibling === grid) return;                    // staat al goed
    if (host) { grid.before(host); return; }
    const { host: nieuw, shadow } = this.Ext.eigenVak('ext-klassen', this.CSS);
    grid.before(nieuw);
    const balk = document.createElement('div');
    balk.className = 'balk';
    balk.setAttribute('role', 'navigation');
    balk.setAttribute('aria-label', 'Klassen');
    balk.innerHTML = '<span class="kop">Klassen</span><span class="melding">laden…</span>';
    shadow.append(balk);
    this.vul(balk);
  },

  async vul(balk) {
    let klassen;
    try { klassen = await ExtKlassen.lijst(this.Ext); }
    catch (e) { balk.querySelector('.melding').textContent = `Klassen niet geladen: ${e.message}`; return; }
    balk.querySelector('.melding').remove();
    for (const k of klassen) {
      if (k.id) {
        const a = document.createElement('a');
        a.href = ExtKlassen.adres(k.id);
        a.textContent = k.code;
        a.title = `Opdrachten van ${k.naam}`;
        balk.append(a);
      } else {
        const s = document.createElement('span');
        s.className = 'klas';
        s.textContent = k.code;
        s.title = `${k.code} staat niet tussen je groepen in Simulise (of is gearchiveerd)`;
        balk.append(s);
      }
    }
  },

  destroy() {
    this.aan = false;
    this._stop?.();
    document.getElementById('ext-klassen')?.remove();
  },
});
