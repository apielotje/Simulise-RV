/* Je klassen (RV1A, RV1B, ...) met hun id in Simulise. Gedeeld door de modules klassen (startpagina) en filterbalk.
 *
 * De id's staan niet vast in de code: we zoeken de klassen op naam op tussen je eigen groepen in Simulise
 * (dezelfde vraag als de app, viewer.groupsByType met only SCHOOL_GROUP). Gearchiveerde groepen (eerdere schooljaren,
 * vaak met dezelfde naam) vallen weg. Zo blijft het werken als een klas een nieuw schooljaar een nieuwe id krijgt.
 * Welke klassen getoond worden: standaard KLASSEN, of de selectie in chrome.storage.sync klassenKeuze (namen van
 * groepen, gekozen via het tandwiel op de klassenbalk). Onthouden in chrome.storage.local klassenCache = { tijd, lijst:
 * [{ id, naam }] }: alleen klasnamen, 6 uur houdbaar.
 */
globalThis.ExtKlassen = {
  KLASSEN: ['RV1A', 'RV1B', 'RV2A', 'RV2B', 'RV3A', 'RV4A'],   // standaard als er nog geen keuze is
  SLEUTEL: 'klassenKeuze',
  HOUDBAAR: 6 * 60 * 60 * 1000,
  VRAAG: `query extKlassen($page: Int, $perPage: Int!, $filters: [String!]!, $only: GroupType!) {
    viewer { id groupsByType(page: $page, first: $perPage, filters: $filters, only: $only) {
      data { __typename ... on SchoolGroup { id name isArchived } } paginatorInfo { hasMorePages } } } }`,

  /* Gekozen groepsnamen uit chrome.storage.sync, of null als er nog geen keuze is gemaakt. */
  async keuze() {
    try {
      const o = await chrome.storage.sync.get(this.SLEUTEL);
      const k = o?.[this.SLEUTEL];
      return Array.isArray(k) ? k.filter((x) => typeof x === 'string' && x).map((x) => x.slice(0, 60)) : null;
    } catch { return null; }
  },

  /* Korte naam voor de knop: "rv2b 2026-2027" -> "RV2B"; anders de naam zelf. */
  kort(naam) {
    const n = String(naam || '').trim();
    const eerste = n.split(/\s+/)[0];
    return /^[a-z]{1,6}\d+[a-z]?$/i.test(eerste) ? eerste.toUpperCase() : n;
  },

  /* Per klas { code, id, naam }, of { code } als je die klas niet (meer) hebt. Gooit een fout als Simulise
   * niet antwoordt. */
  async lijst(Ext) {
    const keuze = await this.keuze();
    const groepen = await this.groepen(Ext);
    if (keuze) return keuze.map((naam) => {
      const g = groepen.find((x) => x.naam === naam) || this.zoek(groepen, naam);
      const code = this.kort(naam);
      return g ? { code, id: g.id, naam: g.naam } : { code };
    });
    return this.KLASSEN.map((code) => {
      const g = this.zoek(groepen, code);
      return g ? { code, id: g.id, naam: g.naam } : { code };
    });
  },

  /* Het adres van de opdrachtenpagina van een klas. */
  adres(id) { return `/groups/school/${encodeURIComponent(id)}/assignments?filters=`; },

  /* De groep bij een klascode: eerst een precies gelijke naam, anders een naam waar de code als los woord in staat. */
  zoek(groepen, code) {
    const c = code.toLowerCase();
    const los = new RegExp(`(^|[^a-z0-9])${c}([^a-z0-9]|$)`, 'i');
    return groepen.find((g) => g.naam.toLowerCase() === c) || groepen.find((g) => los.test(g.naam));
  },

  /* Je huidige groepen (niet gearchiveerd), uit de cache of van Simulise. Eén vraag tegelijk, ook als twee modules
   * tegelijk vragen. */
  groepen(Ext) {
    this._bezig ||= this._haal(Ext).finally(() => { this._bezig = null; });
    return this._bezig;
  },

  async _haal(Ext) {
    const { klassenCache: c } = await chrome.storage.local.get('klassenCache');
    if (c?.lijst?.length && Date.now() - c.tijd < this.HOUDBAAR) return c.lijst;
    const lijst = [];
    for (let page = 1; page <= 5; page++) {
      const r = await Ext.gql('extKlassen', this.VRAAG, { page, perPage: 50, filters: [], only: 'SCHOOL_GROUP' });
      const g = r.data?.viewer?.groupsByType;
      if (!g) throw new Error(r.errors?.[0] || 'geen antwoord van Simulise');
      for (const x of g.data || []) if (x?.id && x.name && !x.isArchived) lijst.push({ id: String(x.id), naam: String(x.name).slice(0, 60) });
      if (!g.paginatorInfo?.hasMorePages) break;
    }
    await chrome.storage.local.set({ klassenCache: { tijd: Date.now(), lijst } });
    return lijst;
  },
};
