/* Portfolio-items op de studentpagina (/@gebruiker, dashboard): Simulise zet bij het Portfolio-paneel de titel en het
 * icoon als link zonder href (de app gebruikt item.author.permalink, maar die zit niet in de vraag). Deze module
 * haalt met dezelfde vraag als de app (dashboardTilePortfolioItems) het permalink van elk item op en zet dat als href
 * op het icoon en de titel. Alleen lezen; niets wordt bewaard. */
Ext.register({
  id: 'portfoliolinks',
  VRAAG: `query dashboardTilePortfolioItems($id: String!, $orderBy: PortfolioItemsOrder!) {
    dashboard: user(id: $id) {
        id
        posts: portfolioItems(first: 5, type: POST, orderBy: $orderBy) {
            data {
                id
                icon
                title
                author {
                    id
                    name
                }
                permalink
                updatedAt
            }
            paginatorInfo {
                total
            }
        }
        pages: portfolioItems(first: 5, type: PAGE, orderBy: $orderBy) {
            data {
                id
                icon
                title
                author {
                    id
                    name
                }
                permalink
                updatedAt
            }
            paginatorInfo {
                total
            }
        }
        canViewPortfolio {
            denied
        }
        portfolioPermalink
    }
}`,

  init(Ext) {
    this.aan = true;
    this.Ext = Ext;
    this.items = new Map();     // id -> [item]
    this.bezig = new Map();     // id -> Promise
    this.fout = new Map();      // id -> tijd
    Ext.klaar(() => {
      if (!this.aan) return;
      this.pas();
      this._stop = Ext.volg(() => this.pas(), 300);
    });
  },

  destroy() {
    this.aan = false;
    this._stop?.();
    this.items.clear();
    this.bezig.clear();
    this.fout.clear();
    document.querySelectorAll('[data-ext-pf], [data-ext-pf-href]').forEach((el) => {
      if (el.hasAttribute('data-ext-pf-href')) {
        const oud = el.getAttribute('data-ext-pf-href');
        if (oud) el.setAttribute('href', oud); else el.removeAttribute('href');
        el.removeAttribute('data-ext-pf-href');
      }
      el.removeAttribute('data-ext-pf');
    });
  },

  panel() {
    return [...document.querySelectorAll('.panel')].find((p) =>
      p.querySelector('.panel-heading i.fa-briefcase') && p.querySelector('table.table-striped-inverse'));
  },

  profielId(panel) {
    const a = panel.querySelector('.panel-heading a[href]');
    if (!a) return null;
    try {
      const m = new URL(a.href, location.href).pathname.match(/^\/(@[^/]+)/);
      return m ? decodeURIComponent(m[1]) : null;
    } catch { return null; }
  },

  async haal(id) {
    if (this.items.has(id)) return this.items.get(id);
    if (this.bezig.has(id)) return this.bezig.get(id);
    const fout = this.fout.get(id);
    if (fout && Date.now() - fout < 60000) return null;
    const p = this.Ext.gql('dashboardTilePortfolioItems', this.VRAAG, {
      id,
      orderBy: { field: 'UPDATED_AT', direction: 'DESC' },
    }).then((r) => {
      const d = r?.data?.dashboard;
      if (!d) throw new Error(r?.errors?.[0] || 'geen antwoord');
      const lijst = [...(d.pages?.data || []), ...(d.posts?.data || [])]
        .sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')))
        .slice(0, 5);
      this.items.set(id, lijst);
      return lijst;
    }).catch(() => {
      this.fout.set(id, Date.now());
      return null;
    }).finally(() => { this.bezig.delete(id); });
    this.bezig.set(id, p);
    return p;
  },

  pas() {
    const panel = this.panel();
    if (!panel) return;
    const id = this.profielId(panel);
    if (!id) return;
    const rijen = [...panel.querySelectorAll('table tr')];
    if (!rijen.length) return;
    const klaar = (items) => {
      if (!this.aan || !items?.length) return;
      const gebruikt = new Set();
      rijen.forEach((tr, i) => {
        const aTitel = tr.querySelector('td:nth-child(2) > a');
        const titel = (aTitel?.textContent || '').trim();
        let item = items[i] && items[i].title === titel ? items[i] : null;
        if (!item) item = items.find((x) => x.title === titel && !gebruikt.has(x.id));
        if (!item?.permalink) return;
        gebruikt.add(item.id);
        const koppen = [tr.querySelector('.thumb-bl.avatar > a'), aTitel];
        for (const a of koppen) {
          if (a && a.getAttribute('href') !== item.permalink) {
            if (!a.hasAttribute('data-ext-pf-href')) a.setAttribute('data-ext-pf-href', a.getAttribute('href') || '');
            a.setAttribute('href', item.permalink);
            a.dataset.extPf = '';
          }
        }
        if (tr.getAttribute('data-ext-pf') !== item.id) tr.dataset.extPf = item.id;
      });
    };
    if (this.items.has(id)) { klaar(this.items.get(id)); return; }
    // Alleen vragen als er nog een link zonder href staat.
    const mist = rijen.some((tr) => {
      const aTitel = tr.querySelector('td:nth-child(2) > a');
      return aTitel && !aTitel.getAttribute('href');
    });
    if (!mist) return;
    this.haal(id).then((items) => {
      if (this.aan && items) {
        const nu = this.panel();
        if (nu && this.profielId(nu) === id) klaar(items);
      }
    });
  },
});
