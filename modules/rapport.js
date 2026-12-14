/* Rapport en leerlijnenoverzicht, op de opdrachtenpagina van een groep (table.table-group-assignments-overview).
 * Knop "Rapport" in het lege hoekvak linksboven van de tabel opent een keuzemenu:
 *   - Rapport per student: per student een pagina (pagina-einde bij printen) met naam, klas, datum, telling per status
 *     en per sectie de opdrachten met deadline, status en bij afgeronde beoordelingen het niveau per leerlijn. Bovenin
 *     (niet geprint) een keuze "Alle studenten" of één student en een knop Printen, zodat je per student een pdf kunt
 *     bewaren voor student en ouders.
 *   - Leerlijnenoverzicht: per student en leerlijn het meest recente oordeel over alle afgeronde opdrachten, als kleur
 *     met de stap erin; de legenda onderaan legt de kleuren uit. Tweede blad als bijlage: alle leerlijnen met per stap
 *     de naam en beschrijving (zonder studenten).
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
  VRAAG_ASPECT: `query getUserEducationSkillAspect($aspectId: ID!) {
    user: viewer {
      id name avatar username
      userAspect: educationSkillAspectById(id: $aspectId) {
        id
        aspect {
          id name
          skill { id name color weights { id level title description } }
          education { id name isAuthor phaseCount }
          isReviewer description allowFeedback
        }
        phases { id name phase description currentScore }
        feedback {
          id owner { id name avatar username permalink portfolioUsername }
          files { id icon type title extension thumbnail downloadUrl renderedPreviewUrl }
          message isPrivate createdAt updatedAt canBeEdited canBeDeleted editableMessage
        }
        canCreateFeedback
      }
      autocompletion { id text icon value avatar prefix caption }
    }
  }`,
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
      ['leerlijnen', 'Leerlijnenoverzicht', 'Meest recente niveau en stap per leerlijn voor de hele klas'],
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
      return { id, naam: String(naam || ''), score, niveau: h ? String(h.scoreName || '') : 'Niet beoordeeld',
        fase: h?.phase ?? null, tijd: h ? String(h.createdAt || '') : '', gehaald: score >= 1 };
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

  /* Namen en beschrijvingen van de stappen per leerlijn (bijlage), via dezelfde vraag als de leerlijnpagina van de app. */
  async stappen(Ext, ids, voortgang) {
    const uit = new Map();
    const rij = [...new Set(ids)];
    const totaal = rij.length;
    let klaar = 0;
    voortgang(0, totaal);
    const werker = async () => {
      while (rij.length && this.aan) {
        const id = rij.shift();
        const r = await Ext.gql('getUserEducationSkillAspect', this.VRAAG_ASPECT, { aspectId: id }).catch(() => null);
        const a = r?.data?.user?.userAspect;
        if (a?.aspect) uit.set(id, {
          naam: String(a.aspect.name || ''),
          beschrijving: a.aspect.description || '',
          stappen: (a.phases || []).slice().sort((x, y) => Number(x.phase) - Number(y.phase)).map((f) => ({
            fase: Number(f.phase), naam: String(f.name || ''), beschrijving: f.description || '',
          })),
        });
        voortgang(++klaar, totaal);
      }
    };
    await Promise.all([werker(), werker(), werker(), werker()]);
    return uit;
  },

  async maak(soort = 'rapport') {
    const titels = { rapport: 'Rapport', leerlijnen: 'Leerlijnenoverzicht' };
    const w = window.open('', '_blank');
    if (!w) { alert('Het venster voor het rapport werd geblokkeerd. Sta pop-ups toe voor Simulise.'); return; }
    const doc = w.document;
    doc.open();
    doc.write(`<!DOCTYPE html><html lang="nl"><head><meta charset="utf-8"><title>${titels[soort] || 'Rapport'}</title><style>${this.CSS}</style></head>
      <body${soort === 'leerlijnen' ? ' class="landschap"' : ''}><div class="balk geen-print" id="balk"><span id="laden">${titels[soort] || 'Rapport'} maken…</span></div><main id="inhoud"></main></body></html>`);
    doc.close();
    const data = this.lees();
    const afgerond = [];
    for (const s of data.secties) for (const r of s.rijen) for (const c of r.cellen) if (c.status === 'FINISHED' && c.id && c.user) afgerond.push(c);
    const laden = doc.getElementById('laden');
    const ll = await this.leerlijnen(Ext, afgerond, (k, n) => { laden.textContent = `Leerlijnen ophalen: ${k} van ${n}`; });
    if (!this.aan) return;
    if (soort === 'leerlijnen') {
      const ids = new Set();
      for (const u of ll.values()) for (const g of u?.regels || []) if (g.id) ids.add(g.id);
      const aspecten = ids.size ? await this.stappen(Ext, [...ids], (k, n) => { laden.textContent = `Stappen ophalen: ${k} van ${n}`; }) : new Map();
      if (!this.aan) return;
      this.vulLeerlijnen(doc, data, ll, aspecten);
    } else this.vul(doc, data, ll);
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

  /* Knoppenbalk van het leerlijnenoverzicht: telling en printen. */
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

  /* Zet HTML uit Simulise (beschrijvingen) veilig in een element: zonder scripts en event-attributen. */
  html(el, waarde) {
    const doc = el.ownerDocument;
    const c = doc.createElement('div');
    c.innerHTML = String(waarde || '');
    c.querySelectorAll('script, style, iframe, object, embed, link, meta').forEach((x) => x.remove());
    for (const x of c.querySelectorAll('*')) {
      for (const a of [...x.attributes]) {
        if (/^on/i.test(a.name) || (/^(href|src)$/i.test(a.name) && /^\s*javascript:/i.test(a.value))) x.removeAttribute(a.name);
      }
    }
    while (c.firstChild) el.append(c.firstChild);
  },

  legenda(doc, e) {
    const leg = e('div', 'legenda');
    leg.append(e('strong', null, 'Legenda:'));
    for (const [cls, tekst] of [['n-2', 'Boven verwachting'], ['n-1', 'Op koers'], ['n-0', 'Nog niet aangetoond'], ['n-geen', 'Niet beoordeeld'], ['n-niet', 'Geen gegevens']]) {
      const item = e('span', 'legenda-item');
      item.append(e('i', `swatch ${cls}`), doc.createTextNode(tekst));
      leg.append(item);
    }
    return leg;
  },

  /* Leerlijnenoverzicht: per student (rijen) en leerlijn (kolommen) het meest recente oordeel over alle afgeronde
   * opdrachten. Cel = kleur van het niveau met de stap van dat oordeel erin; de legenda onderaan legt de kleuren uit.
   * Tweede blad (bijlage): alle leerlijnen met per stap de naam en beschrijving, zonder studenten. */
  vulLeerlijnen(doc, data, ll, aspecten = new Map()) {
    const e = (tag, cls, txt) => { const x = doc.createElement(tag); if (cls) x.className = cls; if (txt != null) x.textContent = txt; return x; };
    const p = this.kopKlas(doc, data, 'Leerlijnenoverzicht');
    const perStudent = data.studenten.map(() => new Map());
    const fasesPerLijn = new Map();
    const idPerLijn = new Map();
    data.studenten.forEach((st, i) => {
      const best = perStudent[i];
      let volgorde = 0;
      for (const s of data.secties) for (const r of s.rijen) {
        volgorde++;
        const c = r.cellen[i];
        const u = c?.id ? ll.get(c.id) : null;
        for (const g of u?.regels || []) {
          const nieuw = { id: g.id || '', score: g.score, niveau: g.niveau, fase: g.fase ?? null, tijd: String(g.tijd || ''), volgorde, opdracht: r.naam };
          const kies = (oud, nw) => !oud ? true
            : nw.score < 0 ? false
            : oud.score < 0 ? true
            : nw.tijd !== oud.tijd ? nw.tijd > oud.tijd
            : nw.volgorde >= oud.volgorde;
          if (kies(best.get(g.naam), nieuw)) best.set(g.naam, nieuw);
          if (g.id && !idPerLijn.has(g.naam)) idPerLijn.set(g.naam, g.id);
          const fase = Number(g.fase);
          if (g.fase != null && Number.isFinite(fase) && fase >= 1) {
            if (!fasesPerLijn.has(g.naam)) fasesPerLijn.set(g.naam, new Set());
            fasesPerLijn.get(g.naam).add(fase);
          }
        }
      }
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
        const cls = !g ? 'stapcel n-niet' : g.score >= 2 ? 'stapcel n-2' : g.score >= 1 ? 'stapcel n-1' : g.score >= 0 ? 'stapcel n-0' : 'stapcel n-geen';
        const stap = g && g.score >= 0 && g.fase != null ? `Stap ${g.fase}` : '';
        const td = e('td', cls, stap);
        td.title = !g ? 'Geen gegevens' : `${g.niveau}${stap ? ` · ${stap}` : ''}${g.opdracht ? ` · ${g.opdracht}` : ''}`;
        tr.append(td);
      }
      t.append(tr);
    });
    p.append(t);
    p.append(this.legenda(doc, e));

    // Tweede blad als bijlage: alle leerlijnen met alle stappen (naam en beschrijving), zonder studenten.
    const p2 = this.kopKlas(doc, data, 'Bijlage', 'Leerlijnen en stappen');
    p2.append(e('h2', null, 'Alle leerlijnen met alle stappen'));
    for (const naam of lijnen) {
      const info = aspecten.get(idPerLijn.get(naam));
      const blok = e('section', 'bijlage-lijn');
      blok.append(e('h3', null, (info && info.naam) || naam));
      if (info?.beschrijving) {
        const d = e('div', 'beschrijving');
        this.html(d, info.beschrijving);
        blok.append(d);
      }
      let stappen = info?.stappen || [];
      if (!stappen.length) {
        stappen = [...(fasesPerLijn.get(naam) || [])].sort((x, y) => x - y).map((fase) => ({ fase, naam: '', beschrijving: '' }));
      }
      if (!stappen.length) { blok.append(e('p', 'leeg', 'Geen stappen bekend.')); p2.append(blok); continue; }
      const tt = e('table', 'klastabel stappentabel');
      const hh = e('tr');
      hh.append(e('th', 'stapkop', 'Stap'), e('th', null, 'Naam'), e('th', null, 'Beschrijving'));
      tt.append(hh);
      for (const s of stappen) {
        const tr = e('tr');
        tr.append(e('td', 'stap', `Stap ${s.fase}`));
        tr.append(e('td', 'naam', s.naam || '–'));
        const td = e('td', 'beschrijving');
        if (s.beschrijving) this.html(td, s.beschrijving);
        tr.append(td);
        tt.append(tr);
      }
      blok.append(tt);
      p2.append(blok);
    }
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
    .klastabel thead tr:first-child th { background: #f3f4f6; font-size: 11px; font-weight: 600; color: #333; }
    .klastabel th.naamkop, .klastabel td.naam { text-align: left; }
    .klastabel .naamkop { width: 24%; }
    .klastabel td.naam { font-weight: 600; }
    .klastabel td.nummer, .klastabel th.nummer { text-align: center; }
    .klastabel td.stapcel { text-align: center; font-size: 11px; font-weight: 600; padding: 9px 4px; }
    .bijlage-lijn { margin: 14px 0 18px; break-inside: avoid; }
    .bijlage-lijn h3 { font-size: 13px; margin: 0 0 4px; }
    .bijlage-lijn > .beschrijving { font-size: 11px; color: #555; margin: 0 0 6px; }
    .bijlage-lijn > .beschrijving p { margin: 3px 0; }
    .stappentabel th.stapkop { text-align: left; width: 66px; }
    .stappentabel td.stap { font-weight: 600; color: #555; white-space: nowrap; width: 66px; }
    .stappentabel td.naam { font-weight: 600; width: 26%; }
    .stappentabel td.beschrijving { font-size: 11px; }
    .stappentabel td.beschrijving p { margin: 2px 0; }
    .stappentabel td.beschrijving ul, .stappentabel td.beschrijving ol { margin: 2px 0 2px 16px; padding: 0; }
    .legenda { display: flex; flex-wrap: wrap; gap: 8px 14px; align-items: center; margin-top: 14px; font-size: 11px; color: #444; }
    .legenda strong { font-weight: 600; }
    .legenda-item { display: inline-flex; align-items: center; gap: 5px; }
    .legenda .swatch { display: inline-block; width: 14px; height: 14px; border-radius: 3px; border: 1px solid rgba(0, 0, 0, .12); }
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
