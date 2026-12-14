/* Rapport, leerlijnenoverzicht en inlevergedrag, op de opdrachtenpagina van een groep
 * (table.table-group-assignments-overview). In het lege hoekvak linksboven van de tabel staan twee knoppen:
 *   - Rapport (keuzemenu):
 *       - Rapport per student: per student een pagina (pagina-einde bij printen) met naam, klas, datum, telling per
 *         status en per sectie de opdrachten met deadline, status en bij afgeronde beoordelingen het niveau per
 *         leerlijn. Bovenin (niet geprint) een keuze "Alle studenten" of één student en een knop Printen.
 *       - Leerlijnenoverzicht: per student en leerlijn het meest recente oordeel over alle afgeronde opdrachten, als
 *         kleur met de stap erin; de legenda onderaan legt de kleuren uit.
 *   - Data (nieuw tabblad): dashboard van het inlevergedrag per opdracht en per student (op tijd, te laat, niet
 *     ingeleverd, nog open) met een histogram van het moment van inleveren ten opzichte van de deadline, een lijst
 *     van te late inleveringen en een knop voor csv-export.
 *
 * Alleen wat nu in de tabel staat (rijen die de eigen filterbalk verbergt tellen niet mee; ingeklapte secties wel).
 * Leerlijnen: uit leerlijnenCache als die er is, anders dezelfde vraag als modules/leerlijnen.js (alleen lezen).
 * Inlevermomenten: dezelfde vraag als de deadline in modules/leerlijnen.js (endDate, deliveredAt), alleen lezen.
 * Namen van studenten komen alleen in de rapport- en dashboardtab, nergens in opslag.
 */
Ext.register({
  id: 'rapport',
  VRAAG: `query extLeerlijnen($user: String!, $assignmentAssigned: ID!) {
    assignmentAssigned: assignmentAssignedForUser(user: $user, id: $assignmentAssigned) { id
      attempts { id number }
      aspects { id aspect { id name } }
      aspectReviewHistory { id phase score attempt createdAt scoreName aspect { id name skill { id weights { level title } } } } } }`,
  DEADLINE_VRAAG: `query extDeadline($user: String!, $assignmentAssigned: ID!) {
    assignmentAssigned: assignmentAssignedForUser(user: $user, id: $assignmentAssigned) { id endDate deliveredAt } }`,
  STATUS: {
    FINISHED: 'Afgerond', HANDED_IN: 'Te beoordelen', DEADLINE_PAST: 'Deadline verstreken',
    NOT_STARTED: 'Niet begonnen', IN_PROGRESS: 'Mee bezig',
  },
  SOORTEN: {
    opTijd: { label: 'Op tijd', kleur: '#2e9e6b' },
    teLaat: { label: 'Te laat', kleur: '#e8891c' },
    nietIngeleverd: { label: 'Niet ingeleverd', kleur: '#d0463b' },
    loopt: { label: 'Nog open', kleur: '#7c8da6' },
    onbekend: { label: 'Tijd onbekend', kleur: '#b9c0cc' },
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
    document.querySelectorAll('.ext-rapport-knop, .ext-data-knop').forEach((k) => k.remove());
  },

  zet() {
    if (this._menu && !this._menu._knop?.isConnected) this.sluitMenu();
    const hoek = document.querySelector('table.table-group-assignments-overview thead tr th:first-child');
    if (!hoek) return;
    if (!hoek.querySelector('.ext-rapport-knop')) {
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
    }
    if (!hoek.querySelector('.ext-data-knop')) {
      const d = document.createElement('button');
      d.type = 'button';
      d.className = 'ext-data-knop';
      d.title = 'Inlevergedrag analyseren en exporteren';
      d.setAttribute('aria-label', 'Inlevergedrag analyseren en exporteren');
      d.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
        + '<path d="M4 4v16h16"/><path d="M8 16v-4"/><path d="M12 16V8"/><path d="M16 16V5"/><path d="M20 16v-7"/></svg>';
      d.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); this.sluitMenu(); this.maakData(); });
      hoek.append(d);
    }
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
  lees(alles = false) {
    const t = document.querySelector('table.table-group-assignments-overview');
    const kop = t.rows[0];
    const studenten = [...kop.cells].slice(1).map((th) => ({ naam: this.tekst(th) || '?', opdrachten: [] }));
    const secties = [];
    let sectie = null;
    for (const r of [...t.tBodies].flatMap((b) => [...b.rows])) {
      const titel = r.querySelector('td.divider-title');
      if (titel) { sectie = { naam: this.tekst(titel), rijen: [] }; secties.push(sectie); continue; }
      if (!alles && r.hasAttribute('data-ext-gefilterd')) continue;
      const cellen = [...r.cells];
      const eerste = cellen[0];
      const naam = this.tekst(eerste.querySelector('a.divider-plan, a')) || this.tekst(eerste);
      if (!naam || cellen.length < 2) continue;
      const dl = (eerste.textContent.match(/Deadline:\s*(\d{1,2}-\d{1,2}-\d{4}(?:\s+\d{1,2}:\d{2})?)/) || [])[1] || '';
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

  datumUitTekst(tekst) {
    const m = String(tekst || '').match(/^(\d{1,2})-(\d{1,2})-(\d{4})(?:\s+(\d{1,2}):(\d{2}))?$/);
    if (!m) return null;
    const d = new Date(+m[3], +m[2] - 1, +m[1], m[4] != null ? +m[4] : 23, m[5] != null ? +m[5] : 59, m[4] != null ? 0 : 59);
    return isNaN(d) ? null : d;
  },

  datumTekst(d) {
    if (!d || isNaN(d)) return '';
    const twee = (n) => String(n).padStart(2, '0');
    return `${twee(d.getDate())}-${twee(d.getMonth() + 1)}-${d.getFullYear()} ${twee(d.getHours())}:${twee(d.getMinutes())}`;
  },

  async haalDeadlines(Ext, data, voortgang) {
    const uniek = [];
    const gezien = new Set();
    for (const s of data.secties) for (const r of s.rijen) for (const c of r.cellen) {
      if (!c.id || !c.user) continue;
      const k = `${c.user}|${c.id}`;
      if (gezien.has(k)) continue;
      gezien.add(k);
      uniek.push({ ...c, k });
    }
    const totaal = uniek.length;
    let klaar = 0;
    voortgang(klaar, totaal);
    const uit = new Map();
    const werker = async () => {
      while (uniek.length && this.aan) {
        const c = uniek.shift();
        const r = await Ext.gql('extDeadline', this.DEADLINE_VRAAG, { user: c.user, assignmentAssigned: c.id }).catch(() => null);
        const d = r?.data?.assignmentAssigned;
        uit.set(c.k, d ? { endDate: d.endDate || null, deliveredAt: d.deliveredAt || null } : null);
        voortgang(++klaar, totaal);
      }
    };
    await Promise.all([werker(), werker(), werker(), werker()]);
    return uit;
  },

  telSoorten(lijst) {
    const t = { opTijd: 0, teLaat: 0, nietIngeleverd: 0, loopt: 0, onbekend: 0, totaal: lijst.length };
    for (const x of lijst) if (t[x.soort] != null) t[x.soort]++;
    t.ingeleverd = t.opTijd + t.teLaat + t.onbekend;
    t.opTijdPct = t.ingeleverd ? Math.round((t.opTijd / t.ingeleverd) * 100) : 0;
    t.teLaatPct = t.ingeleverd ? Math.round((t.teLaat / t.ingeleverd) * 100) : 0;
    return t;
  },

  moduleCode(titel) {
    const m = String(titel || '').trim().match(/^RV\d{2}[-\s]+M0*(\d{1,2})(?![0-9])(.*)$/i);
    return m && /pitstop|finish/i.test(m[2]) ? `M${m[1].padStart(2, '0')}` : null;
  },

  groepId() { return decodeURIComponent(location.pathname.split('/')[3] || ''); },

  samenvatting(data, rijen) {
    const cellen = rijen.flatMap((r) => r.cellen);
    const perStudent = data.studenten.map((st, i) => {
      const lijst = cellen.filter((c) => c.studentIndex === i);
      return { naam: st.naam, cellen: lijst, tel: this.telSoorten(lijst) };
    });
    const totaal = this.telSoorten(cellen);
    const bins = [
      { naam: '≥ 7 dagen vroeg', kleur: '#1e8a50', test: (d) => d <= -7, aantal: 0 },
      { naam: '3–6 dagen vroeg', kleur: '#46b07a', test: (d) => d > -7 && d <= -3, aantal: 0 },
      { naam: '1–2 dagen vroeg', kleur: '#8fd3ae', test: (d) => d > -3 && d <= -1, aantal: 0 },
      { naam: 'laatste 24 uur', kleur: '#c9ecd8', test: (d) => d > -1 && d <= 0, aantal: 0 },
      { naam: '0–24 uur te laat', kleur: '#f3c58e', test: (d) => d > 0 && d <= 1, aantal: 0 },
      { naam: '1–3 dagen te laat', kleur: '#e8891c', test: (d) => d > 1 && d <= 3, aantal: 0 },
      { naam: '> 3 dagen te laat', kleur: '#d0463b', test: (d) => d > 3, aantal: 0 },
    ];
    for (const c of cellen) {
      if (c.dagen == null) continue;
      const b = bins.find((x) => x.test(c.dagen));
      if (b) b.aantal++;
    }
    const teLaat = cellen.filter((c) => c.soort === 'teLaat').sort((a, b) => b.dagen - a.dagen);
    return { cellen, rijen, perStudent, totaal, bins, teLaat };
  },

  analyseer(data, deadlines) {
    const nu = Date.now();
    const rijen = [];
    for (const sectie of data.secties) {
      for (const rij of sectie.rijen) {
        const rijDatum = this.datumUitTekst(rij.deadline);
        const perStudent = data.studenten.map((st, i) => {
          const c = rij.cellen[i] || { status: '', user: null, id: null };
          const d = c.id && c.user ? deadlines.get(`${c.user}|${c.id}`) : null;
          const eind = d?.endDate ? new Date(d.endDate) : rijDatum;
          const eindGeldig = eind && !isNaN(eind) ? eind : null;
          const ing = d?.deliveredAt ? new Date(d.deliveredAt) : null;
          const ingGeldig = ing && !isNaN(ing) ? ing : null;
          const ingeleverd = !!ingGeldig || c.status === 'FINISHED' || c.status === 'HANDED_IN';
          let soort;
          if (ingeleverd) soort = ingGeldig && eindGeldig ? (ingGeldig.getTime() > eindGeldig.getTime() ? 'teLaat' : 'opTijd') : 'onbekend';
          else soort = c.status === 'DEADLINE_PAST' || (eindGeldig && eindGeldig.getTime() < nu) ? 'nietIngeleverd' : 'loopt';
          const dagen = ingGeldig && eindGeldig ? (ingGeldig.getTime() - eindGeldig.getTime()) / 86400000 : null;
          return {
            klas: data.klas, student: st.naam, studentIndex: i, sectie: sectie.naam, opdracht: rij.naam,
            deadline: eindGeldig, deadlineTekst: d?.endDate && eindGeldig ? this.datumTekst(eindGeldig) : rij.deadline,
            statusTekst: this.STATUS[c.status] || c.status || 'Niet begonnen',
            ingeleverd: ingGeldig, ingeleverdTekst: this.datumTekst(ingGeldig),
            soort, dagen,
          };
        });
        const deadlineTekst = perStudent.find((x) => x.deadlineTekst)?.deadlineTekst || '';
        rijen.push({
          sectie: sectie.naam, naam: rij.naam, module: this.moduleCode(rij.naam), deadlineTekst,
          cellen: perStudent, tel: this.telSoorten(perStudent),
        });
      }
    }
    return this.samenvatting(data, rijen);
  },

  async haalModuleFilter() {
    try {
      const { mFilter } = await chrome.storage.local.get('mFilter');
      return new Set((Array.isArray(mFilter) ? mFilter : []).filter((c) => /^M\d{2}$/.test(c)));
    } catch { return new Set(); }
  },

  async haalKlassen(Ext) {
    try { return globalThis.ExtKlassen ? await ExtKlassen.lijst(Ext) : []; } catch { return []; }
  },

  async maakData() {
    const w = window.open('', '_blank');
    if (!w) { alert('Het venster voor het dashboard werd geblokkeerd. Sta pop-ups toe voor Simulise.'); return; }
    const doc = w.document;
    doc.open();
    doc.write(`<!DOCTYPE html><html lang="nl"><head><meta charset="utf-8"><title>Inlevergedrag</title><style>${this.CSS}</style></head>
      <body class="dashboard"><div class="balk" id="balk"><strong>Inlevergedrag</strong><span class="meta" id="laden">Gegevens ophalen…</span></div><main id="inhoud"></main></body></html>`);
    doc.close();
    const data = this.lees(true);
    doc.title = `Inlevergedrag ${data.klas}`.trim();
    const laden = doc.getElementById('laden');
    const [deadlines, kies, klassen] = await Promise.all([
      this.haalDeadlines(Ext, data, (k, n) => {
        laden.textContent = n ? `Inlevermomenten ophalen: ${k} van ${n}` : `${data.studenten.length} studenten`;
      }),
      this.haalModuleFilter(),
      this.haalKlassen(Ext),
    ]);
    if (!this.aan) return;
    const basis = this.analyseer(data, deadlines);
    const alle = [...new Set(basis.rijen.map((r) => r.module).filter(Boolean))].sort();
    const groepId = this.groepId();
    const toon = () => {
      const actief = new Set(alle.filter((c) => kies.has(c)));
      const rijen = actief.size ? basis.rijen.filter((r) => actief.has(r.module)) : basis.rijen;
      this.vulDashboard(doc, data, this.samenvatting(data, rijen), { alle, actief, kies, klassen, groepId, basis, bijFilter: toon });
    };
    toon();
  },

  maakLegenda(doc, e) {
    const leg = e('div', 'legenda');
    for (const [soort, info] of Object.entries(this.SOORTEN)) {
      const item = e('span', 'legenda-item');
      const sw = e('i', 'sw');
      sw.style.background = info.kleur;
      item.append(sw, doc.createTextNode(info.label));
      leg.append(item);
    }
    return leg;
  },

  maakBalken(doc, e, titel, uitleg, items) {
    const paneel = e('section', 'dash-paneel');
    const kop = e('div', 'paneel-kop');
    kop.append(e('h2', null, titel), e('p', 'paneel-sub', uitleg));
    paneel.append(kop, this.maakLegenda(doc, e));
    const lijst = e('div', 'balken');
    for (const it of items) {
      const rijEl = e('div', 'balk-rij');
      const naamEl = e('div', 'balk-naam');
      const naamB = e('div', null, it.naam);
      naamB.title = it.naam;
      naamEl.append(naamB);
      if (it.sub) { const sub = e('div', 'balk-sub', it.sub); sub.title = it.sub; naamEl.append(sub); }
      const spoor = e('div', 'balk-spoor');
      const stapel = e('div', 'stapel');
      const delen = [];
      for (const [soort, info] of Object.entries(this.SOORTEN)) {
        const n = it.tel[soort] || 0;
        if (!n) continue;
        delen.push(`${info.label}: ${n}`);
        const seg = e('span', `seg ${soort}`);
        seg.style.width = `${(n / Math.max(1, it.tel.totaal)) * 100}%`;
        seg.style.background = info.kleur;
        seg.title = `${info.label}: ${n}`;
        stapel.append(seg);
      }
      stapel.setAttribute('role', 'img');
      stapel.setAttribute('aria-label', `${it.naam}: ${delen.join(', ') || 'geen gegevens'}`);
      spoor.append(stapel);
      const getal = e('div', 'balk-getal');
      getal.append(e('b', null, `${it.tel.ingeleverd}/${it.tel.totaal}`), e('small', null, 'ingeleverd'));
      rijEl.append(naamEl, spoor, getal);
      lijst.append(rijEl);
    }
    if (!items.length) lijst.append(e('p', 'leeg', 'Nog geen opdrachten in de tabel.'));
    paneel.append(lijst);
    return paneel;
  },

  maakFilterbalk(doc, e, data, a, f) {
    const bar = e('div', 'dash-filter');
    bar.setAttribute('role', 'toolbar');
    bar.setAttribute('aria-label', 'Filters');
    const kg = e('div', 'groep klassen');
    kg.append(e('span', 'kop', 'Klassen'));
    if (!f.klassen.length) {
      kg.append(e('span', 'klas', data.klas || 'Klas'));
    } else {
      for (const k of f.klassen) {
        if (k.id) {
          const link = e('a', k.id === f.groepId ? 'nu' : '', k.code);
          link.href = new URL(ExtKlassen.adres(k.id), location.href).href;
          link.title = `Opdrachten van ${k.naam}`;
          if (k.id === f.groepId) link.setAttribute('aria-current', 'page');
          kg.append(link);
        } else {
          const s = e('span', 'klas', k.code);
          s.title = `${k.code} staat niet tussen je groepen in Simulise (of is gearchiveerd)`;
          kg.append(s);
        }
      }
    }
    const mg = e('div', 'groep modules');
    mg.append(e('span', 'kop', 'Modules'));
    const maak = (tekst, code) => {
      const b = e('button', null, tekst);
      b.type = 'button';
      if (code) b.dataset.code = code;
      const aan = code ? f.actief.has(code) : !f.actief.size;
      b.setAttribute('aria-pressed', String(aan));
      b.addEventListener('click', () => {
        if (code) { if (f.kies.has(code)) f.kies.delete(code); else f.kies.add(code); }
        else f.kies.clear();
        chrome.storage.local.set({ mFilter: [...f.kies].sort() }).catch(() => {});
        f.bijFilter();
      });
      mg.append(b);
    };
    if (!f.alle.length) mg.append(e('span', 'melding', 'geen M-codes in de titels'));
    else {
      maak('Alle');
      for (const c of f.alle) maak(c, c);
    }
    const telling = f.actief.size ? `${a.rijen.length} van ${f.basis.rijen.length} opdrachten` : '';
    bar.append(kg, e('span', 'scheiding'), mg, e('span', 'telling', telling));
    return bar;
  },

  vulDashboard(doc, data, a, f) {
    const e = (tag, cls, txt) => { const x = doc.createElement(tag); if (cls) x.className = cls; if (txt != null) x.textContent = txt; return x; };
    const datum = new Date().toLocaleDateString('nl-NL', { day: 'numeric', month: 'long', year: 'numeric' });
    const balk = doc.getElementById('balk');
    balk.textContent = '';
    const meta = e('span', 'meta', [data.klas, `${data.studenten.length} studenten`, `${a.rijen.length} opdrachten`, datum].filter(Boolean).join(' · '));
    const knop = e('button', null, 'Export csv');
    knop.addEventListener('click', () => this.exportCsv(doc, data, a));
    balk.append(e('strong', null, 'Inlevergedrag'), meta, knop);
    const wrap = doc.getElementById('inhoud');
    wrap.className = 'dash';
    wrap.textContent = '';

    wrap.append(this.maakFilterbalk(doc, e, data, a, f));
    const kaarten = e('div', 'kaarten');
    const kaart = (label, waarde, sub, cls) => {
      const k = e('div', `dash-kaart${cls ? ' ' + cls : ''}`);
      k.append(e('div', 'label', label), e('div', 'waarde', String(waarde)), e('div', 'sub', sub));
      kaarten.append(k);
    };
    const ingeleverdPct = a.totaal.totaal ? Math.round((a.totaal.ingeleverd / a.totaal.totaal) * 100) : 0;
    kaart('Studenten', data.studenten.length, 'in deze klas');
    kaart('Opdrachten', a.rijen.length, 'in de tabel');
    kaart('Ingeleverd', a.totaal.ingeleverd, `${ingeleverdPct}% ingeleverd`);
    kaart('Op tijd', a.totaal.opTijd, `${a.totaal.opTijdPct}% van ingeleverd`, 'opTijd');
    kaart('Te laat', a.totaal.teLaat, `${a.totaal.teLaatPct}% van ingeleverd`, 'teLaat');
    kaart('Niet ingeleverd', a.totaal.nietIngeleverd, 'deadline verstreken', 'nietIngeleverd');
    kaart('Nog open', a.totaal.loopt, 'deadline nog niet verstreken', 'loopt');
    if (a.totaal.onbekend) kaart('Tijd onbekend', a.totaal.onbekend, 'ingeleverd zonder deadline', 'onbekend');
    wrap.append(kaarten);

    wrap.append(this.maakBalken(doc, e, 'Per opdracht', 'Inlevergedrag van alle studenten bij elkaar', a.rijen.map((r) => ({
      naam: r.naam, sub: [r.sectie, r.deadlineTekst ? `Deadline ${r.deadlineTekst}` : 'Geen deadline'].filter(Boolean).join(' · '), tel: r.tel,
    }))));
    wrap.append(this.maakBalken(doc, e, 'Per student', 'Inlevergedrag over alle opdrachten', a.perStudent.map((s) => ({
      naam: s.naam, sub: `${s.tel.ingeleverd} van ${s.tel.totaal} ingeleverd`, tel: s.tel,
    }))));

    const twee = e('div', 'dash-twee');
    const hist = e('section', 'dash-paneel');
    hist.append(e('h2', null, 'Moment van inleveren'), e('p', 'paneel-sub', 'Ten opzichte van de deadline'));
    const grafiek = e('div', 'histogram');
    const max = Math.max(1, ...a.bins.map((b) => b.aantal));
    for (const b of a.bins) {
      const kol = e('div', 'hist-kol');
      const wrapStaaf = e('div', 'hist-staaf-wrap');
      const staaf = e('div', 'hist-staaf');
      staaf.style.height = b.aantal ? `${Math.max(4, Math.round((b.aantal / max) * 130))}px` : '0px';
      staaf.style.background = b.kleur;
      staaf.title = `${b.naam}: ${b.aantal}`;
      staaf.append(e('span', 'hist-waarde', String(b.aantal)));
      wrapStaaf.append(staaf);
      kol.append(wrapStaaf, e('div', 'hist-naam', b.naam));
      grafiek.append(kol);
    }
    hist.append(grafiek);

    const laat = e('section', 'dash-paneel');
    laat.append(e('h2', null, 'Te laat ingeleverd'), e('p', 'paneel-sub', a.teLaat.length ? `${a.teLaat.length} ${a.teLaat.length === 1 ? 'inlevering' : 'inleveringen'} na de deadline` : 'Niemand heeft te laat ingeleverd'));
    if (a.teLaat.length) {
      const ul = e('ul', 'laat-lijst');
      for (const c of a.teLaat) {
        const li = e('li');
        const dagen = c.dagen != null ? `${Math.abs(c.dagen).toLocaleString('nl-NL', { maximumFractionDigits: 1, minimumFractionDigits: 1 })} dagen te laat` : 'Te laat';
        li.append(e('span', 'wie', c.student), e('span', 'dagen', dagen),
          e('span', 'opdracht', c.opdracht),
          e('span', 'data', [c.deadlineTekst ? `Deadline ${c.deadlineTekst}` : '', c.ingeleverdTekst ? `ingeleverd ${c.ingeleverdTekst}` : ''].filter(Boolean).join(' · ')));
        ul.append(li);
      }
      laat.append(ul);
    } else laat.append(e('p', 'leeg', 'Geen te late inleveringen.'));
    twee.append(hist, laat);
    wrap.append(twee);
  },

  exportCsv(doc, data, a) {
    const veld = (v) => {
      const s = String(v ?? '');
      return /[";\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const regels = [['Klas', 'Student', 'Sectie', 'Opdracht', 'Deadline', 'Status', 'Ingeleverd', 'Te laat', 'Dagen t.o.v. deadline', 'Categorie']];
    for (const c of a.cellen) {
      const teLaat = c.soort === 'teLaat' ? 'ja' : c.soort === 'opTijd' ? 'nee' : '';
      regels.push([
        data.klas, c.student, c.sectie, c.opdracht, c.deadlineTekst || '', c.statusTekst, c.ingeleverdTekst || '',
        teLaat, c.dagen != null ? c.dagen.toFixed(1).replace('.', ',') : '', (this.SOORTEN[c.soort]?.label || ''),
      ]);
    }
    const csv = regels.map((r) => r.map(veld).join(';')).join('\r\n');
    const naam = `inlevergedrag-${(data.klas || 'klas').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '')}-${new Date().toISOString().slice(0, 10)}.csv`;
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = doc.createElement('a');
    link.href = url;
    link.download = naam;
    link.style.display = 'none';
    doc.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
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
    if (soort === 'leerlijnen') this.vulLeerlijnen(doc, data, ll);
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

  kopKlas(doc, data, sub) {
    const e = (tag, cls, txt) => { const x = doc.createElement(tag); if (cls) x.className = cls; if (txt != null) x.textContent = txt; return x; };
    const datum = new Date().toLocaleDateString('nl-NL', { day: 'numeric', month: 'long', year: 'numeric' });
    const p = e('section', 'pagina');
    const kop = e('header', 'kop');
    kop.append(e('div', 'sub', sub), e('h1', null, data.klas || 'Klas'),
      e('div', 'sub', [data.klas, datum].filter(Boolean).join(' · ')));
    p.append(kop);
    doc.getElementById('inhoud').append(p);
    return p;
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
   * opdrachten. Cel = kleur van het niveau met de stap van dat oordeel erin; de legenda onderaan legt de kleuren uit. */
  vulLeerlijnen(doc, data, ll) {
    const e = (tag, cls, txt) => { const x = doc.createElement(tag); if (cls) x.className = cls; if (txt != null) x.textContent = txt; return x; };
    const p = this.kopKlas(doc, data, 'Leerlijnenoverzicht');
    const perStudent = data.studenten.map(() => new Map());
    data.studenten.forEach((st, i) => {
      const best = perStudent[i];
      let volgorde = 0;
      for (const s of data.secties) for (const r of s.rijen) {
        volgorde++;
        const c = r.cellen[i];
        const u = c?.id ? ll.get(c.id) : null;
        for (const g of u?.regels || []) {
          const nieuw = { score: g.score, niveau: g.niveau, fase: g.fase ?? null, tijd: String(g.tijd || ''), volgorde, opdracht: r.naam };
          const kies = (oud, nw) => !oud ? true
            : nw.score < 0 ? false
            : oud.score < 0 ? true
            : nw.tijd !== oud.tijd ? nw.tijd > oud.tijd
            : nw.volgorde >= oud.volgorde;
          if (kies(best.get(g.naam), nieuw)) best.set(g.naam, nieuw);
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
    .legenda { display: flex; flex-wrap: wrap; gap: 8px 14px; align-items: center; margin-top: 14px; font-size: 11px; color: #444; }
    .legenda strong { font-weight: 600; }
    .legenda-item { display: inline-flex; align-items: center; gap: 5px; }
    .legenda .swatch { display: inline-block; width: 14px; height: 14px; border-radius: 3px; border: 1px solid rgba(0, 0, 0, .12); }
    body.dashboard { background: #f4f6f8; }
    body.dashboard .balk { gap: 14px; }
    body.dashboard .balk .meta { color: rgba(255, 255, 255, .72); font-size: 12px; }
    body.dashboard .balk > button { margin-left: auto; }
    .dash { max-width: 1280px; margin: 0 auto; padding: 20px 16px 48px; }
    .dash-filter { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 14px; padding: 8px 12px; border-radius: 8px;
      background: #fff; border: 1px solid #e3e6ea; font: 13px system-ui, sans-serif; color: #1e2328; margin-bottom: 14px; }
    .dash-filter .groep { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
    .dash-filter .kop { font-weight: 600; margin-right: 2px; }
    .dash-filter .scheiding { width: 1px; align-self: stretch; background: #e3e6ea; }
    .dash-filter a, .dash-filter button, .dash-filter span.klas { display: inline-block; padding: 3px 11px; border-radius: 999px;
      font: 600 12px system-ui, sans-serif; text-decoration: none; border: 1px solid #0e8a74; background: #fff; color: #0e8a74; cursor: pointer; }
    .dash-filter a:hover, .dash-filter button:hover { background: #e6f4f1; }
    .dash-filter a.nu, .dash-filter button[aria-pressed="true"] { background: #0e8a74; color: #fff; }
    .dash-filter a:focus-visible, .dash-filter button:focus-visible { outline: 2px solid #0e8a74; outline-offset: 2px; }
    .dash-filter span.klas { border-color: #e3e6ea; color: #8a93a0; cursor: help; }
    .dash-filter .melding, .dash-filter .telling { color: #8a93a0; font-weight: 400; }
    .dash-filter .telling { margin-left: auto; }
    .kaarten { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 12px; margin-bottom: 18px; }
    .dash-kaart { background: #fff; border: 1px solid #e1e5eb; border-radius: 10px; padding: 12px 14px; box-shadow: 0 1px 2px rgba(0, 0, 0, .04); }
    .dash-kaart .label { color: #6b7280; font-size: 11px; font-weight: 600; letter-spacing: .04em; text-transform: uppercase; }
    .dash-kaart .waarde { font-size: 26px; font-weight: 700; margin: 4px 0 2px; color: #2e3341; line-height: 1.1; }
    .dash-kaart .sub { color: #6b7280; font-size: 11px; }
    .dash-kaart.opTijd .waarde { color: #1e8a50; } .dash-kaart.teLaat .waarde { color: #c26a10; }
    .dash-kaart.nietIngeleverd .waarde { color: #d0463b; } .dash-kaart.loopt .waarde { color: #5b6b84; }
    .dash-kaart.onbekend .waarde { color: #7c8698; }
    .dash-paneel { background: #fff; border: 1px solid #e1e5eb; border-radius: 10px; padding: 16px; box-shadow: 0 1px 2px rgba(0, 0, 0, .04); margin-bottom: 16px; }
    .dash-paneel h2 { font-size: 15px; margin: 0 0 2px; color: #2e3341; }
    .dash-paneel .paneel-sub { margin: 0 0 12px; color: #6b7280; font-size: 12px; }
    .dash .legenda { display: flex; flex-wrap: wrap; gap: 8px 14px; margin: 0 0 12px; font-size: 11px; color: #4b5563; }
    .dash .legenda-item { display: inline-flex; align-items: center; gap: 5px; }
    .dash .legenda .sw { display: inline-block; width: 11px; height: 11px; border-radius: 3px; }
    .balken { display: flex; flex-direction: column; gap: 10px; }
    .balk-rij { display: grid; grid-template-columns: minmax(150px, 280px) minmax(0, 1fr) 78px; gap: 10px; align-items: center; }
    .balk-naam { min-width: 0; }
    .balk-naam > div { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .balk-naam > div:first-child { font-size: 12px; font-weight: 600; color: #2e3341; }
    .balk-sub { color: #6b7280; font-size: 11px; }
    .balk-spoor { background: #eef1f4; border-radius: 4px; overflow: hidden; height: 22px; }
    .stapel { display: flex; height: 100%; width: 100%; overflow: hidden; border-radius: 4px; }
    .stapel .seg { height: 100%; min-width: 0; }
    .balk-getal { text-align: right; font-size: 11px; color: #6b7280; white-space: nowrap; }
    .balk-getal b { display: block; font-size: 13px; color: #2e3341; }
    .dash-twee { display: grid; grid-template-columns: minmax(0, 1.35fr) minmax(280px, 1fr); gap: 16px; align-items: start; }
    .histogram { display: flex; align-items: flex-end; gap: 8px; padding: 6px 2px 0; }
    .hist-kol { flex: 1 1 0; min-width: 0; display: flex; flex-direction: column; align-items: center; }
    .hist-staaf-wrap { width: 100%; height: 160px; display: flex; align-items: flex-end; justify-content: center; }
    .hist-staaf { position: relative; width: min(48px, 78%); border-radius: 4px 4px 0 0; transition: height .2s; }
    .hist-waarde { position: absolute; left: 50%; bottom: 100%; transform: translateX(-50%); margin-bottom: 3px; font-size: 11px; font-weight: 600; color: #2e3341; }
    .hist-naam { min-height: 30px; padding-top: 6px; font-size: 10px; line-height: 1.15; text-align: center; color: #4b5563; }
    .laat-lijst { list-style: none; margin: 0; padding: 0; max-height: 340px; overflow: auto; }
    .laat-lijst li { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 2px 10px; padding: 7px 0; border-top: 1px solid #eef1f4; font-size: 12px; }
    .laat-lijst li:first-child { border-top: 0; }
    .laat-lijst .wie { font-weight: 600; color: #2e3341; }
    .laat-lijst .dagen { color: #d0463b; font-weight: 600; white-space: nowrap; }
    .laat-lijst .opdracht { grid-column: 1 / -1; color: #4b5563; font-size: 11px; }
    .laat-lijst .data { grid-column: 1 / -1; color: #6b7280; font-size: 11px; }
    .dash .leeg { color: #777; }
    @media (max-width: 860px) {
      .balk-rij { grid-template-columns: minmax(110px, 160px) minmax(0, 1fr) 64px; }
      .dash-twee { grid-template-columns: 1fr; }
    }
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
