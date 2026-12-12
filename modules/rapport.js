/* Rapport per student, op de opdrachtenpagina van een groep (table.table-group-assignments-overview).
 * Knop "Rapport" in het lege hoekvak linksboven van de tabel. Een klik opent een nieuw venster met per student een
 * pagina (pagina-einde bij printen): naam, klas, datum, telling per status en per sectie de opdrachten met deadline,
 * status en bij afgeronde beoordelingen het niveau per leerlijn. Bovenin (niet geprint) een keuze "Alle studenten" of
 * één student en een knop Printen, zodat je per student een pdf kunt bewaren voor student en ouders.
 *
 * Alleen wat nu in de tabel staat (rijen die de eigen filterbalk verbergt tellen niet mee; ingeklapte secties wel).
 * Leerlijnen: uit leerlijnenCache als die er is, anders dezelfde vraag als modules/leerlijnen.js (alleen lezen).
 * Namen van studenten komen alleen in het printvenster, nergens in opslag.
 */
Ext.register({
  id: 'rapport',
  VRAAG: `query extLeerlijnen($user: String!, $assignmentAssigned: ID!) {
    assignmentAssigned: assignmentAssignedForUser(user: $user, id: $assignmentAssigned) { id
      attempts { id number }
      aspects { id aspect { id name } }
      aspectReviewHistory { id phase score attempt createdAt scoreName aspect { id name skill { id weights { level title } } } } } }`,
  STATUS: {
    FINISHED: 'Afgerond', HANDED_IN: 'Te beoordelen', DEADLINE_PAST: 'Deadline verstreken',
    NOT_STARTED: 'Niet begonnen', IN_PROGRESS: 'Mee bezig',
  },

  init(Ext) {
    this.aan = true;
    Ext.klaar(() => {
      this.zet();
      this._stop = Ext.volg(() => this.zet(), 300);
    });
  },

  destroy() {
    this.aan = false;
    this._stop?.();
    document.querySelectorAll('.ext-rapport-knop').forEach((k) => k.remove());
  },

  zet() {
    const hoek = document.querySelector('table.table-group-assignments-overview thead tr th:first-child');
    if (!hoek || hoek.querySelector('.ext-rapport-knop')) return;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'ext-rapport-knop';
    b.title = 'Rapport per student om te printen of als pdf te bewaren';
    b.setAttribute('aria-label', 'Rapport per student');
    b.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
      + '<path d="M7 9V3h10v6"/><path d="M7 17H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2"/>'
      + '<rect x="7" y="14" width="10" height="7" rx="1"/><path d="M17.5 12h.01"/></svg>';
    b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); this.maak(); });
    hoek.append(b);
  },

  tekst(el) {
    if (!el) return '';
    const c = el.cloneNode(true);
    c.querySelectorAll('.ext-klap, .ext-aantal, .reviewers, small, script, style').forEach((x) => x.remove());
    return c.textContent.replace(/\s+/g, ' ').trim();
  },

  /* Leest de tabel: studenten (kolommen) en secties met opdrachten (rijen). */
  lees() {
    const t = document.querySelector('table.table-group-assignments-overview');
    const kop = t.rows[0];
    const studenten = [...kop.cells].slice(1).map((th) => ({ naam: this.tekst(th) || '?', opdrachten: [] }));
    const secties = [];
    let sectie = null;
    for (const r of [...t.tBodies].flatMap((b) => [...b.rows])) {
      const titel = r.querySelector('td.divider-title');
      if (titel) { sectie = { naam: this.tekst(titel), rijen: [] }; secties.push(sectie); continue; }
      if (r.hasAttribute('data-ext-gefilterd')) continue;
      const cellen = [...r.cells];
      const eerste = cellen[0];
      const naam = this.tekst(eerste.querySelector('a.divider-plan, a')) || this.tekst(eerste);
      if (!naam || cellen.length < 2) continue;
      const dl = (eerste.textContent.match(/Deadline:\s*(\d{2}-\d{2}-\d{4}(?:\s+\d{2}:\d{2})?)/) || [])[1] || '';
      if (!sectie) { sectie = { naam: 'Opdrachten', rijen: [] }; secties.push(sectie); }
      const rij = { naam, deadline: dl, cellen: cellen.slice(1).map((td) => {
        const a = td.querySelector('a[href]');
        const m = a ? new URL(a.href, location.href).pathname.match(/^\/(@[^/]+)\/assignment\/([^/]+)\//) : null;
        return { status: td.dataset.status || '', user: m ? decodeURIComponent(m[1]) : null, id: m ? m[2] : null };
      }) };
      sectie.rijen.push(rij);
    }
    const klas = (document.querySelector('.header-title')?.innerText || '').split('\n').map((s) => s.trim()).filter(Boolean).pop() || '';
    return { studenten, secties: secties.filter((s) => s.rijen.length), klas };
  },

  /* Uitslag per leerlijn van een afgeronde beoordeling, zelfde rekenregels als modules/leerlijnen.js. */
  reken(d) {
    if (!d) return null;
    const laatste = new Map();
    for (const h of d.aspectReviewHistory || []) {
      const id = h.aspect?.id;
      if (!id) continue;
      const oud = laatste.get(id);
      if (!oud || (h.attempt ?? 0) > (oud.attempt ?? 0)
        || ((h.attempt ?? 0) === (oud.attempt ?? 0) && String(h.createdAt || '') > String(oud.createdAt || ''))) laatste.set(id, h);
    }
    const lijnen = new Map();
    for (const a of d.aspects || []) if (a.aspect?.id) lijnen.set(a.aspect.id, a.aspect.name);
    for (const [id, h] of laatste) if (!lijnen.has(id)) lijnen.set(id, h.aspect.name);
    if (!lijnen.size || !laatste.size) return null;
    const regels = [...lijnen].map(([id, naam]) => {
      const h = laatste.get(id);
      const score = h ? Number(h.score) : -1;
      return { naam: String(naam || ''), score, niveau: h ? String(h.scoreName || '') : 'Niet beoordeeld', gehaald: score >= 1 };
    }).sort((a, b) => a.naam.localeCompare(b.naam, 'nl', { numeric: true }));
    return { gehaald: regels.filter((r) => r.gehaald).length, totaal: regels.length, regels };
  },

  async leerlijnen(Ext, cellen, voortgang) {
    let opslag = {};
    try { opslag = (await chrome.storage.local.get('leerlijnenCache')).leerlijnenCache || {}; } catch {}
    const uit = new Map();
    const rij = [];
    for (const c of cellen) {
      const o = opslag[c.id];
      if (o && typeof o.t === 'number' && o.u !== undefined) uit.set(c.id, o.u);
      else rij.push(c);
    }
    let klaar = cellen.length - rij.length;
    voortgang(klaar, cellen.length);
    const werker = async () => {
      while (rij.length && this.aan) {
        const c = rij.shift();
        const r = await Ext.gql('extLeerlijnen', this.VRAAG, { user: c.user, assignmentAssigned: c.id }).catch(() => null);
        uit.set(c.id, this.reken(r?.data?.assignmentAssigned));
        voortgang(++klaar, cellen.length);
      }
    };
    await Promise.all([werker(), werker(), werker(), werker()]);
    return uit;
  },

  async maak() {
    const w = window.open('', '_blank');
    if (!w) { alert('Het venster voor het rapport werd geblokkeerd. Sta pop-ups toe voor Simulise.'); return; }
    const doc = w.document;
    doc.open();
    doc.write(`<!DOCTYPE html><html lang="nl"><head><meta charset="utf-8"><title>Rapport</title><style>${this.CSS}</style></head>
      <body><div class="balk geen-print" id="balk"><span id="laden">Rapport maken…</span></div><main id="inhoud"></main></body></html>`);
    doc.close();
    const data = this.lees();
    const afgerond = [];
    for (const s of data.secties) for (const r of s.rijen) for (const c of r.cellen) if (c.status === 'FINISHED' && c.id && c.user) afgerond.push(c);
    const laden = doc.getElementById('laden');
    const ll = await this.leerlijnen(Ext, afgerond, (k, n) => { laden.textContent = `Leerlijnen ophalen: ${k} van ${n}`; });
    this.vul(doc, data, ll);
  },

  vul(doc, data, ll) {
    const e = (tag, cls, txt) => { const x = doc.createElement(tag); if (cls) x.className = cls; if (txt != null) x.textContent = txt; return x; };
    const datum = new Date().toLocaleDateString('nl-NL', { day: 'numeric', month: 'long', year: 'numeric' });
    const inhoud = doc.getElementById('inhoud');
    // Kolommen: opdrachten waar bij minstens één student leerlijnen bekend zijn. Rijen: alle leerlijnen daarvan.
    // Zo heeft elke student dezelfde tabel.
    const kolommen = [];
    const lijnen = new Set();
    for (const s of data.secties) for (const r of s.rijen) {
      let heeft = false;
      for (const c of r.cellen) {
        const u = c.id ? ll.get(c.id) : null;
        if (u) { heeft = true; u.regels.forEach((g) => lijnen.add(g.naam)); }
      }
      if (heeft) kolommen.push(r);
    }
    const rijen = [...lijnen].sort((x, y) => x.localeCompare(y, 'nl', { numeric: true }));
    const kort = (naam) => {   // "RV26-M01-You Connect-Finishweek" -> "M1 Finish"
      const m = naam.match(/\bM\s*0*(\d+)/i);
      const w = naam.match(/pitstop|finish/i);
      return m ? `M${m[1]}${w ? ' ' + w[0][0].toUpperCase() + w[0].slice(1).toLowerCase() : ''}` : naam;
    };
    const niv = (score) => (score >= 2 ? 'n-2' : score >= 1 ? 'n-1' : score >= 0 ? 'n-0' : 'n-geen');
    const paginas = data.studenten.map((st, i) => {
      const p = e('section', 'pagina');
      const kop = e('header', 'kop');
      kop.append(e('div', 'sub', 'Voortgangsrapport'), e('h1', null, st.naam),
        e('div', 'sub', [data.klas, datum].filter(Boolean).join(' · ')));
      p.append(kop);
      p.append(e('h2', null, 'Leerlijnen'));
      if (!kolommen.length) { p.append(e('p', 'leeg', 'Nog geen beoordeelde leerlijnen in deze opdrachten.')); }
      else {
        const t = e('table', 'matrix');
        const hr = e('tr');
        hr.append(e('th', 'lijnkop', 'Leerlijn'));
        for (const r of kolommen) { const th = e('th', null, kort(r.naam)); th.title = r.naam; hr.append(th); }
        t.append(hr);
        const regels = kolommen.map((r) => {
          const c = r.cellen[i];
          const u = c?.id ? ll.get(c.id) : null;
          return { c, u, per: new Map((u?.regels || []).map((g) => [g.naam, g])) };
        });
        rijen.forEach((naam, ri) => {
          const tr = e('tr');
          // Rood als de leerlijn wel beoordeeld is maar nog nergens op koers of hoger (nog niet aangetoond)
          const scores = regels.map(({ per }) => per.get(naam)?.score).filter((x) => x >= 0);
          const rood = scores.length && !scores.some((x) => x >= 1);
          tr.append(e('td', rood ? 'lijnnaam rood' : 'lijnnaam', naam));
          regels.forEach(({ c, u, per }) => {
            if (!u) {   // nog niet afgerond: één cel over de hele kolom met de status
              if (ri === 0) { const td = e('td', 'status', this.STATUS[c?.status] || '–'); td.rowSpan = rijen.length; tr.append(td); }
              return;
            }
            const g = per.get(naam);
            tr.append(g ? e('td', `niveau ${niv(g.score)}`, g.niveau) : e('td', 'niveau n-niet', 'Niet gemeten'));
          });
          t.append(tr);
        });
        p.append(t);
      }
      const opm = e('div', 'opm'); opm.append(e('h2', null, 'Opmerkingen docent'), e('div', 'lijnen'));
      p.append(opm);
      inhoud.append(p);
      return p;
    });
    // Balk: keuze student en printen
    const balk = doc.getElementById('balk');
    balk.textContent = '';
    const kies = e('select');
    kies.append(new Option('Alle studenten', ''));
    data.studenten.forEach((st, i) => kies.append(new Option(st.naam, String(i))));
    kies.addEventListener('change', () => {
      paginas.forEach((p, i) => { p.hidden = kies.value !== '' && String(i) !== kies.value; });
      doc.title = kies.value === '' ? `Rapport ${data.klas}` : `Rapport ${data.studenten[+kies.value].naam}`;
    });
    const knop = e('button', null, 'Printen / pdf');
    knop.addEventListener('click', () => doc.defaultView.print());
    balk.append(e('span', null, `${data.studenten.length} studenten`), kies, knop);
    doc.title = `Rapport ${data.klas}`;
  },

  CSS: `
    * { box-sizing: border-box; }
    body { font: 13px/1.4 system-ui, 'Segoe UI', Arial, sans-serif; color: #222; margin: 0; background: #eee; }
    .balk { position: sticky; top: 0; display: flex; gap: 12px; align-items: center; padding: 10px 16px; background: #2e3341; color: #fff; z-index: 1; }
    .balk select, .balk button { font: inherit; padding: 4px 8px; }
    .balk button { background: #1aa3a3; color: #fff; border: 0; border-radius: 4px; cursor: pointer; padding: 6px 14px; }
    .pagina { background: #fff; max-width: 210mm; margin: 16px auto; padding: 14mm; box-shadow: 0 1px 4px rgba(0,0,0,.2); }
    .pagina[hidden] { display: none; }
    .kop { border-bottom: 3px solid #1aa3a3; padding-bottom: 8px; margin-bottom: 12px; }
    .kop h1 { margin: 2px 0; font-size: 22px; }
    .sub { color: #666; }
    h2 { font-size: 14px; margin: 18px 0 8px; }
    .leeg { color: #777; }
    table.matrix { width: 100%; border-collapse: separate; border-spacing: 3px; table-layout: fixed; }
    .matrix th { font-size: 11px; font-weight: 600; color: #444; padding: 2px; text-align: center; vertical-align: bottom; }
    .matrix th.lijnkop { text-align: left; width: 32%; }
    .matrix td { padding: 6px 4px; border-radius: 4px; text-align: center; font-size: 11px; }
    .matrix td.lijnnaam { text-align: left; font-size: 12px; font-weight: 600; padding-left: 0; }
    .matrix td.lijnnaam.rood { color: #d0021b; }
    .matrix td.status { background: #f3f4f6; color: #777; font-style: italic; vertical-align: middle; }
    .n-2 { background: #1e8a50; color: #fff; } .n-1 { background: #a8e0bd; color: #1b4d2e; }
    .n-0 { background: #f4b5ab; color: #7a1f12; } .n-geen { background: #e3e5e9; color: #666; }
    .n-niet { background: #f7f8f9; color: #b0b4ba; }
    .opm .lijnen { height: 28mm; background: repeating-linear-gradient(#fff 0 8mm, #ccc 8mm calc(8mm + 1px)); }
    @media print {
      body { background: #fff; }
      .geen-print { display: none !important; }
      .pagina { box-shadow: none; margin: 0; max-width: none; padding: 0; break-after: page; }
      .pagina:last-child { break-after: auto; }
      @page { size: A4; margin: 14mm; }
      * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    }`,
});
