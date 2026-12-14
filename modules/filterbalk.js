/* Eigen filterbalk op de opdrachtenpagina van een groep (/groups/school/<id>/assignments), in plaats van die van
 * Simulise (die verbergt stijl.css onder html[data-ext-filterbalk]).
 * - Klassen: knoppen naar de opdrachten van je klassen, dezelfde als op de startpagina (klassenlijst.js). De klas
 *   waar je nu bent is gemarkeerd.
 * - Modules: een knop per module (M01, M02, ...) van de RV-meetmomenten op het scherm: de pitstop- en finishweken,
 *   titels als "RV26-M01-You Connect-Finishweek" of "RV24 M08 finishweek". Meetmomenten en opdrachten van de vakken
 *   ("Meetmoment RV burgerschap M1 (Cohort 2026)", "Module 1 Nederlands: ...", "RV25 M5 BUR ...", "RV2-M7 ...") tellen
 *   niet mee: aan de RV-meetmomenten hangt in Simulise geen leerlijn, dus de titel is het enige kenmerk.
 *   Meerdere tegelijk aan kan; niets aan = alles zichtbaar. Al het andere valt weg zodra je filtert, net als een
 *   sectie waar dan niets meer in staat.
 *   Onthouden in chrome.storage.local mFilter = ["M01", ...], dus ook als je van klas wisselt of herlaadt. Een
 *   onthouden module die deze klas niet heeft, telt hier niet (dan zie je alles) maar blijft bewaard voor een klas die
 *   hem wel heeft. Alle zet het filter helemaal uit.
 * De rijen blijven van Vue: we zetten alleen data-ext-gefilterd (stijl.css verbergt die rijen). */
Ext.register({
  id: 'filterbalk',
  CSS: `
    :host { all: initial; display: block; margin: 0 0 12px; }
    .balk { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 14px; padding: 8px 12px; border-radius: 8px;
      background: var(--sim-surface, #fff); border: 1px solid var(--sim-border, #e3e6ea); font: 13px system-ui, sans-serif;
      color: #1e2328; }
    .groep { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
    .kop { font-weight: 600; margin-right: 2px; }
    .scheiding { width: 1px; align-self: stretch; background: #e3e6ea; }
    a, button, span.klas { display: inline-block; padding: 3px 11px; border-radius: 999px; font: 600 12px system-ui, sans-serif;
      text-decoration: none; border: 1px solid #0e8a74; background: #fff; color: #0e8a74; cursor: pointer; }
    a:hover, button:hover { background: #e6f4f1; }
    a.nu, button[aria-pressed="true"] { background: #0e8a74; color: #fff; }
    a:focus-visible, button:focus-visible { outline: 2px solid #0e8a74; outline-offset: 2px; }
    span.klas { border-color: #e3e6ea; color: #8a93a0; cursor: help; }
    .melding, .telling { color: #8a93a0; font-weight: 400; }
    .telling { margin-left: auto; }
  `,

  init(Ext) {
    this.aan = true;
    this.Ext = Ext;
    this.kies = new Set();                      // alle gekozen modules, ook die deze klas niet heeft
    Ext.root.setAttribute('data-ext-filterbalk', '');
    chrome.storage.local.get('mFilter').then(({ mFilter }) => {
      if (!this.aan) return;
      if (Array.isArray(mFilter)) this.kies = new Set(mFilter.filter((c) => /^M\d{2}$/.test(c)));
      Ext.klaar(() => {
        if (!this.aan) return;
        this._stop = Ext.volg(() => this.pas(), 300);
        try { this.pas(); } catch (e) { console.warn('[Simulise RV] filterbalk', e); }
      });
    });
  },

  tabel() {
    if (!/^\/groups\/school\/[^/]+\/assignments/.test(location.pathname)) return null;
    return document.querySelector('table.table-group-assignments-overview');
  },

  groepId() { return decodeURIComponent(location.pathname.split('/')[3] || ''); },

  /* Module van een RV-meetmoment: "RV26-M01-You Connect-Pitstopweek" of "RV24 M08 finishweek" -> "M01" / "M08".
   * Begint met RV + cohort (2 cijfers), dan M + nummer, en het is een pitstop- of finishweek. Anders null. */
  code(titel) {
    const m = String(titel).trim().match(/^RV\d{2}[-\s]+M0*(\d{1,2})(?![0-9])(.*)$/i);
    return m && /pitstop|finish/i.test(m[2]) ? `M${m[1].padStart(2, '0')}` : null;
  },

  pas() {
    let host = document.getElementById('ext-filterbalk');
    const tabel = this.tabel();
    if (!tabel) { host?.remove(); this._groep = null; return; }
    const groep = this.groepId();
    if (groep !== this._groep) { this._groep = groep; host?.remove(); host = null; }   // andere klas: balk opnieuw (klassenknoppen)

    // Plek: waar de filterbalk van Simulise stond, anders direct boven het blok met de tabel.
    const simulise = document.querySelector('.selectize-eloGroupAssignments')?.closest('.row');
    const anker = simulise || tabel.closest('.row') || tabel;
    if (!host) host = this.maak();
    if (host.nextElementSibling !== anker) anker.before(host);

    this.filter(tabel);
  },

  maak() {
    const { host, shadow } = this.Ext.eigenVak('ext-filterbalk', this.CSS);
    const balk = document.createElement('div');
    balk.className = 'balk';
    balk.setAttribute('role', 'toolbar');
    balk.setAttribute('aria-label', 'Filters');
    balk.innerHTML = '<div class="groep klassen"><span class="kop">Klassen</span><span class="melding">laden…</span></div>'
      + '<span class="scheiding"></span><div class="groep modules"><span class="kop">Modules</span></div><span class="telling"></span>';
    shadow.append(balk);
    this.balk = balk;
    this.codes = '';
    balk.querySelector('.modules').addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.code) { if (this.kies.has(b.dataset.code)) this.kies.delete(b.dataset.code); else this.kies.add(b.dataset.code); }
      else this.kies.clear();
      chrome.storage.local.set({ mFilter: [...this.kies].sort() });
      const t = this.tabel();
      if (t) this.filter(t);
    });
    this.vulKlassen(balk.querySelector('.klassen'));
    return host;
  },

  async vulKlassen(vak) {
    let klassen;
    for (let poging = 0; ; poging++) {
      try { klassen = await ExtKlassen.lijst(this.Ext); break; }
      catch (e) {
        if (!this.aan || !vak.isConnected) return;
        const melding = vak.querySelector('.melding');
        if (melding) melding.textContent = poging < 2 ? `laden… (${e.message})` : `niet geladen: ${e.message}`;
        if (poging >= 2) return;
        await new Promise((r) => setTimeout(r, 2000 * (poging + 1)));
        if (!this.aan || !vak.isConnected) return;
      }
    }
    vak.querySelector('.melding')?.remove();
    for (const k of klassen) {
      if (k.id) {
        const a = document.createElement('a');
        a.href = ExtKlassen.adres(k.id);
        a.textContent = k.code;
        a.title = `Opdrachten van ${k.naam}`;
        if (k.id === this.groepId()) { a.className = 'nu'; a.setAttribute('aria-current', 'page'); }
        vak.append(a);
      } else {
        const s = document.createElement('span');
        s.className = 'klas';
        s.textContent = k.code;
        s.title = `${k.code} staat niet tussen je groepen in Simulise (of is gearchiveerd)`;
        vak.append(s);
      }
    }
  },

  /* Rijen verbergen die niet bij de gekozen M-codes horen, en de knoppen bijwerken. Verandert alleen wat afwijkt. */
  filter(tabel) {
    const zet = (rij, weg) => { if (weg !== rij.hasAttribute('data-ext-gefilterd')) rij.toggleAttribute('data-ext-gefilterd', weg); };
    const secties = [];
    let sectie = null;
    for (const tbody of tabel.tBodies) for (const rij of tbody.rows) {
      if (rij.querySelector(':scope > td.divider-title')) { sectie = { kop: rij, rijen: [], tussen: [] }; secties.push(sectie); continue; }
      if (rij.cells.length === 1) { (sectie ? sectie.tussen : []).push(rij); continue; }
      if (!sectie) { sectie = { kop: null, rijen: [], tussen: [] }; secties.push(sectie); }
      sectie.rijen.push({ rij, code: this.code(rij.querySelector('a.divider-plan')?.textContent || '') });
    }

    const alle = [...new Set(secties.flatMap((s) => s.rijen.map((r) => r.code)).filter(Boolean))].sort();
    const actief = new Set(alle.filter((c) => this.kies.has(c)));   // wat in deze klas telt
    this.knoppen(alle, actief);

    let zichtbaar = 0, totaal = 0;
    for (const s of secties) {
      let hier = 0;
      for (const { rij, code } of s.rijen) {
        const ok = !actief.size || actief.has(code);
        zet(rij, !ok);
        if (ok) hier++;
      }
      totaal += s.rijen.length;
      zichtbaar += hier;
      const leeg = actief.size > 0 && hier === 0;
      if (s.kop) zet(s.kop, leeg);
      for (const t of s.tussen) zet(t, leeg);
    }
    const telling = this.balk?.querySelector('.telling');
    const tekst = actief.size ? `${zichtbaar} van ${totaal} opdrachten` : '';
    if (telling && telling.textContent !== tekst) telling.textContent = tekst;
  },

  knoppen(alle, actief) {
    const vak = this.balk?.querySelector('.modules');
    if (!vak) return;
    const sleutel = alle.join(',');
    if (sleutel !== this.codes) {
      this.codes = sleutel;
      vak.querySelectorAll('button, .melding').forEach((b) => b.remove());
      if (!alle.length) {
        vak.insertAdjacentHTML('beforeend', '<span class="melding">geen M-codes in de titels</span>');
      } else {
        const knop = (tekst, code) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.textContent = tekst;
          if (code) b.dataset.code = code;
          vak.append(b);
        };
        knop('Alle');
        for (const c of alle) knop(c, c);
      }
    }
    for (const b of vak.querySelectorAll('button')) {
      const aan = b.dataset.code ? actief.has(b.dataset.code) : !actief.size;
      if (b.getAttribute('aria-pressed') !== String(aan)) b.setAttribute('aria-pressed', String(aan));
    }
  },

  destroy(Ext) {
    this.aan = false;
    this._stop?.();
    Ext.root.removeAttribute('data-ext-filterbalk');
    document.getElementById('ext-filterbalk')?.remove();
    document.querySelectorAll('[data-ext-gefilterd]').forEach((r) => r.removeAttribute('data-ext-gefilterd'));
    this.kies.clear();
    this._groep = null;
  },
});
