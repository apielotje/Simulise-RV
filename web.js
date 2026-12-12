/* Leerlijnenweb op het beoordeelscherm groter en met korte namen. Draait in de pagina zelf (world MAIN), want de
 * grafiek (Chart.js 4, type pie, met chartjs-plugin-datalabels voor de namen) is alleen daar bereikbaar.
 *
 * Gemeten op de echte pagina: Simulise geeft de grafiek een vaste marge van 100px links/rechts en 50px boven/onder
 * en een verhouding van 2:1. Op een smal scherm blijft daardoor weinig over voor het web zelf. Hier: marge
 * 85/40px, geen vaste verhouding maar een hoogte op basis van de breedte (web max. 420px), en namen kort:
 * "1. Onderzoeken" -> "1. OND" (alleen namen die met een nummer beginnen).
 *
 * Klik op een naam (label): Simulise gaat in hetzelfde tabblad naar /@student/education/aspect/<id>/review. Hier (wens
 * gebruiker) in een nieuw tabblad naar de stap-pagina /@student/education/aspect/<id>/phase/<stap>, waar je oordelen ziet
 * en kunt terugtrekken. Stap uit het modulenummer in de titel: M01/M02 = 1 ... M09/M10 = 5; zonder M1-M10 de link van
 * Simulise, maar dan in een nieuw tabblad. Leerlijn-id uit aspectIdIndexMap van de component. Handje bij aanwijzen.
 *
 * Klik op een vakje in het web (wens gebruiker): staat er voor deze opdracht al een oordeel op die leerlijn en stap
 * (stap = phaseCount - datasetIndex, zoals Simulise zelf rekent), dan een eigen popupje met dat oordeel en de knop
 * "Beoordeling terugtrekken" (met bevestiging). Dat doet precies wat die knop op de leerlijnpagina doet:
 * educationSkillAspectReviewDelete(input: { id }) (aspects.js van Simulise, withdrawReview), daarna de pagina herladen.
 * Opzoeken met getUserAspectReviews(userId: "@student", filters ["aspect:<id>", "phase:<n>"]) en dan alleen de oordelen
 * waarvan reviewedAssignments de opdracht van deze pagina bevat. Geen oordeel: de klik gaat gewoon naar Simulise.
 *
 * Alleen aan zolang <html> data-ext-compact heeft (module compact, gezet door de extensie); uit = alles terug zoals
 * Simulise het maakte. De grafiek vinden: één keer via de Vue-boom (component met `chart`), daarna via
 * Chart.getChart(canvas). Er wordt niets bewaard; alleen het terugtrekken (na bevestiging) verandert iets in Simulise.
 */
(() => {
  if (window.__extWeb) return;
  window.__extWeb = true;
  const MARGE = { top: 40, bottom: 40, left: 85, right: 85 };
  let Chart = null, laatsteZoek = 0;
  const orig = new WeakMap();   // chart -> { formatter, padding, maintain, listeners }
  const comps = new WeakMap();  // chart -> Vue-component (voor aspectIdIndexMap)
  const kort = (t) => (typeof t === 'string' ? t.replace(/^(\d+\.?\s*)(\S{1,3})\S*.*$/s, (m, n, w) => n + w.toUpperCase()) : t);

  /* Stap uit het modulenummer in de titel (zelfde regel als leerlijnen.js). */
  const stap = () => {
    const t = document.querySelector('.width-filling-header .assignment-details h1, .assignment-details h1')?.textContent || '';
    const m = t.match(/(?:^|[^a-z0-9])m\s*0*(\d{1,2})(?![0-9])/i);
    const n = m ? Number(m[1]) : 0;
    return n >= 1 && n <= 10 ? Math.ceil(n / 2) : null;
  };

  /* Na terugtrekken + herladen: terug naar dezelfde plek. Simulise bouwt de pagina na het laden op, dus proberen tot
   * er genoeg te scrollen is (hooguit 8 s); scrolt de gebruiker zelf al, dan stoppen. */
  try {
    const s = JSON.parse(sessionStorage.getItem('extScroll') || 'null');
    sessionStorage.removeItem('extScroll');
    if (s && s.pad === location.pathname && Date.now() - s.t < 30000 && s.y > 0) {
      const start = Date.now();
      let zelf = false;
      addEventListener('wheel', () => { zelf = true; }, { once: true, passive: true });
      const zet = () => {
        if (zelf || Date.now() - start > 8000) return;
        const v = document.getElementById('scrollable-page-wrapper');
        const doel = v || document.scrollingElement;
        if (doel && doel.scrollHeight - doel.clientHeight >= s.y) { doel.scrollTop = s.y; if (Math.abs(doel.scrollTop - s.y) < 2 && Date.now() - start > 1500) return; }
        setTimeout(zet, 150);
      };
      zet();
    }
  } catch { /* niets */ }

  /* GraphQL via brug.js (zelfde berichten als de extensie). */
  const gql = (naam, query, variabelen) => new Promise((klaar) => {
    const id = 'web' + Math.random().toString(36).slice(2);
    const f = (e) => {
      if (e.source !== window || e.data?.type !== 'ext-gql-antwoord' || e.data.id !== id) return;
      removeEventListener('message', f);
      klaar(e.data);
    };
    addEventListener('message', f);
    window.postMessage({ type: 'ext-gql', id, naam, query, variabelen }, location.origin);
  });
  const OORDELEN = `query getUserAspectReviews($userId: String!, $filters: [String!], $page: Int!) {
    user: user(id: $userId) { id reviews: userAspectReviews(page: $page, filters: $filters) { data { id phase score title aspect { id }
      attempt isResit reviewedAssignments { id attempt assignedAssignment { id } } canBeChanged canBeWithdrawn } } } }`;
  const TERUGTREKKEN = `mutation userAspectReviewDelete($input: UserAspectReviewActionInput!) {
    response: educationSkillAspectReviewDelete(input: $input) { status { success errors { name messages } } } }`;

  /* Eigen popupje bij een klik op een al beoordeeld vakje. */
  let pop = null;
  const sluit = () => { pop?.remove(); pop = null; };
  addEventListener('keydown', (e) => { if (e.key === 'Escape') sluit(); });
  addEventListener('mousedown', (e) => { if (pop && !e.composedPath().includes(pop)) sluit(); }, true);
  const KLEUR = { '-1': '#9aa1ad', 0: '#d4d4d4', 1: '#3c9a5f', 2: '#1f6b3d' };
  const toonOordeel = (x, y, naam, fase, user, aspectId, rijen) => {
    sluit();
    pop = document.createElement('div');
    pop.id = 'ext-web-oordeel';
    const sh = pop.attachShadow({ mode: 'open' });
    sh.innerHTML = `<style>
      :host { all: initial; position: fixed; z-index: 2147483000; }
      .kaart { font: 13px/1.4 -apple-system, "Segoe UI", Roboto, sans-serif; color: #2e3341; background: #fff; width: 302px;
        border: 1px solid #dfe3ea; border-radius: 10px; box-shadow: 0 6px 24px rgba(0,0,0,.18); overflow: hidden; }
      .kop { display: flex; align-items: center; gap: 8px; padding: 10px 12px; border-bottom: 1px solid #eef0f4; }
      .kop b { flex: 1; font-weight: 600; }
      .kop small { color: #6b7280; }
      button { font: inherit; cursor: pointer; border: 0; background: none; color: inherit; }
      .x { color: #9aa1ad; font-size: 15px; padding: 0 4px; } .x:hover { color: #2e3341; }
      .rij { padding: 10px 12px; border-bottom: 1px solid #eef0f4; }
      .rij:last-of-type { border-bottom: 0; }
      .titel { display: flex; align-items: center; gap: 8px; }
      .stip { width: 14px; height: 14px; border-radius: 50%; flex: none; }
      .knoppen { display: flex; gap: 8px; margin-top: 8px; }
      .terug { display: inline-flex; align-items: center; gap: 6px; padding: 5px 10px; border-radius: 6px; background: #fbeceb; color: #b3382e; font-weight: 600; }
      .terug:hover { background: #f6d9d6; }
      .zeker { background: #d0463b; color: #fff; } .zeker:hover { background: #b3382e; }
      .nee { padding: 5px 10px; border-radius: 6px; color: #6b7280; } .nee:hover { background: #f3f4f7; }
      .melding { margin-top: 6px; color: #6b7280; font-size: 12px; } .fout { color: #b3382e; }
      .voet { padding: 8px 12px; background: #f7f8fa; }
      .voet a { color: #2f6fde; text-decoration: none; font-size: 12px; } .voet a:hover { text-decoration: underline; }
    </style><div class="kaart"><div class="kop"><b></b><small></small><button class="x" title="Sluiten">✕</button></div>
      <div class="lijst"></div><div class="voet"><a target="_blank" rel="noopener">Alle oordelen op deze leerlijn ↗</a></div></div>`;
    sh.querySelector('.kop b').textContent = naam;
    sh.querySelector('.kop small').textContent = `stap ${fase}`;
    sh.querySelector('.x').onclick = sluit;
    sh.querySelector('.voet a').href = `/${user}/education/aspect/${encodeURIComponent(aspectId)}/phase/${fase}`;
    const lijst = sh.querySelector('.lijst');
    for (const o of rijen) {
      const rij = document.createElement('div');
      rij.className = 'rij';
      rij.innerHTML = '<div class="titel"><span class="stip"></span><span class="t"></span></div><div class="knoppen"></div><div class="melding"></div>';
      rij.querySelector('.stip').style.background = KLEUR[o.score] || '#9aa1ad';
      rij.querySelector('.t').textContent = o.title || 'Beoordeling';
      const knoppen = rij.querySelector('.knoppen'), melding = rij.querySelector('.melding');
      if (!o.canBeWithdrawn) melding.textContent = 'Dit oordeel kan niet worden teruggetrokken.';
      else {
        const terug = document.createElement('button');
        terug.className = 'terug';
        terug.textContent = '↩ Beoordeling terugtrekken';
        terug.onclick = () => {
          knoppen.innerHTML = '<button class="terug zeker">Ja, terugtrekken</button><button class="nee">Annuleren</button>';
          melding.textContent = 'De beoordeling wordt teruggetrokken.';
          knoppen.querySelector('.nee').onclick = () => toonOordeel(x, y, naam, fase, user, aspectId, rijen);
          knoppen.querySelector('.zeker').onclick = async () => {
            knoppen.innerHTML = '';
            melding.textContent = 'Bezig…';
            const a = await gql('userAspectReviewDelete', TERUGTREKKEN, { input: { id: o.id } });
            const st = a.data?.response?.status;
            if (st?.success) { melding.textContent = 'Teruggetrokken. De pagina wordt opnieuw geladen…'; try {   // zelfde plek na het herladen (de pagina scrolt in #scrollable-page-wrapper)
              const v = document.getElementById('scrollable-page-wrapper');
              sessionStorage.setItem('extScroll', JSON.stringify({ pad: location.pathname, y: v ? v.scrollTop : scrollY, t: Date.now() }));
            } catch { /* geen opslag: dan bovenaan */ }
            setTimeout(() => (window.__extHerlaad || (() => location.reload()))(), 700); }
            else {
              melding.className = 'melding fout';
              melding.textContent = 'Niet gelukt: ' + ((st?.errors || []).flatMap((e) => e.messages || []).join(' ') || (a.errors || []).join(' ') || 'onbekende fout');
            }
          };
        };
        knoppen.append(terug);
      }
      lijst.append(rij);
    }
    document.body.append(pop);
    const b = pop.getBoundingClientRect();
    pop.style.left = `${Math.max(8, Math.min(x + 12, innerWidth - b.width - 8))}px`;
    pop.style.top = `${Math.max(8, Math.min(y - 20, innerHeight - b.height - 8))}px`;
  };

  /* Zoekt de Chart-instantie van dit canvas in de Vue-boom (component met een eigenschap chart). */
  const zoek = (canvas) => {
    const host = [...document.querySelectorAll('[data-v-app]')].find((e) => e.__vue_app__ && e.contains(canvas));
    if (!host?._vnode) return null;
    const gezien = new Set();
    let gevonden = null;
    const vnode = (v, d) => {
      if (!v || gevonden || d > 1500) return;
      if (v.component) inst(v.component, d + 1);
      if (Array.isArray(v.children)) for (const c of v.children) vnode(c, d + 1);
      if (v.suspense?.activeBranch) vnode(v.suspense.activeBranch, d + 1);
    };
    const inst = (i, d) => {
      if (!i || gezien.has(i) || gevonden) return;
      gezien.add(i);
      const el = i.subTree?.el;
      if (el && el.nodeType === 1 && !el.contains(canvas)) return;   // tak zonder dit canvas overslaan
      try { const c = i.proxy?.chart; if (c?.canvas === canvas) { gevonden = c; comps.set(c, i.proxy); return; } } catch { /* niets */ }
      vnode(i.subTree, d + 1);
    };
    vnode(host._vnode, 0);
    return gevonden;
  };

  const hoogte = (w) => Math.max(240, Math.min(w - MARGE.left - MARGE.right, 420) + MARGE.top + MARGE.bottom);

  const pasToe = (chart) => {
    const o = chart.config.options, dl = o.plugins?.datalabels, vak = chart.canvas.parentElement;
    if (!o || !vak) return;
    if (!orig.has(chart)) orig.set(chart, { formatter: dl?.formatter, listeners: dl?.listeners, onClick: o.onClick, padding: o.layout?.padding, maintain: o.maintainAspectRatio, hoogte: vak.style.height });
    let anders = false;
    if (typeof o.onClick === 'function' && !o.onClick.__ext) {
      const f = o.onClick;
      o.onClick = function (event, elements, ...rest) {
        const door = () => f.call(this, event, elements, ...rest);
        const el = elements?.[0], comp = comps.get(chart);
        const m = location.pathname.match(/^\/(@[^/]+)\/assignment\/([^/]+)\/(review|view)/);
        const aspectId = el && comp?.aspectIdIndexMap?.[el.index];
        const fase = el ? (Number(comp?.context?.diagram?.phaseCount) || 0) - el.datasetIndex : 0;
        if (!m || !aspectId || !(fase >= 1)) return door();
        const r = chart.canvas.getBoundingClientRect();
        const x = event?.native?.clientX ?? r.left + (event?.x || 0), y = event?.native?.clientY ?? r.top + (event?.y || 0);
        gql('getUserAspectReviews', OORDELEN, { userId: m[1], page: 1, filters: [`aspect:${aspectId}`, `phase:${fase}`] }).then((a) => {
          const rijen = (a.data?.user?.reviews?.data || [])
            .filter((o) => (o.reviewedAssignments || []).some((ra) => ra.assignedAssignment?.id === m[2]));
          if (!rijen.length) return door();
          toonOordeel(x, y, String(chart.data.labels?.[el.index] || 'Leerlijn'), fase, m[1], aspectId, rijen);
        }).catch(door);
      };
      o.onClick.__ext = f;
      anders = true;
    }
    if (dl && !dl.listeners?.__ext) {
      const L = dl.listeners || {};
      const naar = (context) => {
        const id = comps.get(chart)?.aspectIdIndexMap?.[context.dataIndex];
        const user = location.pathname.match(/^\/(@[^/]+)\//)?.[1];
        if (!id || !user) return L.click?.(context);
        const s = stap();
        window.open(`/${user}/education/aspect/${encodeURIComponent(id)}/${s ? `phase/${s}` : 'review'}`, '_blank', 'noopener');
      };
      dl.listeners = {
        ...L,
        click: naar,
        enter: (context) => { chart.canvas.style.cursor = 'pointer'; return L.enter?.(context); },
        leave: (context) => { chart.canvas.style.cursor = ''; return L.leave?.(context); },
      };
      Object.defineProperty(dl.listeners, '__ext', { value: L });   // niet opsombaar: de labelplugin ziet het niet
      anders = true;
    }
    if (dl && typeof dl.formatter === 'function' && !dl.formatter.__ext) {
      const f = dl.formatter;
      dl.formatter = function (...a) { return kort(f.apply(this, a)); };
      dl.formatter.__ext = f;
      anders = true;
    }
    const p = o.layout?.padding;
    if (!p || p.left !== MARGE.left || p.top !== MARGE.top || p.right !== MARGE.right || p.bottom !== MARGE.bottom) {
      o.layout = { ...(o.layout || {}), padding: { ...MARGE } };
      anders = true;
    }
    if (o.maintainAspectRatio !== false) { o.maintainAspectRatio = false; anders = true; }
    const h = hoogte(vak.clientWidth) + 'px';
    if (vak.style.height !== h) { vak.style.height = h; anders = true; }
    if (anders) { chart.resize(); chart.update('none'); }
  };

  const terug = (chart) => {
    const t = orig.get(chart);
    if (!t) return;
    orig.delete(chart);
    const o = chart.config.options, dl = o.plugins?.datalabels;
    if (dl?.formatter?.__ext) dl.formatter = dl.formatter.__ext;
    if (dl?.listeners?.__ext) dl.listeners = t.listeners;
    if (o.onClick?.__ext) o.onClick = o.onClick.__ext;
    sluit();
    chart.canvas.style.cursor = '';
    o.layout = { ...(o.layout || {}), padding: t.padding };
    o.maintainAspectRatio = t.maintain;
    if (chart.canvas.parentElement) chart.canvas.parentElement.style.height = t.hoogte || '';
    chart.resize(); chart.update('none');
  };

  const beoordelen = (c) => {
    const b = c.closest('.spacing-bottom-30');
    return !!b && [...b.children].some((h) => h.tagName === 'H2' && h.textContent.trim() === 'Beoordelen');
  };

  const ronde = () => {
    try {
      const aan = document.documentElement.hasAttribute('data-ext-compact');
      for (const c of document.querySelectorAll('canvas')) {
        if (!c.$chartjs || !beoordelen(c)) continue;
        let chart = Chart?.getChart?.(c) || null;
        if (!chart && aan && Date.now() - laatsteZoek > 2000) {
          laatsteZoek = Date.now();
          chart = zoek(c);
          if (chart) Chart = chart.constructor;
        }
        if (chart && aan && !comps.has(chart) && Date.now() - laatsteZoek > 2000) { laatsteZoek = Date.now(); zoek(c); }   // nieuwe grafiek (andere student)
        if (!chart) continue;
        if (aan) pasToe(chart); else terug(chart);
      }
    } catch { /* nooit de pagina breken */ }
  };
  setInterval(ronde, 400);
})();
