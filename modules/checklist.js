/* Venstertje rechtsboven op het beoordeelscherm (/@gebruiker/assignment/<id>/review, niet op /view: wens gebruiker), eigen shadow root,
 * meescrollend (fixed). Twee tabbladen:
 *  - Checklist: de eerste genummerde lijst uit de omschrijving (<ol>, of regels "1. ", "1) ", "01 " vanaf 1 oplopend,
 *    minstens 2) om af te vinken. De omschrijving staat in .spacing-bottom-30 met kop "Omschrijving" >
 *    .renderable-html-content (gemeten; op het beoordeelscherm ingeklapt maar in de DOM, dus tekst uit de HTML).
 *  - Feedback: Afwerking, Idee en Compleetheid elk in 3 niveaus aanklikken; Klaar zet de zinnen in het feedbackveld
 *    (gemeten: .spacing-bottom-30 met kop "Feedback" > .new-chat-item textarea, versturen doet de docent zelf).
 * Checklist alleen als er een lijst is; Feedback altijd (wens gebruiker), ook als het feedbackveld er niet (meer) is: dan
 * zet Kopiëren de zinnen op het klembord. Inklappen met het pijltje (checklistDicht). Ingeklapt staan de tabbladen
 * en het pijltje als pillen rechts op de paginakop met de naam van de student (header.header-md); de container zelf
 * is transparant, zodat het op de balk lijkt en niet op een eigen blok.
 * Onthouden in chrome.storage.local checklist = { <id van de beoordeling>: { t, s, v: [nummers], f: { criterium: 1-3 } } }:
 * s = vingerafdruk van de lijst (verandert de lijst, dan begint het afvinken opnieuw), na 60 dagen weg. Geen namen.
 */
const EXT_CRITERIA = [
  { id: 'afwerking', naam: 'Afwerking', icoon: '<path d="M4 20l7-7M14 4l1.5 3.5L19 9l-3.5 1.5L14 14l-1.5-3.5L9 9l3.5-1.5z"/>', zin: [
    'Afwerking: werk je stukken netter af. Let op de details.',
    'Afwerking: je werk ziet er netjes uit.',
    'Afwerking: heel netjes, ook de details kloppen.'] },
  { id: 'idee', naam: 'Idee', icoon: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>', zin: [
    'Idee: je concept is nog niet sterk. Bedenk meer ideeën en kies er één duidelijk uit.',
    'Idee: goed concept, het past bij de opdracht.',
    'Idee: sterk en origineel concept, dat valt op.'] },
  { id: 'compleet', naam: 'Compleetheid', icoon: '<path d="M4 6h10M4 12h10M4 18h6M15 17l2.5 2.5L22 15"/>', zin: [
    'Compleetheid: er mist nog iets. Lees de opdracht nog een keer en maak het af.',
    'Compleetheid: je hebt alles ingeleverd.',
    'Compleetheid: alles is er en je hebt zelfs meer gedaan.'] },
];
const EXT_NIVEAUS = [{ naam: 'Kan beter', kleur: '#d0463b' }, { naam: 'Goed', kleur: '#e8891c' }, { naam: 'Sterk', kleur: '#3c9a5f' }];

Ext.register({
  id: 'checklist',

  init(Ext) {
    this.aan = true;
    this.laden = chrome.storage.local.get(['checklist', 'checklistDicht', 'checklistTab']).then((o) => {
      const nu = Date.now(), c = o.checklist || {};
      for (const k of Object.keys(c)) if (!(nu - c[k].t < 60 * 864e5)) delete c[k];
      this.opslag = c;
      this.dicht = !!o.checklistDicht;
      this.tab = o.checklistTab || 'lijst';
    }).catch(() => { this.opslag = {}; });
    Ext.klaar(() => {
      if (!this.aan) return;
      this.laden.then(() => this.pas());
      this._stop = Ext.volg(() => this.pas(), 300);
    });
  },

  sleutel() {
    return location.pathname.match(/\/assignment\/([^/]+)\/review(?:$|[/?#])/)?.[1] || null;   // alleen het beoordeelscherm (wens gebruiker)
  },

  blok(kop) {
    for (const b of document.querySelectorAll('.spacing-bottom-30')) {
      const h = b.querySelector(':scope > h2');
      if (h && h.textContent.trim() === kop) return b;
    }
    return null;
  },

  feedbackveld() {
    return this.blok('Feedback')?.querySelector('.new-chat-item textarea') || null;
  },

  /* De paginakop met de naam van de student (navbar van Simulise). */
  kopbalk() {
    return document.querySelector('#content header.header-md') || document.querySelector('header.header-md');
  },

  /* Ingeklapt: hang het venstertje rechts in de paginakop, als een stukje van die balk. Uitgeklapt (of geen kop):
   * terug naar de eigen plek rechtsboven. De 300 ms-lus van pas() houdt dit bij na in- of uitklappen van de zijbalk. */
  plaats() {
    if (!this.host?.isConnected) return;
    const h = this.dicht ? this.kopbalk() : null;
    if (!h) {
      this.host.removeAttribute('data-ext-in-balk');
      for (const p of ['top', 'right', '--ext-kop-h']) this.host.style.removeProperty(p);
      return;
    }
    const r = h.getBoundingClientRect();
    this.host.style.top = `${r.top}px`;
    this.host.style.right = `${Math.max(0, innerWidth - r.right)}px`;
    this.host.style.setProperty('--ext-kop-h', `${r.height}px`);
    this.host.setAttribute('data-ext-in-balk', '');
  },

  /* Punten van de eerste genummerde lijst, of null. */
  punten(el) {
    const schoon = (s) => s.replace(/\s+/g, ' ').trim();
    for (const ol of el.querySelectorAll('ol')) {
      const li = [...ol.children].filter((x) => x.tagName === 'LI').map((x) => schoon(x.textContent)).filter(Boolean);
      if (li.length >= 2) return li;
    }
    const html = el.innerHTML.replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|li|h\d|tr|blockquote)>/gi, '\n');
    const regels = new DOMParser().parseFromString(html, 'text/html').body.textContent.split('\n');
    let lijst = [];
    for (const r of regels) {
      const m = r.match(/^\s*(\d{1,2})(?:\s*[.):\-–]\s*|\s+)(\S.*)$/);
      if (m && +m[1] === lijst.length + 1) lijst.push(schoon(m[2]));
      else if (m && +m[1] === 1) { if (lijst.length >= 2) return lijst; lijst = [schoon(m[2])]; }
      else if (schoon(r) && lijst.length) { if (lijst.length >= 2) return lijst; lijst = []; }
    }
    return lijst.length >= 2 ? lijst : null;
  },

  vingerafdruk(p) {
    let h = 0;
    for (const c of p.join('\n')) h = (h * 31 + c.codePointAt(0)) | 0;
    return (h >>> 0).toString(36);
  },

  pas() {
    if (!this.aan || !this.opslag) return;
    const k = this.sleutel();
    const el = k && this.blok('Omschrijving')?.querySelector('.renderable-html-content');
    const p = (el && this.punten(el)) || null, ta = k ? this.feedbackveld() : null;
    if (!k) { this.weg(); return; }
    const s = p ? this.vingerafdruk(p) : null;
    if (this.host?.isConnected && this.k === k && this.s === s && this.ta === ta) { this.plaats(); return; }
    if (this.ta !== ta || this.k !== k) this.geplakt = false;   // "Geplakt" hoort bij het oude veld
    this.k = k; this.s = s; this.p = p; this.ta = ta;
    this.teken();
  },

  record() {
    return this.opslag[this.k] || {};
  },

  gekozen() {
    const r = this.record();
    return new Set(this.p && r.s === this.s ? r.v || [] : []);
  },

  /* Wijzigt het record van deze beoordeling en bewaart het; eerst vers lezen, want in een ander tabblad kan intussen
   * een andere beoordeling zijn bijgewerkt. */
  wijzig(fn) {
    const k = this.k, oud = this.record();
    const r = { t: Date.now(), s: this.s, v: oud.s === this.s ? [...(oud.v || [])] : [], f: { ...(oud.f || {}) } };
    fn(r);
    const leeg = !r.v.length && !Object.keys(r.f).length;
    if (leeg) delete this.opslag[k]; else this.opslag[k] = r;
    this.teken();
    chrome.storage.local.get('checklist').then(({ checklist: c = {} }) => {
      if (leeg) delete c[k]; else c[k] = r;
      for (const x of Object.keys(c)) if (!(Date.now() - c[x].t < 60 * 864e5)) delete c[x];
      Object.assign(this.opslag, c);
      return chrome.storage.local.set({ checklist: c });
    }).catch(() => {});
  },

  /* Maakt het feedbackveld leeg en zet er de zinnen van de gekozen niveaus in (wens gebruiker). */
  plak() {
    const f = this.record().f || {}, ta = this.ta?.isConnected ? this.ta : null;
    const zinnen = EXT_CRITERIA.filter((c) => f[c.id]).map((c) => {
      let z = c.zin[f[c.id] - 1];
      if (c.id === 'compleet' && f[c.id] === 1 && this.p) {
        const g = this.gekozen(), mist = this.p.filter((_, i) => !g.has(i + 1));
        if (mist.length && mist.length < this.p.length) z += ` Dit mis ik nog: ${mist.join('; ')}.`;
      }
      return z;
    });
    if (!zinnen.length) return;
    if (ta) {
      ta.value = zinnen.join('\n');
      ta.dispatchEvent(new Event('input', { bubbles: true }));
      ta.scrollIntoView({ block: 'center', behavior: 'smooth' });
      ta.focus({ preventScroll: true });
    } else {
      // Geen feedbackveld (bijv. afgerond): de zinnen op het klembord, om zelf ergens te plakken.
      navigator.clipboard?.writeText(zinnen.join('\n')).catch(() => {});
    }
    this.geplakt = true;
    this.teken();
    clearTimeout(this._plakT);
    this._plakT = setTimeout(() => { this.geplakt = false; if (this.host?.isConnected) this.teken(); }, 2500);
  },

  css: `
    :host { all: initial; position: fixed; top: 52px; right: 16px; z-index: 1000; }
    .kaart { font: 12px/1.4 -apple-system, "Segoe UI", Roboto, sans-serif; color: #2e3341; background: #fff;
      border: 1px solid #dfe3ea; border-radius: 8px; box-shadow: 0 4px 16px rgba(0,0,0,.14);
      width: 280px; max-height: calc(100vh - 80px); display: flex; flex-direction: column; box-sizing: border-box; overflow: hidden; }
    .dicht { width: auto; }
    /* Ingeklapt rechts in de paginakop: geen eigen blok, alleen pillen op de balk. */
    :host([data-ext-in-balk]) .kaart { width: auto; height: var(--ext-kop-h); max-height: none; border: 0;
      border-radius: 0; box-shadow: none; background: transparent; }
    :host([data-ext-in-balk]) .kop { height: 100%; padding: 0 8px; border-bottom: 0; align-items: center; gap: 6px; }
    :host([data-ext-in-balk]) .tabs { gap: 6px; }
    :host([data-ext-in-balk]) .tab { padding: 3px 9px; border-radius: 999px; background: #f2f4f8; color: #4b5563;
      border: 1px solid #e3e6ea; box-sizing: border-box; }
    :host([data-ext-in-balk]) .tab.aan { background: #e7ebf0; color: #2e3341; }
    :host([data-ext-in-balk]) .tab:hover { background: #e9edf2; }
    :host([data-ext-in-balk]) .klap { width: 24px; height: 24px; padding: 0; border-radius: 999px; background: #f2f4f8;
      border: 1px solid #e3e6ea; color: #6b7280; align-items: center; justify-content: center; box-sizing: border-box; }
    :host([data-ext-in-balk]) .klap:hover { background: #e9edf2; color: #2e3341; }
    button { font: inherit; color: inherit; background: none; border: 0; padding: 0; cursor: pointer; }
    svg { width: 15px; height: 15px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; flex: none; }
    .kop { display: flex; align-items: center; gap: 2px; padding: 4px; border-bottom: 1px solid #eef0f4; }
    .dicht .kop { border-bottom: 0; }
    .tabs { display: flex; gap: 2px; flex: 1; }
    .tab { display: flex; align-items: center; gap: 5px; padding: 4px 8px; border-radius: 5px; color: #6b7280; font-weight: 600; }
    .tab:hover { background: #f3f4f7; }
    .tab.aan { background: #eef0f4; color: #2e3341; }
    .dicht .tab.aan { background: none; color: #6b7280; }
    .tel { font-size: 11px; font-weight: 600; padding: 0 6px; border-radius: 9px; color: #fff; background: #c3c8d2; }
    .tel.deels { background: #e8891c; } .tel.vol { background: #3c9a5f; }
    .klap { padding: 4px 6px; border-radius: 5px; color: #9aa1ad; display: flex; }
    .klap:hover { background: #f3f4f7; color: #2e3341; }
    .klap svg { transition: transform .15s; }
    .dicht .klap svg { transform: rotate(180deg); }
    .inhoud { padding: 8px 10px; overflow: auto; }
    .dicht .inhoud { display: none; }
    .balk { height: 4px; border-radius: 2px; background: #eef0f4; margin: 2px 0 8px; overflow: hidden; }
    .balk i { display: block; height: 100%; background: #3c9a5f; border-radius: 2px; transition: width .2s; }
    label { display: grid; grid-template-columns: 14px 1fr; gap: 7px; align-items: start; padding: 2px 0; cursor: pointer; }
    input { margin: 2px 0 0; width: 13px; height: 13px; accent-color: #3c9a5f; cursor: pointer; }
    .af span { color: #9aa1ad; text-decoration: line-through; }
    .nr { color: #6b7280; }
    .voet { margin-top: 8px; display: flex; justify-content: flex-end; align-items: center; gap: 10px; }
    .wis { color: #9aa1ad; display: flex; padding: 4px; border-radius: 5px; }
    .wis:hover { color: #d0463b; background: #fbeceb; }
    .crit { display: flex; align-items: center; gap: 8px; padding: 5px 0; }
    .crit > svg { color: #6b7280; }
    .crit .naam { flex: 1; font-weight: 600; }
    .niv { display: flex; gap: 3px; }
    .niv button { width: 30px; height: 26px; border-radius: 6px; border: 1px solid #dfe3ea; display: flex; align-items: center; justify-content: center; }
    .niv button:hover { border-color: #b6bcc8; }
    .niv button.aan { border-color: var(--k); background: color-mix(in srgb, var(--k) 14%, #fff); }
    .staaf rect { fill: #dfe3ea; stroke: none; }
    .staaf rect.vol { fill: var(--k); opacity: .35; }
    .niv button:hover .staaf rect.vol, .niv button.aan .staaf rect.vol { opacity: 1; }
    .klaar { display: flex; align-items: center; gap: 6px; padding: 6px 14px; border-radius: 6px; background: #3c9a5f; color: #fff; font-weight: 600; }
    .klaar:hover { background: #33874f; }
    .klaar:disabled { background: #dfe3ea; color: #9aa1ad; cursor: default; }
    .klaar.gedaan { background: #2e3341; }`,

  teken() {
    if (!this.host?.isConnected) {
      const { host, shadow } = Ext.eigenVak('ext-checklist', this.css);
      this.host = host; this.shadow = shadow;
      shadow.addEventListener('click', (e) => {
        const t = e.target.closest('button');
        if (!t) return;
        if (t.classList.contains('klap')) this.zetDicht(!this.dicht);
        else if (t.dataset.tab) {
          this.tab = t.dataset.tab;
          chrome.storage.local.set({ checklistTab: this.tab }).catch(() => {});
          if (this.dicht) this.zetDicht(false); else this.teken();
        } else if (t.dataset.crit) {
          const c = t.dataset.crit, n = +t.dataset.n;
          this.wijzig((r) => { if (r.f[c] === n) delete r.f[c]; else r.f[c] = n; });
        } else if (t.dataset.wis === 'lijst') this.wijzig((r) => { r.v = []; });
        else if (t.dataset.wis === 'fb') this.wijzig((r) => { r.f = {}; });
        else if (t.classList.contains('klaar')) this.plak();
      });
      shadow.addEventListener('change', (e) => {
        const n = +e.target.dataset.n;
        this.wijzig((r) => { r.v = r.v.filter((x) => x !== n); if (e.target.checked) r.v.push(n); r.v.sort((a, b) => a - b); });
      });
    }
    const tab = !this.p ? 'fb' : this.tab === 'fb' ? 'fb' : 'lijst';
    const veld = !!this.ta?.isConnected;
    const g = this.gekozen(), f = this.record().f || {};
    const nL = this.p ? this.p.filter((_, i) => g.has(i + 1)).length : 0, nF = EXT_CRITERIA.filter((c) => f[c.id]).length;
    const tel = (n, m) => `<span class="tel ${n === m ? 'vol' : n ? 'deels' : ''}">${n}/${m}</span>`;
    const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
    const ic = (d) => `<svg viewBox="0 0 24 24">${d}</svg>`;
    const prullenbak = ic('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>');
    const staaf = (n) => `<svg class="staaf" viewBox="0 0 18 14">${[0, 1, 2].map((i) => `<rect class="${i < n ? 'vol' : ''}" x="${i * 6 + 1}" y="${10 - i * 4}" width="4" height="${4 + i * 4}" rx="1"/>`).join('')}</svg>`;

    let inhoud;
    if (tab === 'lijst') {
      inhoud = `<div class="balk"><i style="width:${Math.round((nL / this.p.length) * 100)}%"></i></div>`
        + this.p.map((t, i) => `<label class="${g.has(i + 1) ? 'af' : ''}"><input type="checkbox" data-n="${i + 1}"${g.has(i + 1) ? ' checked' : ''}>`
          + `<span><span class="nr">${i + 1}.</span> ${esc(t)}</span></label>`).join('')
        + (nL ? `<div class="voet"><button class="wis" data-wis="lijst" title="Alles uitvinken">${prullenbak}</button></div>` : '');
    } else {
      inhoud = EXT_CRITERIA.map((c) => `<div class="crit">${ic(c.icoon)}<span class="naam">${c.naam}</span><div class="niv">`
        + EXT_NIVEAUS.map((nv, i) => `<button type="button" data-crit="${c.id}" data-n="${i + 1}" class="${f[c.id] === i + 1 ? 'aan' : ''}" style="--k:${nv.kleur}" title="${nv.naam}: ${esc(c.zin[i])}">${staaf(i + 1)}</button>`).join('')
        + '</div></div>').join('')
        + `<div class="voet">${nF ? `<button class="wis" data-wis="fb" title="Keuzes wissen">${prullenbak}</button>` : ''}`
        + `<button type="button" class="klaar${this.geplakt ? ' gedaan' : ''}"${nF ? '' : ' disabled'} title="${veld ? 'Feedbackveld leegmaken en deze zinnen erin zetten (versturen doe je zelf)' : 'Er is hier geen feedbackveld (meer): de zinnen naar het klembord'}">`
        + `${ic(this.geplakt ? '<path d="M5 12l5 5L20 7"/>' : veld ? '<path d="M5 12h14M13 6l6 6-6 6"/>' : '<path d="M9 9h10v11H9zM5 15V4h10"/>')}${this.geplakt ? (veld ? 'Geplakt' : 'Gekopieerd') : veld ? 'Klaar' : 'Kopiëren'}</button></div>`;
    }

    this.shadow.querySelector('.kaart')?.remove();
    const div = document.createElement('div');
    div.className = `kaart${this.dicht ? ' dicht' : ''}`;
    div.innerHTML = '<div class="kop"><div class="tabs">'
      + (this.p ? `<button type="button" data-tab="lijst" class="tab${tab === 'lijst' ? ' aan' : ''}" title="Checklist uit de omschrijving">${ic('<path d="M4 6l2 2 3-3M4 13l2 2 3-3M12 7h8M12 14h8M5 20h1M12 20h8"/>')}${tel(nL, this.p.length)}</button>` : '')
      + (`<button type="button" data-tab="fb" class="tab${tab === 'fb' ? ' aan' : ''}" title="Feedback">${ic('<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>')}${tel(nF, EXT_CRITERIA.length)}</button>`)
      + `</div><button type="button" class="klap" title="${this.dicht ? 'Uitklappen' : 'Inklappen'}">${ic('<path d="M6 15l6-6 6 6"/>')}</button></div>`
      + `<div class="inhoud">${inhoud}</div>`;
    this.shadow.append(div);
    this.plaats();
  },

  zetDicht(d) {
    this.dicht = d;
    chrome.storage.local.set({ checklistDicht: d }).catch(() => {});
    this.teken();
  },

  weg() {
    this.host?.remove();
    this.host = null; this.k = null; this.s = null; this.ta = null;
  },

  destroy() {
    this.aan = false;
    this._stop?.();
    clearTimeout(this._plakT);
    this.weg();
  },
});
