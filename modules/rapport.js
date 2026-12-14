/* Rapport en klasoverzichten, op de opdrachtenpagina van een groep (table.table-group-assignments-overview).
 * Knop "Rapport" in het lege hoekvak linksboven van de tabel opent een keuzemenu:
 *   - Rapport per student: per student een pagina (pagina-einde bij printen) met naam, klas, datum, telling per status
 *     en per sectie de opdrachten met deadline, status en bij afgeronde beoordelingen het niveau per leerlijn. Bovenin
 *     (niet geprint) een keuze "Alle studenten" of één student en een knop Printen, zodat je per student een pdf kunt
 *     bewaren voor student en ouders.
 *   - Klasoverzicht: één overzichtslijst van de hele klas met per student de aantallen per status en de leerlijnen.
 *   - Statusoverzicht: alle opdrachten naast alle studenten met de status per cel (om te printen of als pdf).
 *   - Leerlijnenoverzicht: per student het hoogste niveau per leerlijn over alle afgeronde opdrachten.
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
    this._buiten = (e) => {
      if (this._menu && !this._menu.contains(e.target) && !e.target.closest?.('.ext-rapport-knop')) this.sluitMenu();
    };
    this._toets = (e) => { if (e.key === 'Escape') this.sluitMenu(); };
    document.addEventListener('mousedown', this._buiten, true);
    document.addEventListener('keydown', this._toets);
    Ext.klaar(() => {
      this.zet();
      this._stop = Ext.volg(() => this.zet(), 300);
    });
  },

  destroy() {
    this.aan = false;
    this._stop?.();
    document.removeEventListener('mousedown', this._buiten, true);
    document.removeEventListener('keydown', this._toets);
    this.sluitMenu();
    document.querySelectorAll('.ext-rapport-knop').forEach((k) => k.remove());
  },

  zet() {
    if (this._menu && !this._menu._knop?.isConnected) this.sluitMenu();
    const hoek = document.querySelector('table.table-group-assignments-overview thead tr th:first-child');
    if (!hoek || hoek.querySelector('.ext-rapport-knop')) return;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'ext-rapport-knop';
    b.title = 'Rapport en klasoverzichten';
    b.setAttribute('aria-label', 'Rapport en klasoverzichten');
    b.setAttribute('aria-haspopup', 'menu');
    b.setAttribute('aria-expanded', 'false');
    b.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
      + '<path d="M7 9V3h10v6"/><path d="M7 17H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2"/>'
      + '<rect x="7" y="14" width="10" height="7" rx="1"/><path d="M17.5 12h.01"/></svg>';
    b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); this.menu(b); });
    hoek.append(b);
  },

  sluitMenu() {
    this._menu?.remove();
    this._menu = null;
    document.querySelectorAll('.ext-rapport-knop').forEach((b) => b.setAttribute('aria-expanded', 'false'));
  },

  menu(knop) {
    if (this._menu && this._menu._knop === knop) { this.sluitMenu(); return; }
    this.sluitMenu();
    const m = document.createElement('div');
    m.id = 'ext-rapport-menu';
    m.className = 'ext-rapport-menu';
    m.setAttribute('role', 'menu');
    const opties = [
      ['rapport', 'Rapport per student', 'A4 per student met leerlijnen en opmerkingen'],
      ['overzicht', 'Klasoverzicht', 'Overzichtslijst van de hele klas per student'],
      ['status', 'Statusoverzicht', 'Alle opdrachten naast alle studenten'],
      ['leerlijnen', 'Leerlijnenoverzicht', 'Hoogste niveau per leerlijn voor de hele klas'],
    ];
    for (const [soort, naam, uitleg] of opties) {
      const b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('role', 'menuitem');
      b.dataset.soort = soort;
      const sterk = document.createElement('b'); sterk.textContent = naam;
      const klein = document.createElement('small'); klein.textContent = uitleg;
      b.append(sterk, klein);
      b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); this.sluitMenu(); this.maak(soort); });
      m.append(b);
    }
    document.body.append(m);
    const r = knop.getBoundingClientRect();
    m.style.left = `${Math.max(8, Math.min(innerWidth - m.offsetWidth - 8, r.left))}px`;
    m.style.top = `${r.bottom + 4}px`;
    if (m.getBoundingClientRect().bottom > innerHeight - 8) m.style.top = `${Math.max(8, r.top - m.offsetHeight - 4)}px`;
    knop.setAttribute('aria-expanded', 'true');
    m._knop = knop;
    this._menu = m;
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

  async maak(soort = 'rapport') {
    const titels = { rapport: 'Rapport', overzicht: 'Klasoverzicht', status: 'Statusoverzicht', leerlijnen: 'Leerlijnenoverzicht' };
    const w = window.open('', '_blank');
    if (!w) { alert('Het venster voor het rapport werd geblokkeerd. Sta pop-ups toe voor Simulise.'); return; }
    const doc = w.document;
    doc.open();
    doc.write(`<!DOCTYPE html><html lang="nl"><head><meta charset="utf-8"><title>${titels[soort] || 'Rapport'}</title><style>${this.CSS}</style></head>
      <body${soort === 'rapport' ? '' : ' class="landschap"'}><div class="balk geen-print" id="balk"><span id="laden">${titels[soort] || 'Rapport'} maken…</span></div><main id="inhoud"></main></body></html>`);
    doc.close();
    const data = this.lees();
    if (soort === 'status') { this.vulStatus(doc, data); return; }
    const afgerond = [];
    for (const s of data.secties) for (const r of s.rijen) for (const c of r.cellen) if (c.status === 'FINISHED' && c.id && c.user) afgerond.push(c);
    const laden = doc.getElementById('laden');
    const ll = await this.leerlijnen(Ext, afgerond, (k, n) => { laden.textContent = `Leerlijnen ophalen: ${k} van ${n}`; });
    if (!this.aan) return;
    if (soort === 'overzicht') this.vulKlas(doc, data, ll);
    else if (soort === 'leerlijnen') this.vulLeerlijnen(doc, data, ll);
    else this.vul(doc, data, ll);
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

  /* Knoppenbalk van de klasoverzichten: telling en printen. */
  balkKlas(doc, data, titel) {
    const e = (tag, cls, txt) => { const x = doc.createElement(tag); if (cls) x.className = cls; if (txt != null) x.textContent = txt; return x; };
    const balk = doc.getElementById('balk');
    balk.textContent = '';
    const knop = e('button', null, 'Printen / pdf');
    knop.addEventListener('click', () => doc.defaultView.print());
    balk.append(e('span', null, `${data.studenten.length} studenten`), knop);
    doc.title = `${titel} ${data.klas}`.trim();
  },

  kopKlas(doc, data, sub, naam) {
    const e = (tag, cls, txt) => { const x = doc.createElement(tag); if (cls) x.className = cls; if (txt != null) x.textContent = txt; return x; };
    const datum = new Date().toLocaleDateString('nl-NL', { day: 'numeric', month: 'long', year: 'numeric' });
    const p = e('section', 'pagina');
    const kop = e('header', 'kop');
    kop.append(e('div', 'sub', sub), e('h1', null, naam || data.klas || 'Klas'),
      e('div', 'sub', [data.klas, datum].filter(Boolean).join(' · ')));
    p.append(kop);
    doc.getElementById('inhoud').append(p);
    return p;
  },

  /* Klasoverzicht: één overzichtslijst van de hele klas met per student de aantallen per status en leerlijnen. */
  vulKlas(doc, data, ll) {
    const e = (tag, cls, txt) => { const x = doc.createElement(tag); if (cls) x.className = cls; if (txt != null) x.textContent = txt; return x; };
    const p = this.kopKlas(doc, data, 'Klasoverzicht', '');
    p.querySelector('.kop h1').textContent = data.klas || 'Klas';
    const rijen = data.secties.flatMap((s) => s.rijen);
    const bekend = ['FINISHED', 'HANDED_IN', 'IN_PROGRESS', 'DEADLINE_PAST', 'NOT_STARTED'];
    const extra = [...new Set(rijen.flatMap((r) => r.cellen.map((c) => c?.status || 'NOT_STARTED')))].filter((x) => !bekend.includes(x));
    const statussen = [...bekend, ...extra];
    const kopStatus = { FINISHED: 'Afgerond', HANDED_IN: 'Te beoordelen', IN_PROGRESS: 'Mee bezig', DEADLINE_PAST: 'Te laat', NOT_STARTED: 'Niet begonnen' };
    const statusNaam = (s) => kopStatus[s] || this.STATUS[s] || s;
    p.append(e('h2', null, `Overzicht per student (${rijen.length} opdrachten)`));
    if (!data.studenten.length) { p.append(e('p', 'leeg', 'Geen studenten in deze tabel.')); this.balkKlas(doc, data, 'Klasoverzicht'); return; }
    const t = e('table', 'klastabel');
    const hr = e('tr');
    hr.append(e('th', 'naamkop', 'Student'));
    for (const st of statussen) hr.append(e('th', 'nummer', statusNaam(st)));
    hr.append(e('th', 'nummer', 'Leerlijnen'));
    t.append(hr);
    const totalen = Object.fromEntries(statussen.map((st) => [st, 0]));
    let llGehaald = 0, llTotaal = 0;
    data.studenten.forEach((st, i) => {
      const tr = e('tr');
      tr.append(e('td', 'naam', st.naam));
      const tel = Object.fromEntries(statussen.map((s) => [s, 0]));
      let g = 0, n = 0;
      for (const r of rijen) {
        const c = r.cellen[i];
        if (!c) continue;
        const status = c.status || 'NOT_STARTED';
        if (statussen.includes(status)) tel[status]++;
        const u = c.id ? ll.get(c.id) : null;
        if (u) { g += u.gehaald; n += u.totaal; }
      }
      for (const s of statussen) {
        totalen[s] += tel[s];
        const td = e('td', 'nummer', String(tel[s] || ''));
        td.title = `${statusNaam(s)}: ${tel[s]}`;
        tr.append(td);
      }
      llGehaald += g; llTotaal += n;
      tr.append(e('td', 'nummer', n ? `${g} van ${n} (${Math.round((g / n) * 100)}%)` : '–'));
      t.append(tr);
    });
    const tf = e('tr', 'totaal');
    tf.append(e('td', 'naam', 'Totaal'));
    for (const s of statussen) tf.append(e('td', 'nummer', String(totalen[s] || '')));
    tf.append(e('td', 'nummer', llTotaal ? `${llGehaald} van ${llTotaal} (${Math.round((llGehaald / llTotaal) * 100)}%)` : '–'));
    t.append(tf);
    p.append(t);
    this.balkKlas(doc, data, 'Klasoverzicht');
  },

  /* Statusoverzicht: alle opdrachten (rijen) naast alle studenten (kolommen) met de status per cel. */
  vulStatus(doc, data) {
    const e = (tag, cls, txt) => { const x = doc.createElement(tag); if (cls) x.className = cls; if (txt != null) x.textContent = txt; return x; };
    const p = this.kopKlas(doc, data, 'Statusoverzicht', '');
    p.querySelector('.kop h1').textContent = data.klas || 'Klas';
    if (!data.secties.length) { p.append(e('p', 'leeg', 'Geen opdrachten in deze tabel.')); this.balkKlas(doc, data, 'Statusoverzicht'); return; }
    const kort = { FINISHED: 'Afgerond', HANDED_IN: 'Te beoordelen', IN_PROGRESS: 'Mee bezig', DEADLINE_PAST: 'Te laat', NOT_STARTED: '–' };
    const kleur = { FINISHED: 'st-af', HANDED_IN: 'st-open', IN_PROGRESS: 'st-bezig', DEADLINE_PAST: 'st-laat', NOT_STARTED: 'st-ns' };
    const t = e('table', 'klastabel statusmatrix');
    const hr = e('tr');
    hr.append(e('th', 'naamkop', 'Opdracht'));
    for (const st of data.studenten) hr.append(e('th', 'nummer', st.naam));
    t.append(hr);
    for (const s of data.secties) {
      const sr = e('tr', 'sectie');
      const th = e('th', null, s.naam);
      th.colSpan = data.studenten.length + 1;
      sr.append(th);
      t.append(sr);
      for (const r of s.rijen) {
        const tr = e('tr');
        const td = e('td', 'naam');
        td.append(e('span', null, r.naam));
        if (r.deadline) td.append(e('small', null, `Deadline: ${r.deadline}`));
        tr.append(td);
        data.studenten.forEach((st, i) => {
          const c = r.cellen[i];
          const status = c?.status || 'NOT_STARTED';
          const x = e('td', `statuscel ${kleur[status] || 'st-ns'}`, kort[status] || status);
          x.dataset.status = status;
          x.title = this.STATUS[status] || status;
          tr.append(x);
        });
        t.append(tr);
      }
    }
    p.append(t);
    this.balkKlas(doc, data, 'Statusoverzicht');
  },

  /* Leerlijnenoverzicht: per student (rijen) en leerlijn (kolommen) het hoogste niveau over alle afgeronde opdrachten. */
  vulLeerlijnen(doc, data, ll) {
    const e = (tag, cls, txt) => { const x = doc.createElement(tag); if (cls) x.className = cls; if (txt != null) x.textContent = txt; return x; };
    const p = this.kopKlas(doc, data, 'Leerlijnenoverzicht', '');
    p.querySelector('.kop h1').textContent = data.klas || 'Klas';
    const perStudent = data.studenten.map((st, i) => {
      const best = new Map();
      for (const s of data.secties) for (const r of s.rijen) {
        const c = r.cellen[i];
        const u = c?.id ? ll.get(c.id) : null;
        for (const g of u?.regels || []) {
          const oud = best.get(g.naam);
          if (!oud || g.score > oud.score) best.set(g.naam, { score: g.score, niveau: g.niveau });
        }
      }
      return best;
    });
    const lijnen = [...new Set(perStudent.flatMap((m) => [...m.keys()]))].sort((x, y) => x.localeCompare(y, 'nl', { numeric: true }));
    if (!lijnen.length) { p.append(e('p', 'leeg', 'Nog geen beoordeelde leerlijnen in deze opdrachten.')); this.balkKlas(doc, data, 'Leerlijnenoverzicht'); return; }
    const t = e('table', 'klastabel leerlijnenmatrix');
    const hr = e('tr');
    hr.append(e('th', 'naamkop', 'Student'));
    for (const naam of lijnen) hr.append(e('th', 'nummer', naam));
    t.append(hr);
    data.studenten.forEach((st, i) => {
      const tr = e('tr');
      tr.append(e('td', 'naam', st.naam));
      for (const naam of lijnen) {
        const g = perStudent[i].get(naam);
        const cls = !g ? 'niveau n-niet' : g.score >= 2 ? 'niveau n-2' : g.score >= 1 ? 'niveau n-1' : g.score >= 0 ? 'niveau n-0' : 'niveau n-geen';
        tr.append(e('td', cls, g ? g.niveau : '–'));
      }
      t.append(tr);
    });
    p.append(t);
    const leg = e('div', 'legenda');
    leg.append(e('span', null, 'Hoogste niveau per leerlijn over alle afgeronde opdrachten:'),
      e('span', 'n-2', 'Boven verwachting'), e('span', 'n-1', 'Op koers'), e('span', 'n-0', 'Nog niet aangetoond'), e('span', 'n-geen', 'Niet beoordeeld'));
    p.append(leg);
    this.balkKlas(doc, data, 'Leerlijnenoverzicht');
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
    body.landschap .pagina { max-width: 297mm; }
    .klastabel { width: 100%; border-collapse: collapse; font-size: 11px; }
    .klastabel th, .klastabel td { border: 1px solid #dfe3ea; padding: 5px 6px; vertical-align: middle; }
    .klastabel thead tr:first-child th, .klastabel > tbody > tr:first-child th { background: #f3f4f6; font-size: 11px; font-weight: 600; color: #333; }
    .klastabel th.naamkop, .klastabel td.naam { text-align: left; }
    .klastabel .naamkop { width: 24%; }
    .klastabel td.naam { font-weight: 600; }
    .klastabel td.naam small { display: block; font-weight: 400; color: #777; font-size: 10px; }
    .klastabel td.nummer, .klastabel th.nummer { text-align: center; }
    .klastabel tr.totaal td { background: #f7f8f9; font-weight: 600; }
    .klastabel tr.sectie th { background: #e9eef2; text-align: left; font-size: 11px; padding: 4px 6px; }
    .klastabel td.statuscel { text-align: center; font-size: 10px; white-space: nowrap; }
    .st-af { background: #d9f0e2; color: #1b4d2e; } .st-open { background: #fff0cc; color: #7a5a00; }
    .st-bezig { background: #e3edfb; color: #1f4e79; } .st-laat { background: #f9dcd8; color: #7a1f12; }
    .st-ns { color: #999; }
    .klastabel td.niveau { text-align: center; font-size: 10px; }
    .legenda { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin-top: 10px; font-size: 10px; color: #555; }
    .legenda span { padding: 2px 6px; border-radius: 4px; }
    @page land { size: A4 landscape; margin: 14mm; }
    @media print {
      body { background: #fff; }
      .geen-print { display: none !important; }
      .pagina { box-shadow: none; margin: 0; max-width: none; padding: 0; break-after: page; }
      .pagina:last-child { break-after: auto; }
      body.landschap .pagina { page: land; }
      @page { size: A4; margin: 14mm; }
      * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    }`,
});
