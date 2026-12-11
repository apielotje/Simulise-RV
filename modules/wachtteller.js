/* Voorbeeld 2, eigen knop + GraphQL: rechtsonder het aantal inleveringen dat op jou wacht.
 * Klik gaat naar Beoordelen. De vraag is een ingekorte versie van wat Simulise zelf vraagt. */
Ext.register({
  id: 'wachtteller',
  FILTER: 'status:BEING_PROCESSED,FEEDBACK_ASKED,HANDED_IN',
  VRAAG: `query extWachtteller($filters: [String!]!) {
    assignedAssignments(page: 1, first: 1, filters: $filters) { paginatorInfo { total } }
  }`,
  CSS: `
    :host { all: initial; }
    a { position: fixed; right: 16px; bottom: 16px; z-index: 2147482000; padding: 8px 14px;
      border-radius: 999px; background: #0e8a74; color: #fff; text-decoration: none;
      font: 600 14px system-ui, sans-serif; box-shadow: 0 2px 6px rgba(0, 0, 0, .2); }
    a:hover { background: #0b6f5e; }
  `,

  init(Ext) {
    this.aan = true;
    Ext.klaar(async () => {
      if (!this.aan) return;              // intussen uitgezet
      const { host, shadow } = Ext.eigenVak('ext-wachtteller', this.CSS);
      this.host = host;
      const a = document.createElement('a');
      a.href = `/assignments/assigned?filters=${this.FILTER}`;
      a.textContent = 'Nakijken: …';
      shadow.append(a);
      const r = await Ext.gql('extWachtteller', this.VRAAG, { filters: [this.FILTER] });
      const n = r.data?.assignedAssignments?.paginatorInfo?.total;
      a.textContent = n == null ? 'Nakijken: ?' : `Nakijken: ${n}`;
      if (n == null) a.title = r.errors?.join('\n') || 'Onbekende fout';
    });
  },

  destroy() {
    this.aan = false;
    this.host?.remove();
    this.host = null;
  },
});
