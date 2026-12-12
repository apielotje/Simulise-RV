/* Venstertje rechtsboven op het beoordeelscherm (/@gebruiker/assignment/<id>/review, niet op /view: wens gebruiker), eigen shadow root,
 * meescrollend (fixed). Twee tabbladen:
 *  - Checklist: de eerste genummerde lijst uit de omschrijving (<ol>, of regels "1. ", "1) ", "01 " vanaf 1 oplopend,
 *    minstens 2) om af te vinken. De omschrijving staat in .spacing-bottom-30 met kop "Omschrijving" >
 *    .renderable-html-content (gemeten; op het beoordeelscherm ingeklapt maar in de DOM, dus tekst uit de HTML).
 *  - Feedback: Onderzoek, Concept, Ontwerp en Compleetheid elk in 3 sterren (nog eens klikken = leeg); daarnaast
 *    algemene opmerkingen (ziek, geen portfolio pagina met module uit de titel, te laat) om aan te vinken. Klaar zet de
 *    zinnen in het feedbackveld (gemeten: .spacing-bottom-30 met kop "Feedback" > .new-chat-item textarea, versturen
 *    doet de docent zelf). De zinnen zijn constateringen, geen opdrachten: het meetmoment is al voorbij.
 * Checklist alleen als er een lijst is; Feedback altijd (wens gebruiker), ook als het feedbackveld er niet (meer) is: dan
 * zet Kopiëren de zinnen op het klembord. Inklappen met het pijltje (checklistDicht). Ingeklapt staan de tabbladen
 * en het pijltje als pillen rechts op de paginakop met de naam van de student (header.header-md); de container zelf
 * is transparant, zodat het op de balk lijkt en niet op een eigen blok.
 * Onthouden in chrome.storage.local checklist = { <id van de beoordeling>: { t, s, v: [nummers], f: { criterium: 1-3 },
 * g: { ziek, teLaat, portfolio: "M02 ..." } } }: s = vingerafdruk van de lijst (verandert de lijst, dan begint het
 * afvinken opnieuw), na 60 dagen weg. Geen namen.
 */
const EXT_CRITERIA = [
  { id: 'onderzoek', naam: 'Onderzoek', icoon: '<circle cx="11" cy="11" r="7"/><path d="M16.5 16.5L21 21"/>', zin: [
    'Onderzoek: je onderzoek is niet volledig.',
    'Onderzoek: je hebt een prima onderzoek gedaan.',
    'Onderzoek: je hebt een zeer compleet onderzoek gedaan.'] },
  { id: 'concept', naam: 'Concept', icoon: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>', zin: [
    'Concept: de uitwerking van je concept(en) is nog niet duidelijk.',
    'Concept: de uitwerking van je concept(en) past goed bij de opdracht.',
    'Concept: de uitwerking van je concept(en) is sterk en origineel.'] },
  { id: 'ontwerp', naam: 'Ontwerp', icoon: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>', zin: [
    'Ontwerp: de uitwerking van je ontwerp(en) is nog niet af of niet verzorgd.',
    'Ontwerp: de uitwerking van je ontwerp(en) past goed bij de opdracht.',
    'Ontwerp: de uitwerking van je ontwerp(en) is sterk en verzorgd tot in de details.'] },
  { id: 'compleet', naam: 'Compleetheid', icoon: '<path d="M4 6h10M4 12h10M4 18h6M15 17l2.5 2.5L22 15"/>', zin: [
    'Compleetheid: niet alle onderdelen zijn ingeleverd.',
    'Compleetheid: alles is compleet, goed gedaan!',
    'Compleetheid: alles is super compleet en verzorgd, goed gedaan!'] },
];
/* Algemene opmerkingen: los aan te vinken en achter de criteriuzinnen geplakt. Portfolio heeft een moduleveld
 * (vooraf gevuld uit de opdrachttitel, aanpasbaar) in plaats van een vaste zin. */
const EXT_ALGEMEEN = [
  { id: 'ziek', kort: 'Ziek, neem contact op SLBer', tekst: () => 'Je was ziek op het meetmoment, neem contact op met je SLBer.' },
  { id: 'portfolio', kort: 'Geen portfolio pagina gekoppeld', tekst: (m) => `Je hebt geen portfolio pagina gekoppeld voor ${m || 'deze module'}.` },
  { id: 'teLaat', kort: 'Te laat ingeleverd', tekst: () => 'Je hebt helaas te laat ingeleverd.' },
];
const EXT_STER = '<path d="M12 3.5l2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.8 6.8 19.5l1-5.8L3.6 9.6l5.8-.8z"/>';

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

  /* Module uit de opdrachttitel (.assignment-details h1), bv. "RV26-M02-Kunstkamer-Pitstopweek" -> "M02 Kunstkamer".
   * Alleen een voorstel voor het moduleveld bij de portfolio-opmerking; de docent kan het aanpassen. */
  module() {
    const tt = (document.querySelector('.assignment-details h1')?.textContent || '').replace(/\s+/g, ' ').trim();
    const m = tt.match(/(?:^|[^a-z0-9])m\s*0*(\d{1,2})(?![0-9])/i);
    if (!m) return '';
    const code = 'M' + String(Number(m[1])).padStart(2, '0');
    let rest = tt.slice(m.index + m[0].length).replace(/^[\s\-–:]+/, '');
    rest = rest.split(/\s*[-–]\s*/)[0].replace(/\b(finishweek|pitstopweek|finish|pitstop)\b.*$/i, '').trim();
    return rest ? `${code} ${rest}` : code;
  },

  algAan(id, g = {}) {
    return id === 'portfolio' ? typeof g.portfolio === 'string' : !!g[id];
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
  wijzig(fn, stil) {
    const k = this.k, oud = this.record();
    const r = { t: Date.now(), s: this.s, v: oud.s === this.s ? [...(oud.v || [])] : [], f: { ...(oud.f || {}) }, g: { ...(oud.g || {}) } };
    fn(r);
    const leeg = !r.v.length && !Object.keys(r.f).length && !EXT_ALGEMEEN.some((a) => this.algAan(a.id, r.g));
    if (leeg) delete this.opslag[k]; else this.opslag[k] = r;
    if (!stil) this.teken();
    chrome.storage.local.get('checklist').then(({ checklist: c = {} }) => {
      if (leeg) delete c[k]; else c[k] = r;
      for (const x of Object.keys(c)) if (!(Date.now() - c[x].t < 60 * 864e5)) delete c[x];
      Object.assign(this.opslag, c);
      return chrome.storage.local.set({ checklist: c });
    }).catch(() => {});
  },

  /* Maakt het feedbackveld leeg en zet er de zinnen van de gekozen niveaus in (wens gebruiker). */
  plak() {
    const rec = this.record(), f = rec.f || {}, gen = rec.g || {}, ta = this.ta?.isConnected ? this.ta : null;
    const zinnen = EXT_CRITERIA.filter((c) => f[c.id]).map((c) => {
      let z = c.zin[f[c.id] - 1];
      if (c.id === 'compleet' && f[c.id] === 1 && this.p) {
        const g = this.gekozen(), mist = this.p.filter((_, i) => !g.has(i + 1));
        if (mist.length && mist.length < this.p.length) z += ` Dit mis ik nog: ${mist.join('; ')}.`;
      }
      return z;
    });
    for (const a of EXT_ALGEMEEN) {
      if (a.id === 'portfolio') { if (typeof gen.portfolio === 'string') zinnen.push(a.tekst(gen.portfolio.trim())); }
      else if (gen[a.id]) zinnen.push(a.tekst());
    }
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
    .sterren { display: flex; gap: 1px; }
    .ster { width: 26px; height: 26px; border-radius: 6px; display: flex; align-items: center; justify-content: center; }
    .ster:hover { background: #f3f4f7; }
    .ster svg { width: 17px; height: 17px; fill: none; stroke: #c3c8d2; stroke-width: 1.6; }
    .ster.vol svg { fill: #e8a21c; stroke: #c9890f; }
    .ster.aan svg { stroke: #b5730a; }
    .alg-kop { margin: 8px 0 2px; padding-top: 7px; border-top: 1px solid #eef0f4; font-size: 11px; font-weight: 600;
      color: #8a91a0; text-transform: uppercase; letter-spacing: .03em; }
    .alg { display: flex; align-items: center; gap: 6px; padding: 2px 0; flex-wrap: wrap; }
    .alg label { display: flex; align-items: center; gap: 7px; cursor: pointer; }
    .alg label span { color: #2e3341; }
    .alg-module { width: 132px; height: auto; margin: 0; padding: 2px 6px; border: 1px solid #dfe3ea; border-radius: 5px;
      background: #fff; color: #2e3341; cursor: text; }
    .alg-module:focus { outline: 2px solid #cfe3ff; border-color: #8fb8ee; }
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
          this.wijzig((r) => { if (r.f[c] === n) delete r.f[c]; else r.f[c] = n; });   // zelfde ster nog eens = leeg
        } else if (t.dataset.wis === 'lijst') this.wijzig((r) => { r.v = []; });
        else if (t.dataset.wis === 'fb') this.wijzig((r) => { r.f = {}; r.g = {}; });
        else if (t.classList.contains('klaar')) this.plak();
      });
      shadow.addEventListener('change', (e) => {
        const el = e.target;
        if (el.dataset.alg) {
          const id = el.dataset.alg;
          this.wijzig((r) => {
            if (id === 'portfolio') { if (typeof r.g.portfolio === 'string') delete r.g.portfolio; else r.g.portfolio = this.module(); }
            else if (r.g[id]) delete r.g[id]; else r.g[id] = true;
          });
          return;
        }
        if (el.classList.contains('alg-module')) { this.wijzig((r) => { r.g.portfolio = el.value; }, true); return; }
        if (el.dataset.n == null) return;
        const n = +el.dataset.n;
        this.wijzig((r) => { r.v = r.v.filter((x) => x !== n); if (el.checked) r.v.push(n); r.v.sort((a, b) => a - b); });
      });
    }
    const tab = !this.p ? 'fb' : this.tab === 'fb' ? 'fb' : 'lijst';
    const veld = !!this.ta?.isConnected;
    const rec = this.record(), g = this.gekozen(), f = rec.f || {}, gen = rec.g || {};
    const nL = this.p ? this.p.filter((_, i) => g.has(i + 1)).length : 0;
    const nF = EXT_CRITERIA.filter((c) => f[c.id]).length, nA = EXT_ALGEMEEN.filter((a) => this.algAan(a.id, gen)).length;
    const tel = (n, m) => `<span class="tel ${n === m ? 'vol' : n ? 'deels' : ''}">${n}/${m}</span>`;
    const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
    const ic = (d) => `<svg viewBox="0 0 24 24">${d}</svg>`;
    const prullenbak = ic('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>');

    let inhoud;
    if (tab === 'lijst') {
      inhoud = `<div class="balk"><i style="width:${Math.round((nL / this.p.length) * 100)}%"></i></div>`
        + this.p.map((t, i) => `<label class="${g.has(i + 1) ? 'af' : ''}"><input type="checkbox" data-n="${i + 1}"${g.has(i + 1) ? ' checked' : ''}>`
          + `<span><span class="nr">${i + 1}.</span> ${esc(t)}</span></label>`).join('')
        + (nL ? `<div class="voet"><button class="wis" data-wis="lijst" title="Alles uitvinken">${prullenbak}</button></div>` : '');
    } else {
      inhoud = EXT_CRITERIA.map((c) => `<div class="crit">${ic(c.icoon)}<span class="naam">${c.naam}</span><div class="sterren">`
        + c.zin.map((z, i) => `<button type="button" class="ster${f[c.id] === i + 1 ? ' aan' : ''}${f[c.id] >= i + 1 ? ' vol' : ''}" data-crit="${c.id}" data-n="${i + 1}" title="${esc(z)}">${ic(EXT_STER)}</button>`).join('')
        + '</div></div>').join('')
        + '<div class="alg-kop">Algemeen</div>'
        + EXT_ALGEMEEN.map((a) => {
          if (a.id === 'portfolio') {
            const on = typeof gen.portfolio === 'string';
            return `<div class="alg"><label><input type="checkbox" data-alg="portfolio"${on ? ' checked' : ''}><span>${esc(a.kort)}</span></label>`
              + (on ? `<input class="alg-module" data-alg-module value="${esc(gen.portfolio)}" placeholder="M02 Kunstkamer" title="Module (aanpasbaar)">` : '') + '</div>';
          }
          const on = !!gen[a.id];
          return `<div class="alg"><label><input type="checkbox" data-alg="${a.id}"${on ? ' checked' : ''}><span>${esc(a.kort)}</span></label></div>`;
        }).join('')
        + `<div class="voet">${nF || nA ? `<button class="wis" data-wis="fb" title="Keuzes wissen">${prullenbak}</button>` : ''}`
        + `<button type="button" class="klaar${this.geplakt ? ' gedaan' : ''}"${nF || nA ? '' : ' disabled'} title="${veld ? 'Feedbackveld leegmaken en deze zinnen erin zetten (versturen doe je zelf)' : 'Er is hier geen feedbackveld (meer): de zinnen naar het klembord'}">`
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
