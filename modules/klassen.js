/* Klassen op de startpagina: een balk met knoppen naar de opdrachten van je klassen (RV1A, RV1B, ...).
 * Elke knop gaat naar /groups/school/<id>/assignments?filters= van die klas.
 *
 * De id's staan niet vast in de code: de module zoekt de klassen op naam op tussen je eigen groepen in Simulise
 * (dezelfde vraag als de app, viewer.groupsByType met only SCHOOL_GROUP). Gearchiveerde groepen (eerdere schooljaren,
 * vaak met dezelfde naam) vallen weg. Zo blijft het werken als een klas een nieuw schooljaar een nieuwe id krijgt.
 * Onthouden in chrome.storage.local klassenCache = { tijd, lijst: [{ id, naam }] }: alleen klasnamen, 6 uur houdbaar.
 *
 * De startpagina herkennen: Simulise heeft er geen eigen adres voor (een profiel van een student staat ook onder
 * /@naam). Daarom: de tegels (.s-card) staan in beeld, en het menu-item Start (li[data-page="dashboard"]) is actief,
 * of het adres is "/", of er staat een tegel met een link naar Beoordelen (/assignments/assigned; alleen op de
 * startpagina van een docent, niet op het profiel van een student). De balk komt boven het blok met tegels; de tegels zelf staan absoluut (Masonry), daar
 * komt niets tussen.
 */
Ext.register({
  id: 'klassen',
  KLASSEN: ['RV1A', 'RV1B', 'RV2A', 'RV2B', 'RV3A', 'RV4A'],   // pas deze lijst aan voor andere klassen
  HOUDBAAR: 6 * 60 * 60 * 1000,
  VRAAG: `query extKlassen($page: Int, $perPage: Int!, $filters: [String!]!, $only: GroupType!) {
    viewer { id groupsByType(page: $page, first: $perPage, filters: $filters, only: $only) {
      data { __typename ... on SchoolGroup { id name isArchived } } paginatorInfo { hasMorePages } } } }`,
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
    let groepen;
    try { groepen = await this.groepen(); }
    catch (e) { balk.querySelector('.melding').textContent = `Klassen niet geladen: ${e.message}`; return; }
    balk.querySelector('.melding').remove();
    for (const code of this.KLASSEN) {
      const g = this.zoek(groepen, code);
      if (g) {
        const a = document.createElement('a');
        a.href = `/groups/school/${encodeURIComponent(g.id)}/assignments?filters=`;
        a.textContent = code;
        a.title = `Opdrachten van ${g.naam}`;
        balk.append(a);
      } else {
        const s = document.createElement('span');
        s.className = 'klas';
        s.textContent = code;
        s.title = `${code} staat niet tussen je groepen in Simulise (of is gearchiveerd)`;
        balk.append(s);
      }
    }
  },

  /* De groep bij een klascode: eerst een precies gelijke naam, anders een naam waar de code als los woord in staat. */
  zoek(groepen, code) {
    const c = code.toLowerCase();
    const los = new RegExp(`(^|[^a-z0-9])${c}([^a-z0-9]|$)`, 'i');
    return groepen.find((g) => g.naam.toLowerCase() === c) || groepen.find((g) => los.test(g.naam));
  },

  /* Je huidige groepen (niet gearchiveerd), uit de cache of van Simulise. */
  async groepen() {
    const { klassenCache: c } = await chrome.storage.local.get('klassenCache');
    if (c?.lijst?.length && Date.now() - c.tijd < this.HOUDBAAR) return c.lijst;
    const lijst = [];
    for (let page = 1; page <= 5; page++) {
      const r = await this.Ext.gql('extKlassen', this.VRAAG, { page, perPage: 50, filters: [], only: 'SCHOOL_GROUP' });
      const g = r.data?.viewer?.groupsByType;
      if (!g) throw new Error(r.errors?.[0] || 'geen antwoord van Simulise');
      for (const x of g.data || []) if (x?.id && x.name && !x.isArchived) lijst.push({ id: String(x.id), naam: String(x.name).slice(0, 60) });
      if (!g.paginatorInfo?.hasMorePages) break;
    }
    await chrome.storage.local.set({ klassenCache: { tijd: Date.now(), lijst } });
    return lijst;
  },

  destroy() {
    this.aan = false;
    this._stop?.();
    document.getElementById('ext-klassen')?.remove();
  },
});
