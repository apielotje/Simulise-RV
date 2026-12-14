/* Klassen op de startpagina: een balk met knoppen naar de opdrachten van je klassen (RV1A, RV1B, ...), plus een
 * tandwiel om te kiezen welke klassen erin staan (chrome.storage.sync klassenKeuze, namen van groepen).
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
    .balk { position: relative; display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 12px 16px; border-radius: 10px;
      background: var(--sim-surface, #fff); border: 1px solid var(--sim-border, #e3e6ea); font: 14px system-ui, sans-serif; }
    .kop { font-weight: 600; color: var(--sim-text, #1e2328); margin-right: 6px; }
    .klassen { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
    a, span.klas { display: inline-block; padding: 6px 14px; border-radius: 999px; font-weight: 600; text-decoration: none; }
    a { background: #0e8a74; color: #fff; }
    a:hover { background: #0b6f5e; }
    a:focus-visible { outline: 2px solid #0e8a74; outline-offset: 2px; }
    span.klas { background: #eef1f4; color: #8a93a0; cursor: help; }
    .melding { color: #8a93a0; }
    .instel { margin-left: auto; display: inline-flex; align-items: center; justify-content: center; width: 30px; height: 30px; padding: 0;
      border: 1px solid transparent; border-radius: 6px; background: transparent; color: #8a93a0; cursor: pointer; }
    .instel:hover { color: #0e8a74; background: #eef7f5; border-color: #cbe6df; }
    .instel:focus-visible { outline: 2px solid #0e8a74; outline-offset: 2px; }
    .kies { position: absolute; right: 8px; top: calc(100% + 6px); z-index: 10; width: 260px; max-width: calc(100vw - 32px); padding: 10px;
      border: 1px solid #dfe3ea; border-radius: 8px; background: #fff; color: #1e2328; box-shadow: 0 8px 24px rgba(0, 0, 0, .16);
      font: 13px/1.35 system-ui, sans-serif; }
    .kies .titel { font-weight: 600; margin-bottom: 6px; }
    .kies .lijst { max-height: 260px; overflow: auto; display: flex; flex-direction: column; gap: 4px; margin: 4px 0 10px; }
    .kies label { display: flex; align-items: center; gap: 7px; padding: 4px 2px; cursor: pointer; border-radius: 4px; }
    .kies label:hover { background: #f4f7f9; }
    .kies input { width: 15px; height: 15px; accent-color: #0e8a74; }
    .kies .knoppen { display: flex; gap: 8px; justify-content: flex-end; }
    .kies button { font: inherit; padding: 5px 10px; border-radius: 6px; cursor: pointer; border: 1px solid #cfd6de; background: #fff; color: #1e2328; }
    .kies button.opslaan { background: #0e8a74; border-color: #0e8a74; color: #fff; }
    .kies button:hover { filter: brightness(.97); }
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
    balk.innerHTML = '<span class="kop">Klassen</span><span class="klassen"></span><span class="melding">laden…</span>'
      + '<button type="button" class="instel" title="Klassen kiezen" aria-label="Klassen kiezen"></button>';
    const instel = balk.querySelector('.instel');
    instel.innerHTML = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
      + '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.6 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.6a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>';
    instel.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); this.kies(balk); });
    shadow.append(balk);
    this.vul(balk);
  },

  update() {
    const host = document.getElementById('ext-klassen');
    const balk = host?.shadowRoot?.querySelector('.balk');
    if (balk) this.vul(balk);
  },

  async vul(balk) {
    const nr = this._vulNr = (this._vulNr || 0) + 1;
    let klassen;
    try { klassen = await ExtKlassen.lijst(this.Ext); }
    catch (e) {
      if (nr !== this._vulNr || !balk.isConnected) return;
      const m = balk.querySelector('.melding');
      if (m) m.textContent = `Klassen niet geladen: ${e.message}`;
      return;
    }
    if (nr !== this._vulNr || !balk.isConnected) return;
    const vak = balk.querySelector('.klassen');
    vak.textContent = '';
    balk.querySelector('.melding')?.remove();
    for (const k of klassen) {
      if (k.id) {
        const a = document.createElement('a');
        a.href = ExtKlassen.adres(k.id);
        a.textContent = k.code;
        a.title = `Opdrachten van ${k.naam}`;
        vak.append(a);
      } else {
        const s = document.createElement('span');
        s.className = 'klas';
        s.textContent = k.code;
        s.title = `${k.code} staat niet tussen je groepen in Simulise (of is gearchiveerd)`;
        vak.append(s);
      }
    }
    if (!klassen.length) {
      const m = document.createElement('span');
      m.className = 'melding';
      m.textContent = 'Geen klassen gekozen';
      balk.insertBefore(m, balk.querySelector('.instel'));
    }
  },

  async kies(balk) {
    const shadow = balk.getRootNode();
    const oud = shadow.querySelector('.kies');
    if (oud) { oud.remove(); return; }
    const kies = document.createElement('div');
    kies.className = 'kies';
    kies.setAttribute('role', 'dialog');
    kies.setAttribute('aria-label', 'Klassen kiezen');
    kies.innerHTML = '<div class="titel">Klassen op Start</div><div class="lijst"><span class="melding">laden…</span></div>'
      + '<div class="knoppen"><button type="button" class="annuleer">Annuleren</button><button type="button" class="opslaan">Opslaan</button></div>';
    balk.append(kies);
    const buiten = (e) => {
      if (!kies.isConnected) { shadow.removeEventListener('mousedown', buiten, true); return; }
      if (!kies.contains(e.target) && !e.target.closest?.('.instel')) { kies.remove(); shadow.removeEventListener('mousedown', buiten, true); }
    };
    shadow.addEventListener('mousedown', buiten, true);
    kies.querySelector('.annuleer').addEventListener('click', () => { kies.remove(); shadow.removeEventListener('mousedown', buiten, true); });
    const lijst = kies.querySelector('.lijst');
    let groepen, keuze;
    try { groepen = await ExtKlassen.groepen(this.Ext); keuze = await ExtKlassen.keuze(); }
    catch (e) {
      if (kies.isConnected) lijst.innerHTML = '';
      if (kies.isConnected) { const m = document.createElement('span'); m.className = 'melding'; m.textContent = `Klassen niet geladen: ${e.message}`; lijst.append(m); }
      return;
    }
    if (!kies.isConnected) return;
    const huidig = new Set(keuze || ExtKlassen.KLASSEN.map((code) => ExtKlassen.zoek(groepen, code)).filter(Boolean).map((g) => g.naam));
    const uniek = [...new Map(groepen.map((g) => [g.id, g])).values()]
      .sort((a, b) => a.naam.localeCompare(b.naam, 'nl', { numeric: true }));
    lijst.textContent = '';
    if (!uniek.length) {
      const m = document.createElement('span'); m.className = 'melding'; m.textContent = 'Geen groepen gevonden.'; lijst.append(m);
    }
    for (const g of uniek) {
      const label = document.createElement('label');
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.value = g.naam;
      cb.checked = huidig.has(g.naam);
      const tekst = document.createElement('span');
      tekst.textContent = ExtKlassen.kort(g.naam);
      if (tekst.textContent !== g.naam) tekst.title = g.naam;
      label.append(cb, tekst);
      lijst.append(label);
    }
    kies.querySelector('.opslaan').addEventListener('click', async () => {
      const namen = [...kies.querySelectorAll('input:checked')].map((x) => x.value);
      await chrome.storage.sync.set({ [ExtKlassen.SLEUTEL]: namen });
      kies.remove();
      shadow.removeEventListener('mousedown', buiten, true);
      this.vul(balk);
    });
  },

  destroy() {
    this.aan = false;
    this._stop?.();
    this._vulNr = (this._vulNr || 0) + 1;
    document.getElementById('ext-klassen')?.remove();
  },
});
