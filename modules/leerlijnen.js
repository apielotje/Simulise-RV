/* Leerlijnen bij een beoordeling, op de opdrachtenpagina van een groep (/groups/school/<id>/assignments) en in de lijst
 * met studenten links op het bekijk- en beoordeelscherm (/@gebruiker/assignment/<id>/view|review: .review-group-panel
 * .groups-table > a.item met div.user-status; afgerond = vinkje fa-check, de kleur komt op dat vakje).
 *
 * Simulise kleurt elke afgeronde beoordeling (td[data-status=FINISHED]) groen, ook als niet alle leerlijnen gehaald
 * zijn. Deze module haalt per afgeronde cel de beoordeling per leerlijn op en:
 *   - kleurt de cel naar het deel dat gehaald is: alles groen (zoals Simulise), 80% of meer geelgroen, de helft of meer oranje, minder rood;
 *   - toont bij aanwijzen een eigen venstertje met per leerlijn de fase en het niveau.
 * Gehaald = score 1 of hoger (Op koers, Boven verwachting, Behaald). Een leerlijn van de opdracht zonder beoordeling
 * telt als niet gehaald. Bij een herkansing telt de laatste poging. Een afgeronde cel zonder leerlijnen blijft zoals
 * Simulise hem maakt.
 *
 * Bij een cel die nog niet af is (te beoordelen, mee bezig, te laat; niet bij Niet begonnen) toont aanwijzen welke
 * leerlijnen al beoordeeld zijn, zonder kleur. Die worden bij aanwijzen vers gevraagd (hooguit eens per minuut per cel)
 * en niet bewaard, want daar verandert nog van alles. Een oordeel uit een eerdere poging staat erbij als "vorige poging"
 * en telt niet als al beoordeeld.
 *
 * Bron: dezelfde velden die de app zelf vraagt (assignmentAssignedForUser > aspects en aspectReviewHistory, uit de
 * fragmenten van getUserAssignmentAspects); alleen lezen, nooit claimIfUnclaimed. De lijst van de hele groep
 * (assignedAssignments) geeft aspectReviewHistory leeg terug, dus het is één vraag per cel, vier tegelijk.
 *
 * Onthouden in chrome.storage.local leerlijnenCache = { <id van de beoordeling>: { t, u } }, zodat een volgende keer
 * niet alles opnieuw geladen wordt. Alleen de id en de uitslag (aantal gehaald, en per leerlijn naam, fase, score en
 * niveau): geen namen of gebruikersnamen van studenten. Wat ouder is dan VERS wordt meteen getoond en op de achtergrond
 * ververst (een beoordeling kan worden aangepast); een uitslag "niets beoordeeld" (wit) altijd. Het beoordeelscherm van
 * een afgeronde opdracht vraagt altijd vers en werkt de opslag bij. Na BEWAAR dagen zonder gebruik valt een uitslag weg.
 */
Ext.register({
  id: 'leerlijnen',
  TEGELIJK: 4,
  VERS: 12 * 60 * 60 * 1000,
  BEWAAR: 60 * 24 * 60 * 60 * 1000,
  MAX: 6000,
  VRAAG: `query extLeerlijnen($user: String!, $assignmentAssigned: ID!) {
    assignmentAssigned: assignmentAssignedForUser(user: $user, id: $assignmentAssigned) { id
      attempts { id number }
      aspects { id aspect { id name } }
      aspectReviewHistory { id phase score attempt createdAt scoreName aspect { id name skill { id weights { level title } } } } } }`,

  init(Ext) {
    this.aan = true;
    this.uitslag = new Map();   // id -> Promise<uitslag | null>
    this.rij = [];              // ids die nog gevraagd moeten worden
    this.bezig = 0;
    this.voortgang = { klaar: 0, totaal: 0 };
    this.open = new Map();      // id -> { t, p } voor cellen die nog niet af zijn, alleen in het geheugen
    Ext.root.setAttribute('data-ext-leerlijnen', '');
    this.over = (e) => {
      // In de lijst op het bekijkscherm: leerlijnen alleen bij het gekleurde statusvakje, bij de naam de volledige naam.
      const kaart = e.target.closest?.('.review-group-panel .groups-table > .item .usercard');
      if (kaart) { if (kaart !== this.huidig) this.toonNaam(kaart); return; }
      let td = e.target.closest?.('table.table-group-assignments-overview td[data-status]:not([data-status="NOT_STARTED"]), .review-group-panel .groups-table > .item .user-status');
      if (td?.matches('.user-status')) td = td.closest('.item');
      if (td && td !== this.huidig) this.toon(Ext, td, !this.af(td));
      else if (!td && this.huidig && !e.target.closest?.('#ext-leerlijnen')) this.verberg();
    };
    document.addEventListener('mouseover', this.over);
    this.weg = () => this.verberg();
    document.addEventListener('scroll', this.weg, true);
    this.opslag = {};
    chrome.storage.local.get('leerlijnenCache').then(({ leerlijnenCache: c }) => {
      if (c && typeof c === 'object') this.opslag = c;
    }).catch(() => {}).finally(() => Ext.klaar(() => {
      if (!this.aan) return;
      this.pas(Ext);
      this._stop = Ext.volg(() => this.pas(Ext), 400);
    }));
  },

  /* Afgeronde beoordeling? Groepspagina: data-status FINISHED; lijst op het beoordeelscherm: vinkje in .user-status. */
  af(el) { return el.matches('td') ? el.dataset.status === 'FINISHED' : !!el.querySelector('.user-status .fa-check'); },

  /* Alle afgeronde cellen of rijen op deze pagina. */
  afgerond() {
    return [...document.querySelectorAll('table.table-group-assignments-overview td[data-status="FINISHED"], .review-group-panel .groups-table > .item')]
      .filter((el) => this.af(el));
  },

  /* Gebruiker en id uit de link in de cel: /@gebruiker/assignment/<id>/view of /review. */
  sleutel(td) {
    const a = td.matches('a[href]') ? td : td.querySelector('a[href]');
    // de student die je nu bekijkt staat in de lijst zonder link: dan is het het adres van deze pagina
    const adres = a ? a.href : td.matches('.item.selected') ? location.href : null;
    if (!adres) return null;
    const m = new URL(adres, location.href).pathname.match(/^\/(@[^/]+)\/assignment\/([^/]+)\//);
    return m ? { user: decodeURIComponent(m[1]), id: m[2] } : null;
  },

  /* Zet de kleur op alle afgeronde cellen; vraagt op wat nog niet bekend is. Verandert alleen wat afwijkt. */
  pas(Ext) {
    // Bootstrap-tooltip "Afgerond" op het statusvakje in de lijst weg: ons venstertje toont daar de leerlijnen. Bootstrap
    // leest de tekst bij tonen uit data-original-title; leeg = geen tooltip. Alleen schrijven als er iets staat.
    for (const st of document.querySelectorAll('.review-group-panel .groups-table > .item .user-status[data-original-title], .review-group-panel .groups-table > .item .user-status[title]')) {
      st.removeAttribute('title');
      if (st.getAttribute('data-original-title')) st.setAttribute('data-original-title', '');
      else st.removeAttribute('data-original-title');
    }
    this.kop(Ext);
    this.deadline(Ext);
    for (const td of this.afgerond()) {
      const k = this.sleutel(td);
      if (!k) continue;
      this.haal(Ext, k).then((u) => {
        if (!this.aan) return;
        const w = u ? u.kleur : null;
        if (w ? td.getAttribute('data-ext-ll') !== w : td.hasAttribute('data-ext-ll')) {
          if (w) td.setAttribute('data-ext-ll', w); else td.removeAttribute('data-ext-ll');
        }
      });
    }
  },

  /* Eén uitslag per id: uit de opslag als die er is (te oud: op de achtergrond verversen), anders in de wachtrij met
   * hooguit TEGELIJK vragen tegelijk. */
  haal(Ext, k) {
    if (this.uitslag.has(k.id)) return this.uitslag.get(k.id);
    const o = this.opslag[k.id];
    if (o && typeof o.t === 'number') {
      const u = o.u && Array.isArray(o.u.regels) && !o.u.open ? { ...o.u, ...this.tel(o.u.regels) } : (o.u ?? null);
      const p = Promise.resolve(u);
      this.uitslag.set(k.id, p);
      // Te oud, of "niets beoordeeld" (wit): op de achtergrond vers vragen. Wit wordt nooit uit de opslag vertrouwd: vaak
      // is de opdracht afgerond vóór het beoordelen van de leerlijnen (bijv. eerst Afronden, dan in het web), en dan
      // bleef de cel tot 12 uur wit terwijl er al een oordeel was.
      if (Date.now() - o.t > this.VERS || u?.kleur === 'geen') { this.rij.push({ k, stil: true }); this.voortgang.totaal++; this.volgende(Ext); }
      return p;
    }
    const p = new Promise((klaar) => { this.rij.push({ k, klaar }); this.voortgang.totaal++; this.volgende(Ext); });
    this.uitslag.set(k.id, p);
    return p;
  },

  /* Schrijft de opslag weg, hooguit eens per seconde. Gooit oude uitslagen weg en houdt er hooguit MAX. */
  bewaar() {
    clearTimeout(this._bewaar);
    this._bewaar = setTimeout(() => {
      const nu = Date.now();
      const rijen = Object.entries(this.opslag).filter(([, o]) => nu - (o?.t || 0) < this.BEWAAR)
        .sort((a, b) => b[1].t - a[1].t).slice(0, this.MAX);
      this.opslag = Object.fromEntries(rijen);
      chrome.storage.local.set({ leerlijnenCache: this.opslag }).catch(() => {});
    }, 1000);
  },

  volgende(Ext) {
    while (this.aan && this.bezig < this.TEGELIJK && this.rij.length) {
      const { k, klaar, stil } = this.rij.shift();
      this.bezig++;
      this.meld();
      const mislukt = () => { if (!stil) { this.uitslag.delete(k.id); klaar(null); } };   // later opnieuw proberen mag
      Ext.gql('extLeerlijnen', this.VRAAG, { user: k.user, assignmentAssigned: k.id })
        .then((r) => {
          const d = r.data?.assignmentAssigned;
          if (!d || !this.aan) return mislukt();
          const u = this.reken(d);
          this.opslag[k.id] = { t: Date.now(), u };
          this.bewaar();
          if (stil) { this.uitslag.set(k.id, Promise.resolve(u)); this.pas(Ext); } else klaar(u);
        })
        .catch(mislukt)
        .finally(() => { this.bezig--; this.voortgang.klaar++; this.meld(); this.volgende(Ext); });
    }
  },

  /* Van het antwoord naar { gehaald, totaal, kleur, regels }. null als er geen leerlijnen zijn. */
  /* Voor een cel die nog niet af is: vers vragen, hooguit eens per minuut, niet bewaren. */
  haalOpen(Ext, k) {
    const o = this.open.get(k.id);
    if (o && Date.now() - o.t < 60000) return o.p;
    const p = Ext.gql('extLeerlijnen', this.VRAAG, { user: k.user, assignmentAssigned: k.id })
      .then((r) => this.reken(r.data?.assignmentAssigned, true)).catch(() => null);
    this.open.set(k.id, { t: Date.now(), p });
    return p;
  },

  reken(d, open = false) {
    if (!d) return null;
    const nu = Math.max(0, ...(d.attempts || []).map((a) => Number(a.number) || 0));
    const hist = d.aspectReviewHistory || [];
    const laatste = new Map();
    for (const h of hist) {
      const id = h.aspect?.id;
      if (!id) continue;
      const oud = laatste.get(id);
      const later = !oud || (h.attempt ?? 0) > (oud.attempt ?? 0)
        || ((h.attempt ?? 0) === (oud.attempt ?? 0) && String(h.createdAt || '') > String(oud.createdAt || ''));
      if (later) laatste.set(id, h);
    }
    const lijnen = new Map();
    for (const a of d.aspects || []) if (a.aspect?.id) lijnen.set(a.aspect.id, a.aspect.name);
    for (const [id, h] of laatste) if (!lijnen.has(id)) lijnen.set(id, h.aspect.name);
    if (!lijnen.size) return null;   // wel gekoppeld maar (nog) geen oordeel: toch tonen, alles grijs
    const regels = [...lijnen].map(([id, naam]) => {
      const h = laatste.get(id);
      const score = h ? Number(h.score) : -1;
      const oud = !!(open && h && nu && (h.attempt ?? nu) < nu);
      return { id, naam: String(naam || '').slice(0, 80), fase: h?.phase ?? null, tijd: h ? String(h.createdAt || '') : '', score, oud,
        niveau: h ? String(h.scoreName || '') + (oud ? ' (vorige poging)' : '') : (open ? 'Nog niet beoordeeld' : 'Niet beoordeeld'),
        gehaald: score >= 1 };
    }).sort((a, b) => a.naam.localeCompare(b.naam, 'nl', { numeric: true }));
    if (open) return { open: true, beoordeeld: regels.filter((r) => r.score >= 0 && !r.oud).length, totaal: regels.length, regels };
    return { ...this.tel(regels), regels };
  },

  /* Gehaald van het aantal beoordeelde leerlijnen: "Niet beoordeeld" (score -1 of geen oordeel) telt niet mee. */
  tel(regels) {
    const beoordeeld = regels.filter((r) => r.score >= 0);
    const gehaald = beoordeeld.filter((r) => r.gehaald).length;
    const totaal = beoordeeld.length;
    const deel = totaal ? gehaald / totaal : 0;
    return { gehaald, totaal, kleur: !totaal ? (regels.length ? 'geen' : null) : deel === 1 ? 'vol' : deel >= 0.8 ? 'bijna' : deel >= 0.5 ? 'deels' : 'weinig' };
  },

  vak() {
    if (this._vak?.host.isConnected) return this._vak;
    this._vak = Ext.eigenVak('ext-leerlijnen', `
      :host { all: initial; position: fixed; z-index: 2147483000; pointer-events: none; }
      .kaart { font: 12px/1.4 -apple-system, "Segoe UI", Roboto, sans-serif; color: #2e3341; background: #fff;
        border: 1px solid #dfe3ea; border-radius: 6px; box-shadow: 0 4px 16px rgba(0,0,0,.14); padding: 8px 10px; min-width: 220px; max-width: 340px; }
      .kop { font-weight: 600; margin-bottom: 6px; display: flex; justify-content: space-between; gap: 12px; }
      .pct { font-weight: 600; padding: 0 6px; border-radius: 9px; color: #fff; }
      .vol .pct { background: #3c9a5f; } .bijna .pct { background: #a5ab2a; } .deels .pct { background: #e8891c; } .weinig .pct { background: #d0463b; }
      .regel { display: grid; grid-template-columns: 10px 1fr auto; gap: 7px; align-items: center; padding: 2px 0; }
      .stip { width: 9px; height: 9px; border-radius: 50%; background: #c3c8d2; }
      .s0 .stip { background: #d0463b; } .s1 .stip { background: #3c9a5f; } .s2 .stip { background: #1f6b3d; }
      .niveau { color: #6b7280; white-space: nowrap; }
      .stil { color: #6b7280; }
      .oud .stip { opacity: .35; }
      .kaart.naam { min-width: 0; font-weight: 600; padding: 5px 10px; }`);
    return this._vak;
  },

  async toon(Ext, td, open = false) {
    this.huidig = td;
    const k = this.sleutel(td);
    if (!k) return;
    const { host, shadow } = this.vak();
    const zet = (html) => {
      shadow.querySelector('.kaart')?.remove();
      const div = document.createElement('div');
      div.innerHTML = html;
      shadow.append(div.firstElementChild);
      host.style.display = '';
      const r = td.getBoundingClientRect(), b = host.getBoundingClientRect();
      let x = r.right + 8, y = r.top;
      if (x + b.width > innerWidth - 8) x = r.left - b.width - 8;
      if (y + b.height > innerHeight - 8) y = innerHeight - b.height - 8;
      host.style.left = `${Math.max(8, x)}px`;
      host.style.top = `${Math.max(8, y)}px`;
    };
    const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
    zet('<div class="kaart"><span class="stil">Leerlijnen ophalen…</span></div>');
    const u = await (open ? this.haalOpen(Ext, k) : this.haal(Ext, k));
    if (this.huidig !== td || !this.aan) return;
    if (!u) { zet(`<div class="kaart"><span class="stil">Geen leerlijnen bij deze ${open ? 'opdracht' : 'beoordeling'}</span></div>`); return; }
    const kop = u.open
      ? `<div class="kop"><span>${u.beoordeeld} van ${u.totaal} leerlijnen al beoordeeld</span></div>`
      : !u.totaal ? `<div class="kop"><span>${u.regels.length} ${u.regels.length === 1 ? 'leerlijn' : 'leerlijnen'}, geen beoordeeld</span></div>`
        : `<div class="kop"><span>${u.gehaald} van ${u.totaal} leerlijnen gehaald</span><span class="pct">${Math.round((u.gehaald / u.totaal) * 100)}%</span></div>`;
    zet(`<div class="kaart ${u.open ? 'open' : u.kleur}">${kop}`
      + u.regels.map((r) => `<div class="regel s${r.score < 0 ? 'x' : Math.min(r.score, 2)}${r.oud ? ' oud' : ''}"><span class="stip"></span>`
        + `<span>${esc(r.naam)}${r.fase != null ? ` <span class="niveau">· fase ${esc(r.fase)}</span>` : ''}</span>`
        + `<span class="niveau">${esc(r.niveau)}</span></div>`).join('')
      + '</div>');
  },

  /* Volledige naam bij de (ingekorte) naam in de lijst op het bekijkscherm. */
  toonNaam(kaart) {
    this.huidig = kaart;
    const naam = (kaart.querySelector('.user-name')?.textContent || '').replace(/\s+/g, ' ').trim();
    if (!naam) return this.verberg();
    const { host, shadow } = this.vak();
    shadow.querySelector('.kaart')?.remove();
    const div = document.createElement('div');
    div.className = 'kaart naam';
    div.textContent = naam;
    shadow.append(div);
    host.style.display = '';
    const r = kaart.getBoundingClientRect();
    host.style.left = `${Math.round(r.right + 8)}px`;
    host.style.top = `${Math.round(r.top)}px`;
  },

  /* Toast onderin met de voortgang van het ophalen; verdwijnt even nadat alles binnen is. */
  meld() {
    const { klaar, totaal } = this.voortgang;
    if (!this.aan || !totaal) return;
    if (!this._toast?.host.isConnected) {
      this._toast = Ext.eigenVak('ext-leerlijnen-toast', `
        :host { all: initial; position: fixed; left: 50%; bottom: 18px; transform: translateX(-50%); z-index: 2147482000;
          pointer-events: none; transition: opacity .4s; }
        .t { font: 12px/1.3 -apple-system, "Segoe UI", Roboto, sans-serif; color: #fff; background: #2e3341; border-radius: 8px;
          box-shadow: 0 4px 16px rgba(0,0,0,.2); padding: 8px 12px; min-width: 210px; }
        .balk { height: 4px; border-radius: 2px; background: rgba(255,255,255,.2); margin-top: 6px; overflow: hidden; }
        .vul { height: 100%; background: #4cc38a; width: 0; transition: width .2s; }`);
      const t = document.createElement('div');
      t.className = 't';
      t.innerHTML = '<span class="tekst"></span><div class="balk"><div class="vul"></div></div>';
      this._toast.shadow.append(t);
    }
    const { host, shadow } = this._toast;
    const tekst = klaar >= totaal ? `Leerlijnen bijgewerkt (${totaal})` : `Leerlijnen ophalen… ${klaar} van ${totaal}`;
    const t = shadow.querySelector('.tekst');
    if (t.textContent !== tekst) t.textContent = tekst;
    shadow.querySelector('.vul').style.width = `${Math.round((klaar / totaal) * 100)}%`;
    host.style.opacity = '1';
    clearTimeout(this._toastWeg);
    if (klaar >= totaal) {
      this._toastWeg = setTimeout(() => {
        host.style.opacity = '0';
        this.voortgang = { klaar: 0, totaal: 0 };
      }, 1500);
    }
  },

  verberg() {
    this.huidig = null;
    if (this._vak) this._vak.host.style.display = 'none';
  },

  /* Deadline als pilletje bij de labels in de kop van het bekijk- en beoordeelscherm (op de plek van "Meer instellingen
   * bekijken", dat compact verbergt). Erachter: "op tijd" of "te laat" uit het moment van inleveren (deliveredAt) tegen
   * de deadline (endDate); niet ingeleverd en deadline voorbij: "niet ingeleverd". Niet isLate van Simulise: dat is al
   * waar zodra de deadline voorbij is, ook bij wie op tijd inleverde. Per id één keer gevraagd, alleen in het geheugen. */
  async deadline(Ext) {
    const m = location.pathname.match(/^\/(@[^/]+)\/assignment\/([^/]+)\/(view|review)/);
    const rij = document.querySelector('.width-filling-header .assignment-details > .d-flex');
    if (!m || !rij) return;
    const id = m[2];
    const oud = rij.querySelector(':scope > #ext-deadline');
    if (oud && oud.dataset.id === id) return;
    this.deadlines ||= new Map();
    if (!this.deadlines.has(id)) {
      this.deadlines.set(id, Ext.gql('extDeadline', `query extDeadline($user: String!, $assignmentAssigned: ID!) {
        assignmentAssigned: assignmentAssignedForUser(user: $user, id: $assignmentAssigned) { id endDate deliveredAt } }`,
      { user: decodeURIComponent(m[1]), assignmentAssigned: id }).then((x) => x.data?.assignmentAssigned || null));
    }
    const d = await this.deadlines.get(id);
    if (!d) { this.deadlines.delete(id); return; }
    if (!this.aan || !location.pathname.includes(id) || rij.querySelector(':scope > #ext-deadline')?.dataset.id === id) return;
    rij.querySelector(':scope > #ext-deadline')?.remove();
    const pil = document.createElement('span');
    pil.id = 'ext-deadline';
    pil.dataset.id = id;
    const t = d.endDate ? new Date(d.endDate) : null;
    const twee = (n) => String(n).padStart(2, '0');
    pil.textContent = t && !isNaN(t) ? `Deadline ${t.getDate()}-${t.getMonth() + 1}-${t.getFullYear()} ${twee(t.getHours())}:${twee(t.getMinutes())}` : 'Geen deadline';
    const ingeleverd = d.deliveredAt ? new Date(d.deliveredAt) : null;
    const soort = !t || isNaN(t) ? null
      : ingeleverd && !isNaN(ingeleverd) ? (ingeleverd > t ? ['te laat', 'laat'] : ['op tijd', 'optijd'])
        : t < new Date() ? ['niet ingeleverd', 'laat'] : null;
    if (soort) {
      const b = document.createElement('b');
      b.textContent = soort[0];
      b.className = soort[1];
      pil.append(b);
    }
    rij.append(pil);
  },

  /* Stap op de leerlijnpagina uit het modulenummer in de titel (wens gebruiker): M01/M02 = stap 1, M03/M04 = 2, ...
   * M09/M10 = 5. "RV26-M02-Kunstkamer" en "RV2-M7" tellen, "Module 1 Nederlands" niet. Null als er geen M1-M10 in staat. */
  stap(titel) {
    const m = String(titel || '').match(/(?:^|[^a-z0-9])m\s*0*(\d{1,2})(?![0-9])/i);
    const n = m ? Number(m[1]) : 0;
    return n >= 1 && n <= 10 ? Math.ceil(n / 2) : null;
  },

  /* Scorekaart in de kop van het bekijk- en beoordeelscherm (.width-filling-header .assignment-details): de student van
   * deze pagina, met een ring met het percentage en per leerlijn een blokje (gehaald groen, niet gehaald rood, nog niet
   * beoordeeld grijs). Afgerond (vinkje bij de huidige student in de lijst): uit de opslag; anders vers. */
  async kop(Ext) {
    const m = location.pathname.match(/^\/(@[^/]+)\/assignment\/([^/]+)\/(view|review)/);
    const plek = document.querySelector('.width-filling-header .assignment-details');
    if (!m || !plek) return;
    const k = { user: decodeURIComponent(m[1]), id: m[2] };
    const nu = document.querySelector('.review-group-panel .groups-table > .item.selected');
    const open = nu ? !nu.querySelector('.user-status .fa-check') : false;
    let host = plek.querySelector(':scope > #ext-ll-kop');
    if (host && host.dataset.id === k.id && host.dataset.open === String(open)) return;
    if (this._kopBezig === k.id + open) return;
    this._kopBezig = k.id + open;
    let u = await (open ? this.haalOpen(Ext, k) : this.haal(Ext, k));
    // Afgerond: de kop is één vraag, dus altijd vers vragen (een oordeel kan na het afronden zijn gegeven, aangepast of
    // teruggetrokken). Dat werkt ook de opslag bij, zodat de cel op de opdrachtenpagina meteen klopt. Lukt het niet,
    // dan blijft de uitslag uit de opslag staan.
    if (!open) {
      const d = await Ext.gql('extLeerlijnen', this.VRAAG, { user: k.user, assignmentAssigned: k.id }).then((r) => r.data?.assignmentAssigned).catch(() => null);
      if (d) {
        u = this.reken(d);
        this.opslag[k.id] = { t: Date.now(), u };
        this.uitslag?.set(k.id, Promise.resolve(u));
        this.bewaar();
      }
    }
    this._kopBezig = null;
    if (!this.aan || !location.pathname.includes(k.id)) return;
    host = plek.querySelector(':scope > #ext-ll-kop');
    if (!host) {
      host = document.createElement('div');
      host.id = 'ext-ll-kop';
      host.attachShadow({ mode: 'open' });
      plek.append(host);
    }
    host.dataset.id = k.id;
    host.dataset.open = String(open);
    const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
    const stap = this.stap(plek.querySelector('h1')?.textContent);
    let html;
    if (!u) html = '<div class="kaart"><span class="leeg">Geen leerlijnen bij deze opdracht</span></div>';
    else {
      const telt = u.open ? u.beoordeeld : u.gehaald;
      const niets = !u.open && !u.totaal;   // afgerond, maar alles "Niet beoordeeld": grijs, geen percentage
      const pct = u.totaal ? Math.round((telt / u.totaal) * 100) : 0;
      const kleur = niets ? '#9aa1ad' : u.open ? '#2f6fde' : pct === 100 ? '#3c9a5f' : pct >= 80 ? '#a5ab2a' : pct >= 50 ? '#e8891c' : '#d0463b';
      const titel = niets ? `${u.regels.length} ${u.regels.length === 1 ? 'leerlijn' : 'leerlijnen'}, geen beoordeeld`
        : `${telt} van ${u.totaal} leerlijnen ${u.open ? 'al beoordeeld' : 'gehaald'}`;
      html = `<div class="kaart"><div class="ring" style="--p:${niets ? 0 : pct};--k:${kleur}"><b>${niets ? '–' : `${pct}%`}</b></div>`
        + `<div class="rechts"><div class="titel">${titel}</div><div class="lijnen">`
        + u.regels.map((g) => {
          const soort = g.score < 0 || g.oud ? 'grijs' : g.gehaald ? (g.score >= 2 ? 'top' : 'goed') : 'mis';
          const teken = soort === 'grijs' ? '–' : g.gehaald ? '✓' : '✗';
          // Link naar de leerlijnpagina van de student (oordelen per stap, daar is een oordeel aan te passen of terug te trekken).
          const fase = stap ?? g.fase ?? u.regels.find((r) => r.fase != null)?.fase ?? 1;
          const href = g.id ? `/${encodeURIComponent(k.user).replace('%40', '@')}/education/aspect/${encodeURIComponent(g.id)}/phase/${encodeURIComponent(fase)}` : '';
          return href
            ? `<a class="lijn ${soort}" href="${esc(href)}" target="_blank" rel="noopener" title="${esc(g.niveau)} · klik om deze leerlijn aan te passen (nieuw tabblad)"><i>${teken}</i>${esc(g.naam)}<b class="pijl">↗</b></a>`
            : `<span class="lijn ${soort}" title="${esc(g.niveau)}"><i>${teken}</i>${esc(g.naam)}</span>`;
        }).join('') + '</div></div></div>';
    }
    host.shadowRoot.innerHTML = `<style>
      :host { all: initial; display: block; position: relative; z-index: 5; pointer-events: auto; }
      .kaart { display: flex; align-items: center; gap: 16px; font: 12px/1.3 -apple-system, "Segoe UI", Roboto, sans-serif; color: #fff;
        background: rgba(255,255,255,.08); border: 1px solid rgba(255,255,255,.16); backdrop-filter: blur(6px); border-radius: 10px;
        padding: 10px 14px; width: max-content; max-width: 100%; }
      .ring { flex: none; width: 66px; height: 66px; border-radius: 50%; display: grid; place-items: center;
        background: radial-gradient(closest-side, #1c2230 78%, transparent 80%), conic-gradient(var(--k) calc(var(--p) * 1%), rgba(255,255,255,.18) 0); }
      .ring b { font-size: 17px; color: var(--k); }
      .titel { font-weight: 600; font-size: 14px; margin-bottom: 7px; }
      .lijnen { display: flex; flex-wrap: wrap; gap: 5px; }
      .lijn { display: inline-flex; align-items: center; gap: 5px; padding: 4px 10px 4px 5px; border-radius: 12px; font-weight: 600; }
      .lijn i { font-style: normal; width: 16px; height: 16px; border-radius: 50%; display: grid; place-items: center; color: #fff; font-size: 10px; }
      .lijn small { font-weight: 400; opacity: .85; }
      a.lijn { text-decoration: none; cursor: pointer; box-shadow: 0 0 0 1px rgba(255,255,255,.22); transition: filter .12s, box-shadow .12s; }
      a.lijn * { cursor: pointer; }
      a.lijn:hover { filter: brightness(1.25); box-shadow: 0 0 0 1px rgba(255,255,255,.7); }
      .pijl { font-weight: 400; font-size: 10px; opacity: 0; margin-left: -2px; transition: opacity .12s; }
      a.lijn:hover .pijl { opacity: .9; }
      .goed { background: rgba(60,154,95,.28); color: #c9f0d6; } .goed i { background: #3c9a5f; }
      .top { background: rgba(60,154,95,.45); color: #e6fff0; } .top i { background: #1f6b3d; }
      .mis { background: rgba(208,70,59,.28); color: #ffd4cf; } .mis i { background: #d0463b; }
      .grijs { background: rgba(255,255,255,.12); color: #d5d9e0; } .grijs i { background: #9aa1ad; }
      .leeg { color: rgba(255,255,255,.7); }</style>${html}`;
  },

  destroy(Ext) {
    document.getElementById('ext-ll-kop')?.remove();
    document.getElementById('ext-deadline')?.remove();
    this.deadlines = new Map();
    this.aan = false;
    this._stop?.();
    clearTimeout(this._bewaar);
    if (this.opslag && Object.keys(this.opslag).length) chrome.storage.local.set({ leerlijnenCache: this.opslag }).catch(() => {});
    document.removeEventListener('mouseover', this.over);
    document.removeEventListener('scroll', this.weg, true);
    this._vak?.host.remove();
    clearTimeout(this._toastWeg);
    this._toast?.host.remove();
    this._toast = null;
    this._vak = null;
    this.huidig = null;
    this.rij = [];
    this.uitslag = new Map();
    this.open = new Map();
    Ext.root.removeAttribute('data-ext-leerlijnen');
    document.querySelectorAll('[data-ext-ll]').forEach((td) => td.removeAttribute('data-ext-ll'));
  },
});
