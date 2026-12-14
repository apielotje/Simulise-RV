// Test: laadt de extensie in headless Chromium tegen een nagebootste Simulise (geen echt netwerk, geen echte data).
// Gebruik: node tools/test.js   (vereist Playwright met Chromium: npm i -D playwright && npx playwright install chromium)
const { chromium } = require('playwright');
const path = require('path');
const crypto = require('crypto');
const fs = require('fs');

const ext = path.resolve(__dirname, '..');

// Een heel kleine nep-Simulise: een hulpknop, en een app die bij het laden één GraphQL-verzoek doet
// (zoals de echte app), zodat de brug de sessie kan oppikken.
const PAGINA = `<!DOCTYPE html><html><head><style>header.header { height: 60px; }</style></head><body>
  <section class="vbox"><header class="header bg-white-only header-lg navbar">
    <div class="navbar-header aside-md bg-dark" style="width:190px;height:60px"><a class="navbar-brand">
      <svg viewBox="0 0 1202.27 254.3" style="width:148px;height:31px"><g class="logo-icon"><rect width="200" height="254"/></g><path class="logo-text" d="M300 0h900v254H300z"/></svg></a></div>
    <ul class="nav navbar-nav navbar-right nav-user"><li><a><i class="fa fa-search"></i></a></li>
      <li><a><span class="thumb-sm avatar pull-left" style="margin-top:-5px"><img alt=""></span></a></li></ul>
  </header><section id="onder" style="position:absolute;top:60px"></section></section>
  <aside id="nav"><section class="vbox"><ul class="nav nav-main">
    <li><a href="/"><i class="fa fa-fw fa-home"></i><span>Start</span></a></li>
    <li><a href="/groups"><i class="fa fa-fw fa-users"></i><span>Groepen</span></a></li>
  </ul></section></aside>
  <a class="support-button" href="#" style="position:fixed;right:0;bottom:0">Hulp nodig?</a>
  <script>
    fetch('https://api.simulise.com/graphql', { method: 'POST', credentials: 'include',
      headers: { 'content-type': 'application/json', 'x-csrf-token': 'nep' },
      body: JSON.stringify({ operationName: 'appZelf', query: 'query appZelf { viewer { id } }' }) });
  </script></body></html>`;

// Nagebootste startpagina: menu-item Start actief, tegels (.s-card) in een Masonry-blok.
const STARTPAGINA = `<!DOCTYPE html><html><head></head><body>
  <aside id="nav"><section class="vbox"><ul class="nav nav-main">
    <li data-page="dashboard" class="active"><a href="/"><i class="fa fa-fw fa-home"></i><span>Start</span></a></li>
  </ul></section></aside>
  <section id="content"><header class="header"><div class="header-title"><i class="fal fa-home"></i> Start</div>
    <div class="btn-group"><button type="button" class="btn btn-info dropdown-toggle"><span>Aanpassen</span> <i class="fas fa-caret-down"></i></button></div></header>
  <div class="wrapper"><div class="grid" style="position:relative;height:300px">
    <div class="s-card" style="position:absolute;left:0;top:0">Tegel 1</div><div class="s-card" style="position:absolute;left:300px;top:0">Tegel 2</div>
  </div></div></section>
  <script>
    // Menu Aanpassen zoals bij Simulise: bestaat alleen zolang het open is (Vue v-if)
    document.querySelector('.dropdown-toggle').addEventListener('click', () => {
      const g = document.querySelector('.btn-group'), ul = g.querySelector('ul');
      if (ul) ul.remove();
      else g.insertAdjacentHTML('beforeend', '<ul class="dropdown-menu m-t-sm" role="menu"><li><a><i class="fad fa-fw fa-eye"></i> Groepen</a></li></ul>');
    });
    fetch('https://api.simulise.com/graphql', { method: 'POST', credentials: 'include',
      headers: { 'content-type': 'application/json', 'x-csrf-token': 'nep' },
      body: JSON.stringify({ operationName: 'appZelf', query: 'query appZelf { viewer { id } }' }) });
  </script></body></html>`;
// Nagebootste opdrachtenpagina van een groep: zelfde classes en maten als Simulise (kolom 75px, cel 51px hoog via
// de CSS van Simulise, padding-top inline). Neppe namen.
const OPDRACHTEN = `<!DOCTYPE html><html><head><style>
  .rotated-header th { height: 140px; } .rotated-header-container { width: 75px; }
  .rotated-header-content { width: 200px; transform: translateX(75px) rotate(-45deg); padding-right: 50px; line-height: 4; }
  .success { background-color: #dff0d8; }
  .table-hover > tbody > tr:hover > .success, .table-hover > tbody > tr > .success:hover { background-color: #d0e9c6; }
  .table-group-assignments-overview td { height: 51px; padding: 5px 10px; }
  .full-column-size > a { display: flex; height: 100%; } .td-small { display: block; }
  header.header-md { height: 54px; } header.header-md .header-title { min-height: 54px; }
</style></head><body><section id="content"><header class="header header-md"><div class="header-title"><p class="header-text">
    <span class="header-text-first-item"><a><i class="fa fa-user-friends"></i><span>Groepen</span></a></span></p></div>
    <ul class="nav nav-tabs pull-right"><li><a style="padding:17px 15px"><span>Community</span></a></li></ul></header>
  <section id="content-wrapper" class="wrapper" style="position:absolute;top:54px">
  <div class="row m-b"><div class="col-lg-12"><div class="input-group"><div class="selectize-control selectize-eloGroupAssignments">
    <input placeholder="Filter..."></div></div></div></div>
  <div class="row"><div class="col-lg-12"><div class="panel"><section class="panel-body">
  <table class="table table-hover table-group-assignments-overview rotated-header"><thead><tr class="bg-white sticky top">
    <th class="bg-white sticky left top"></th>
    <th class="text-center rotated"><div class="rotated-header-container"><a><div class="rotated-header-content">Student Een</div></a></div></th>
    <th class="text-center rotated"><div class="rotated-header-container"><a><div class="rotated-header-content">Student Twee</div></a></div></th>
  </tr></thead><tbody>
    <tr class="active"><td class="divider-title sticky left" style="padding-top: 11px;"><i class="fa fa-book-open"></i> Meetmomenten<br>
      <small class="text-muted td-small">Onderstaande opdrachten horen bij de opleiding.</small></td><td></td><td></td></tr>
    <tr id="rij-m"><td class="sticky left bg-white"><div class="position-relative"><a class="divider-plan">RV26-M01-You Connect-Finishweek</a></div></td>
      <td id="cel-vol" class="text-center success full-column-size" data-status="FINISHED"><a href="/@s1/assignment/a1/view?x=1"><i class="fa fa-check"></i></a></td>
      <td id="cel-weinig" class="text-center success full-column-size" data-status="FINISHED"><a href="/@s2/assignment/a2/view"><i class="fa fa-check"></i></a></td></tr>
    <tr id="rij-b"><td class="sticky left bg-white"><div class="position-relative"><a class="divider-plan">Meetmoment RV burgerschap M1 (Cohort 2026)</a>
      <small class="text-muted reviewers"><a><small>Deadline: 05-10-2026 15:45</small></a></small></div></td>
      <td class="text-center blank full-column-size"><a class="text-muted"><i class="fa fa-circle"></i></a></td>
      <td class="text-center blank full-column-size"><a class="text-muted"><i class="fa fa-circle"></i></a></td></tr>
    <tr id="tussen"><td colspan="3" style="padding-top: 11px;"></td></tr>
    <tr class="active"><td class="divider-title sticky left" style="padding-top: 11px;"><i class="fa fa-book-open"></i> Opdrachten<br>
      <small class="text-muted td-small">Onderstaande opdrachten horen niet bij een plan.</small></td><td></td><td></td></tr>
    <tr id="rij"><td class="sticky left bg-white"><div class="position-relative"><a class="divider-plan">RV26-M02-Kunstkamer-Pitstopweek</a>
      <small class="text-muted reviewers"><strong>Beoordelaars: 2</strong><br><a><small>Deadline: 1-1-2027</small></a></small></div></td>
      <td id="cel-deels" class="text-center success full-column-size" data-status="FINISHED"><a href="/@s1/assignment/a3/review"><i class="fa fa-check"></i></a></td>
      <td id="cel-open" class="text-center warning full-column-size" data-status="HANDED_IN"><a href="/@s2/assignment/a4/review"><i class="fa fa-exclamation-circle"></i></a></td></tr>
    <tr id="rij-x"><td class="sticky left bg-white"><div class="position-relative"><a class="divider-plan">Module 1 Nederlands: Schrijven RV1</a></div></td>
      <td class="text-center blank full-column-size"><a class="text-muted"><i class="fa fa-circle"></i></a></td>
      <td class="text-center blank full-column-size"><a class="text-muted"><i class="fa fa-circle"></i></a></td></tr>
  </tbody></table></section></div></div></div></section></section>
  <script>
    setTimeout(() => fetch('https://api.simulise.com/graphql', { method: 'POST', credentials: 'include',
      headers: { 'content-type': 'application/json', 'x-csrf-token': 'nep' },
      body: JSON.stringify({ operationName: 'appZelf', query: 'query appZelf { viewer { id } }' }) }), 300);
  </script></body></html>`;

// Nagebootste studentpagina (/@leerling) met het Portfolio-paneel: titel en icoon zijn links zonder href.
const PROFIEL = `<!DOCTYPE html><html><head></head><body><section id="content">
  <header class="header header-md"><div class="header-title"><p class="header-text"><span class="header-text-first-item">
    <i class="fal fa-user"></i><span>@leerling</span></span></p></div></header>
  <div class="panel panel-default"><div class="panel-heading p-sm"><p class="h3 font-thin">
    <a href="https://portfolio.simulise.com/@leerling"><i class="fad fa-fw fa-briefcase text-success"></i> Portfolio</a></p></div>
    <table class="table table-striped-inverse table-v-a-m">
      <tr><td width="20" style="padding-right: 0px;"><div class="thumb-bl avatar"><a><i class="img-icon fas fa-fw fa-file-alt"></i></a></div></td>
        <td><a>Kunstkamer</a> <span class="block text-muted text-xs"> 14-12-2026 15:49</span></td></tr>
      <tr><td width="20" style="padding-right: 0px;"><div class="thumb-bl avatar"><a><i class="img-icon fas fa-fw fa-file-alt"></i></a></div></td>
        <td><a>M01 you connect</a> <span class="block text-muted text-xs"> 11-11-2026 14:24</span></td></tr>
    </table></div>
  <script>
    setTimeout(() => fetch('https://api.simulise.com/graphql', { method: 'POST', credentials: 'include',
      headers: { 'content-type': 'application/json', 'x-csrf-token': 'nep' },
      body: JSON.stringify({ operationName: 'appZelf', query: 'query appZelf { viewer { id } }' }) }), 300);
  </script></section></body></html>`;

// Nagebootst bekijkscherm: links de lijst met studenten (.review-group-panel .groups-table > a.item), afgerond = vinkje.
const BEKIJK = `<!DOCTYPE html><html><head><style>.user-status { width: 30px; height: 30px; background: rgb(223, 240, 216); } .review-group-panel .groups-table > .item { display: flex; flex-direction: row; }</style></head><body><section id="content">
  <header class="header header-md bg-white" style="height:54px"><div class="header-title"><p class="header-text"><span class="header-text-first-item"><i class="fal fa-user"></i> Anna van Dijk</span></p></div></header>
  <div class="review-group-panel expanded"><div class="groups-table">
    <a id="li-vol" class="item" href="/@s1/assignment/a1/view"><div class="usercard"><div class="user-name">Bram de Vries</div></div><div class="bg-backport-success user-status" data-original-title="Afgerond"><i class="fal fa-fw fa-check"></i></div></a>
    <a id="li-weinig" class="item" href="/@s2/assignment/a2/view"><div class="usercard"><div class="user-name">Charlie Bakker</div></div><div class="bg-backport-success user-status"><i class="fal fa-fw fa-check"></i></div></a>
    <div id="li-nu" class="selected item"><div class="usercard"><div class="user-name selected">Anna van Dijk</div></div><div class="bg-backport-success user-status"><i class="fal fa-fw fa-check"></i></div></div>
    <a id="li-open" class="item" href="/@s2/assignment/a4/view"><div class="usercard"><div class="user-name">Dirk Jansen</div></div><div class="user-status"><i class="fal fa-fw fa-exclamation-circle"></i></div></a>
  </div></div>
  <div class="flex-column" style="display:flex;flex-direction:column"><div class="full-width-wrapper"><div class="width-filling-header" style="height:250px">
    <div class="assignment-details"><h1>Meetmoment RV Engels M1</h1><div class="d-flex"><div id="meer-inst" class="badge-pill background-brand-success button text-white px-4 cursor-pointer">Meer instellingen bekijken</div></div></div></div></div>
    <div class="fluid-container-max-width"><div class="spacing-bottom-30"><h2>Omschrijving</h2><div id="oms" class="rounded-content-wrapper white renderable-html-content" style="height:300px"><div><p><b>Je maakt:</b></p><p><font>1. Vijf schetsen</font></p><p>2) Een <i>maquette</i></p><p>3. Reflectie</p><p><br></p><p>Succes!</p></div></div></div>
      <div id="blok-rubric" class="spacing-bottom-30"><h2>Reflecties</h2><div style="height:80px"></div></div>
      <div class="fixed-bottom-bar assignment-status-bar"><div class="d-flex flex-column group-list-items flex-grow"><div id="terug" class="d-flex cursor-pointer" modelvalue="-1" onclick="this.setAttribute('modelvalue', this.getAttribute('modelvalue') === '1' ? '-1' : '1')"><div class="control"></div> <div class="meta">Portfolio opdracht teruggeven</div></div></div><button class="ladda-button">Afronden</button></div>
      <div id="blok-fb" class="spacing-bottom-30"><h2>Feedback</h2><div class="rounded-content-wrapper white" style="height:80px"><div class="new-chat-item"><div class="message input-group"><textarea id="fb-veld" oninput="window.__fbInput=(window.__fbInput||0)+1" placeholder="Geef feedback aan Student"></textarea></div></div></div></div></div></div>
  </section>
  <script>
    setTimeout(() => fetch('https://api.simulise.com/graphql', { method: 'POST', credentials: 'include',
      headers: { 'content-type': 'application/json', 'x-csrf-token': 'nep' },
      body: JSON.stringify({ operationName: 'appZelf', query: 'query appZelf { viewer { id } }' }) }), 300);
  </script></body></html>`;

// Groepen van de docent, zoals viewer.groupsByType ze geeft: een oude RV1A (gearchiveerd), geen RV4A, een naam met jaartal.
// Beoordelingen per leerlijn (assignmentAssignedForUser), zoals de app ze krijgt. a1: alles gehaald; a2: 1 van 3 (rood);
// a3: 2 van 3 (oranje), met een herkansing waarvan de laatste poging telt en een leerlijn zonder beoordeling bij a2.
const W = { weights: [{ level: -1, title: 'Niet beoordeeld' }, { level: 0, title: 'Nog niet aangetoond' }, { level: 1, title: 'Op koers' }, { level: 2, title: 'Boven verwachting' }] };
const lijn = (id, naam) => ({ id: 'x' + id, aspect: { id, name: naam } });
const oordeel = (id, naam, score, scoreName, attempt = 1, createdAt = '2026-11-01', phase = 1) => ({ id: 'h' + id + attempt, phase, score, attempt, createdAt, scoreName, aspect: { id, name: naam, skill: { id: 's', ...W } } });
const LEERLIJNEN = {
  a1: { aspects: [lijn('l1', '1. Onderzoeken'), lijn('l2', '2. Conceptualiseren')], aspectReviewHistory: [oordeel('l1', '1. Onderzoeken', 2, 'Boven verwachting'), oordeel('l2', '2. Conceptualiseren', 1, 'Op koers')] },
  a2: { aspects: [lijn('l1', '1. Onderzoeken'), lijn('l2', '2. Conceptualiseren'), lijn('l3', '3. Ontwerpen')], aspectReviewHistory: [oordeel('l1', '1. Onderzoeken', 1, 'Op koers'), oordeel('l2', '2. Conceptualiseren', 0, 'Nog niet aangetoond'), oordeel('l3', '3. Ontwerpen', 0, 'Nog niet aangetoond')] },
  a4: { attempts: [{ id: 'p1', number: 1 }, { id: 'p2', number: 2 }], aspects: [lijn('l1', '1. Onderzoeken'), lijn('l2', '2. Conceptualiseren'), lijn('l3', '3. Ontwerpen')],
    aspectReviewHistory: [oordeel('l1', '1. Onderzoeken', 1, 'Op koers', 2), oordeel('l2', '2. Conceptualiseren', 0, 'Nog niet aangetoond', 1)] },
  // a5: gekoppeld, maar alles op "Niet beoordeeld" gezet (score -1)
  a5: { aspects: [lijn('l1', '1. Onderzoeken'), lijn('l2', '2. Conceptualiseren'), lijn('l3', '3. Ontwerpen')], aspectReviewHistory: [oordeel('l1', '1. Onderzoeken', -1, 'Niet beoordeeld'), oordeel('l2', '2. Conceptualiseren', -1, 'Niet beoordeeld'), oordeel('l3', '3. Ontwerpen', -1, 'Niet beoordeeld')] },
  a3: { aspects: [lijn('l1', '1. Onderzoeken'), lijn('l2', '2. Conceptualiseren'), lijn('l3', '3. Ontwerpen')], aspectReviewHistory: [oordeel('l1', '1. Onderzoeken', 1, 'Op koers', 1, '2026-11-20', 2), oordeel('l2', '2. Conceptualiseren', 1, 'Op koers', 2, '2026-11-20'), oordeel('l2', '2. Conceptualiseren', 0, 'Nog niet aangetoond'), oordeel('l3', '3. Ontwerpen', 0, 'Nog niet aangetoond')] },
};

const GROEPEN = [
  { __typename: 'SchoolGroup', id: 'oud-rv1a', name: 'RV1A', isArchived: true },
  { __typename: 'SchoolGroup', id: 'id-rv1a', name: 'RV1A', isArchived: false },
  { __typename: 'SchoolGroup', id: 'id-rv1b', name: 'RV1B', isArchived: false },
  { __typename: 'SchoolGroup', id: 'id-rv2a', name: 'RV2A', isArchived: false },
  { __typename: 'SchoolGroup', id: 'id-rv2b', name: 'rv2b 2026-2027', isArchived: false },
  { __typename: 'SchoolGroup', id: 'id-rv3a', name: 'RV3A', isArchived: false },
  { __typename: 'SchoolGroup', id: 'id-rv3b', name: 'RV3B', isArchived: false },
  { __typename: 'SchoolGroup', id: 'id-mep1a', name: 'MEP1A', isArchived: false },
];

(async () => {
  const ctx = await chromium.launchPersistentContext('', {
    headless: true, channel: 'chromium', // extensies laden alleen in de nieuwe headless-modus
    args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`],
  });
  const vragen = [];
  await ctx.route('https://ma.simulise.com/**', (r) => r.fulfill({ contentType: 'text/html',
    body: (({ pathname: p }) => p === '/@docent' ? STARTPAGINA : p === '/@leerling' ? PROFIEL : p.startsWith('/groups/school/') ? OPDRACHTEN : /\/assignment\//.test(p) ? BEKIJK : PAGINA)(new URL(r.request().url())) }));
  await ctx.route('https://api.simulise.com/graphql', (r) => {
    const j = r.request().postDataJSON();
    vragen.push({ naam: j.operationName, csrf: r.request().headers()['x-csrf-token'], var: j.variables });
    const data = j.operationName === 'extWachtteller' ? { assignedAssignments: { paginatorInfo: { total: 7 } } }
      : j.operationName === 'extLeerlijnen' ? { assignmentAssigned: { id: j.variables.assignmentAssigned, ...LEERLIJNEN[j.variables.assignmentAssigned] } }
      : j.operationName === 'extDeadline' ? { assignmentAssigned: { id: j.variables.assignmentAssigned, endDate: '2026-10-05T15:45:00+02:00',
        deliveredAt: j.variables.assignmentAssigned === 'a4' ? '2026-10-07T09:30:00+02:00' : '2026-10-02T15:00:00+02:00' } }
      : j.operationName === 'getUserAspectReviews' ? { user: { id: j.variables.userId, reviews: { data: j.variables.filters.includes('aspect:ll-ond') && j.variables.filters.includes('phase:1')
        ? [{ id: 'r9', phase: 1, score: 1, title: 'Beoordeling 07-10-2026: Op koers', aspect: { id: 'll-ond' }, attempt: 1, isResit: false, canBeChanged: true, canBeWithdrawn: true, reviewedAssignments: [{ id: 'x', attempt: 1, assignedAssignment: { id: 'a3' } }] },
           { id: 'r8', phase: 1, score: 2, title: 'Andere opdracht', aspect: { id: 'll-ond' }, attempt: 1, isResit: false, canBeChanged: true, canBeWithdrawn: true, reviewedAssignments: [{ id: 'y', attempt: 1, assignedAssignment: { id: 'a1' } }] }] : [] } } }
      : j.operationName === 'userAspectReviewDelete' ? { response: { status: { success: true, errors: [] } } }
      : j.operationName === 'extKlassen' ? { viewer: { id: '1', groupsByType: { data: GROEPEN, paginatorInfo: { hasMorePages: false } } } }
      : j.operationName === 'dashboardTilePortfolioItems' ? { dashboard: { id: j.variables.id,
        posts: { data: [{ id: 'post-1', icon: 'file-alt', title: 'Kunstkamer', author: { id: 'u1', name: 'Leerling' },
          permalink: 'https://portfolio.simulise.com/@leerling/p/kunstkamer', updatedAt: '2026-12-14T15:49:00+01:00' }], paginatorInfo: { total: 1 } },
        pages: { data: [{ id: 'page-1', icon: 'file-alt', title: 'M01 you connect', author: { id: 'u1', name: 'Leerling' },
          permalink: 'https://portfolio.simulise.com/@leerling/p/m01-you-connect', updatedAt: '2026-11-11T14:24:00+01:00' }], paginatorInfo: { total: 1 } },
        canViewPortfolio: { denied: false }, portfolioPermalink: 'https://portfolio.simulise.com/@leerling' } }
      : { viewer: { id: '1' } };
    return r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': 'https://ma.simulise.com', 'access-control-allow-credentials': 'true', 'access-control-allow-headers': '*' }, body: JSON.stringify({ data }) });
  });

  // Nagebootste GitHub (openbare repo). Twee takken: main (9.9.9) en proef (0.0.1).
  // Versie en bestanden via raw.githubusercontent.com; de API alleen voor commit en bestandslijst.
  const gitHash = (t) => crypto.createHash('sha1').update(`blob ${Buffer.byteLength(t)}\0${t}`).digest('hex');
  const TAKKEN = {
    main: { 'manifest.json': JSON.stringify({ name: 'Simulise RV', version: '9.9.9' }), 'modules/nieuw.js': '// nieuw', 'README.md': 'zelfde' },
    proef: { 'manifest.json': JSON.stringify({ name: 'Simulise RV', version: '0.0.1' }), 'proef.js': '// proef', 'README.md': 'zelfde' },
  };
  const ghVragen = [];
  const tekst = (r, t) => r.fulfill({ contentType: 'text/plain', body: t });
  await ctx.route('https://raw.githubusercontent.com/**', (r) => {
    const m = new URL(r.request().url()).pathname.match(/^\/apielotje\/Simulise-RV\/([^/]+)\/(.+)$/);
    ghVragen.push(`raw ${m?.[1]} ${m?.[2]}`);
    const bestanden = m && TAKKEN[m[1].replace(/^sha-/, '')];
    const t = bestanden?.[decodeURIComponent(m[2])];
    return t == null ? r.fulfill({ status: 404, body: '404' }) : tekst(r, t);
  });
  await ctx.route('https://api.github.com/**', (r) => {
    const pad = new URL(r.request().url()).pathname.replace('/repos/apielotje/Simulise-RV', '');
    ghVragen.push(`api ${pad}`);
    let m;
    if ((m = pad.match(/^\/commits\/(.+)$/))) return tekst(r, `sha-${m[1]}`);
    if ((m = pad.match(/^\/git\/trees\/sha-(.+)$/))) return r.fulfill({ contentType: 'application/json',
      body: JSON.stringify({ truncated: false, tree: Object.entries(TAKKEN[m[1]]).map(([path, t]) => ({ path, type: 'blob', sha: gitHash(t) })) }) });
    return r.fulfill({ status: 404, body: '{}' });
  });

  let fouten = 0;
  const check = (ok, tekst) => { console.log(`${ok ? 'OK  ' : 'FOUT'} ${tekst}`); if (!ok) fouten++; };

  // ---------- Welkomstpagina direct na installeren ----------
  const zoekWelkom = () => ctx.pages().find((p) => p.url().endsWith('/welkom.html'));
  for (let i = 0; i < 50 && !zoekWelkom(); i++) await new Promise((r) => setTimeout(r, 100));
  const welkom = zoekWelkom();
  check(!!welkom, 'welkomstpagina opent vanzelf na installeren');
  if (welkom) {
    welkom.on('pageerror', (e) => check(false, `scriptfout op de welkomstpagina: ${e.message}`));
    await welkom.waitForLoadState();
    check(await welkom.locator('#kies').isVisible(), 'welkomstpagina toont de knop Map kiezen');
    const opfsMap = (naam, manifest) => welkom.evaluate(async ([naam, manifest]) => {
      const wortel = await navigator.storage.getDirectory();
      const d = await wortel.getDirectoryHandle(naam, { create: true });
      const w = await (await d.getFileHandle('manifest.json', { create: true })).createWritable();
      await w.write(manifest); await w.close();
      await Welkom.gekozen(d);
    }, [naam, manifest]);
    await opfsMap('verkeerd', JSON.stringify({ name: 'Iets anders' }));
    check((await welkom.locator('#melding').textContent()).includes('andere extensie'), 'welkomstpagina weigert een verkeerde map');
    check(!(await welkom.evaluate(() => document.body.classList.contains('klaar'))), 'en blijft dan om de map vragen');
    await opfsMap('Simulise-RV-main', JSON.stringify({ name: 'Simulise RV', version: '0.4.0' }));
    check(await welkom.evaluate(() => document.body.classList.contains('klaar')), 'welkomstpagina: goede map gekozen');
    check((await welkom.locator('#mapnaam').textContent()) === 'Simulise-RV-main', 'welkomstpagina noemt de gekozen map');
    await welkom.close();
  }

  const page = await ctx.newPage();
  page.on('pageerror', (e) => check(false, `scriptfout in de pagina: ${e.message}`));
  await page.goto('https://ma.simulise.com/');

  check(!(await page.locator('#ext-wachtteller').count()), 'geen wachtteller meer');

  // Hulpknop
  check(!(await page.locator('a.support-button').isVisible()), 'hulpknop verborgen');

  // Knop "Extensie" onderaan het menu
  const knopE = page.locator('aside#nav li.ext-instellingen');
  await knopE.waitFor({ timeout: 5000 }).catch(() => {});
  const onder = () => page.evaluate(() => document.querySelector('aside#nav .nav-main:not(.ext-menu)')?.nextElementSibling?.classList.contains('ext-menu'));
  check(await onder(), 'knop Extensie staat direct onder het menu');
  check((await knopE.textContent()).trim() === 'Extensie' && await knopE.isVisible(), 'knop is zichtbaar met de tekst Extensie');
  // Vue bouwt de zijbalk opnieuw op: de knop moet terugkomen
  await page.evaluate(() => { document.querySelector('aside#nav section').innerHTML = '<ul class="nav nav-main"><li><a href="/"><i class="fa"></i><span>Start</span></a></li></ul>'; });
  await page.waitForTimeout(1500);
  check(await onder() && await knopE.isVisible(), 'knop komt terug na opnieuw opbouwen van de zijbalk');
  // Zoals de schil van Simulise Docent: elk item in het menu dat hij niet kent krijgt data-sd-deel="meer" en wordt verborgen
  await page.addStyleTag({ content: 'aside#nav .nav-main > li[data-sd-deel="meer"] { display: none; }' });
  await page.evaluate(() => { for (const li of document.querySelector('aside#nav .nav-main').children) li.dataset.sdDeel = 'meer'; });
  await page.waitForTimeout(300);
  check(await knopE.isVisible(), 'knop blijft zichtbaar als een andere extensie het menu ombouwt');
  // Klik: zijpaneel, of als Chrome dat weigert het paneel als tabblad
  const nieuw = ctx.waitForEvent('page', { timeout: 3000 }).catch(() => null);
  await page.locator('li.ext-instellingen a').click();
  const tab = await nieuw;
  if (tab) { await tab.waitForLoadState(); check(tab.url().endsWith('/paneel.html'), `klik opent het paneel als tabblad (${tab.url().split('/').pop()})`); await tab.close(); }
  else console.log('INFO klik opende geen tabblad: Chrome opende het zijpaneel zelf');
  check(page.url() === 'https://ma.simulise.com/', 'klik laat de pagina van Simulise staan');

  // Module uitzetten via de instellingen (zoals het zijpaneel doet)
  let [sw] = ctx.serviceWorkers();
  if (!sw) sw = await ctx.waitForEvent('serviceworker');

  // Slanke bovenbalk
  const balkMaten = () => page.evaluate(() => {
    const h = document.querySelector('header.header.navbar'), nh = h.querySelector('.navbar-header');
    return { hoog: Math.round(h.getBoundingClientRect().height), onder: getComputedStyle(document.getElementById('onder')).top,
      logoVak: Math.round(nh.getBoundingClientRect().width), kleur: getComputedStyle(nh).backgroundColor,
      naam: getComputedStyle(h.querySelector('.logo-text')).display };
  });
  let bm = await balkMaten();
  check(bm.hoog === 40 && bm.onder === '40px' && bm.naam !== 'none', `bovenbalk 40px hoog, blok eronder schuift mee, naam zichtbaar (${JSON.stringify(bm)})`);
  check(await page.evaluate(() => getComputedStyle(document.querySelector('header.navbar .thumb-sm')).marginTop) === '-1px', 'avatar in het midden van de lagere balk');
  await page.evaluate(() => document.body.classList.add('nav-collapsed'));
  bm = await balkMaten();
  check(bm.logoVak === 44 && bm.kleur === 'rgb(46, 51, 65)' && bm.naam === 'none', `zijbalk ingeklapt: logovak 44px, donker, zonder naam (${JSON.stringify(bm)})`);
  await sw.evaluate(() => chrome.storage.sync.set({ slank: false }));
  await page.waitForTimeout(300);
  bm = await balkMaten();
  check(bm.hoog === 60 && bm.onder === '60px' && bm.naam !== 'none', `slanke bovenbalk uit: weer zoals Simulise (${JSON.stringify(bm)})`);
  await page.evaluate(() => document.body.classList.remove('nav-collapsed'));
  await sw.evaluate(() => chrome.storage.sync.set({ slank: true }));
  await page.waitForTimeout(300);

  await sw.evaluate(() => chrome.storage.sync.set({ hulpknopWeg: false }));
  await page.waitForTimeout(300);
  check(await page.locator('a.support-button').isVisible(), 'hulpknop komt terug als de module uit gaat');

  // Zijpaneel
  const id = new URL(sw.url()).host;
  const paneel = await ctx.newPage();
  await paneel.goto(`chrome-extension://${id}/paneel.html`);
  const vakken = paneel.locator('input[type=checkbox]');
  check((await vakken.count()) === 15, 'zijpaneel toont een schakelaar per module');
  check((await paneel.locator('#lijst details.ext-groep > summary').allTextContents()).map((t) => t.split(/\s{2,}|De /)[0]).join('|').startsWith('Algemene interface'), 'zijpaneel in groepen, Algemene interface eerst');
  const hulp = paneel.locator('#lijst label', { hasText: 'Hulpknop verbergen' }).locator('input');
  check(!(await hulp.isChecked()), 'zijpaneel toont de opgeslagen stand');
  await paneel.locator('#lijst details.ext-groep > summary', { hasText: 'Algemene interface' }).click();
  await hulp.check();
  await page.waitForTimeout(500);
  check(!(await page.locator('a.support-button').isVisible()), 'aanzetten in het zijpaneel verbergt de hulpknop weer');

  // Knop Extensie als schakelaar, met het echte zijpaneel: de eerdere klik heeft het geopend en paneel.js heeft zich
  // bij de achtergrond gemeld. Een klik sluit het (paneel.js doet window.close()), de volgende opent het weer.
  const panelen = () => sw.evaluate(() => openPanelen.size);
  const wachtPanelen = async (n) => { for (let i = 0; i < 30 && (await panelen()) !== n; i++) await page.waitForTimeout(100); return (await panelen()) === n; };
  check(await wachtPanelen(1), 'zijpaneel open en gemeld bij de achtergrond');
  await page.locator('li.ext-instellingen a').click();
  check(await wachtPanelen(0), 'klik op Extensie bij een open zijpaneel sluit het');
  await page.locator('li.ext-instellingen a').click();
  check(await wachtPanelen(1), 'volgende klik opent het zijpaneel weer');
  await page.locator('li.ext-instellingen a').click();
  check(await wachtPanelen(0), 'en weer dicht');

  // Kleuren van het zijpaneel volgen licht en donker van de browser
  const achtergrond = () => paneel.evaluate(() => {
    const [r, g, b] = getComputedStyle(document.body).backgroundColor.match(/\d+/g).map(Number);
    return (r + g + b) / 3;
  });
  await paneel.emulateMedia({ colorScheme: 'dark' });
  const donker = await achtergrond();
  await paneel.emulateMedia({ colorScheme: 'light' });
  const licht = await achtergrond();
  check(donker < 60 && licht > 200, `zijpaneel volgt licht en donker van de browser (donker ${Math.round(donker)}, licht ${Math.round(licht)})`);

  // ---------- Klassen op de startpagina ----------
  check((await page.locator('#ext-klassen').count()) === 0, 'geen klassenbalk op een andere pagina dan de startpagina');
  const start = await ctx.newPage();
  start.on('pageerror', (e) => check(false, `scriptfout op de startpagina: ${e.message}`));
  await start.goto('https://ma.simulise.com/@docent');
  const balk = start.locator('#ext-klassen');
  await balk.locator('a').first().waitFor({ timeout: 5000 }).catch(() => {});
  check(await start.evaluate(() => document.getElementById('ext-klassen')?.nextElementSibling?.classList.contains('grid')), 'klassenbalk staat boven de tegels');
  const links = await balk.locator('a').evaluateAll((as) => as.map((a) => [a.textContent, a.getAttribute('href')]));
  check(JSON.stringify(links) === JSON.stringify([
    ['RV1A', '/groups/school/id-rv1a/assignments?filters='], ['RV1B', '/groups/school/id-rv1b/assignments?filters='],
    ['RV2A', '/groups/school/id-rv2a/assignments?filters='], ['RV2B', '/groups/school/id-rv2b/assignments?filters='],
    ['RV3A', '/groups/school/id-rv3a/assignments?filters=']]), `knoppen linken naar de opdrachten van de juiste klas (${JSON.stringify(links)})`);
  check(!links.some(([, h]) => h.includes('oud-')), 'gearchiveerde klas met dezelfde naam wordt overgeslagen');
  const rv4a = balk.locator('span.klas');
  check((await rv4a.count()) === 1 && (await rv4a.textContent()) === 'RV4A', 'klas die je niet hebt staat er grijs bij (RV4A)');
  // Tweede keer: uit de cache, zonder nieuwe vraag aan Simulise
  const voor = vragen.filter((v) => v.naam === 'extKlassen').length;
  await start.reload();
  await balk.locator('a').first().waitFor({ timeout: 5000 }).catch(() => {});
  check(vragen.filter((v) => v.naam === 'extKlassen').length === voor && (await balk.locator('a').count()) === 5, 'klassen komen de tweede keer uit de cache');
  // Tandwiel: zelf kiezen welke klassen erin staan, ook B-versies.
  await balk.locator('.instel').click();
  const kies = balk.locator('.kies');
  await kies.locator('input[type=checkbox]').first().waitFor({ timeout: 5000 }).catch(() => {});
  const opties = await kies.locator('label').evaluateAll((ls) => ls.map((l) => [l.querySelector('input').value, l.querySelector('span').textContent, l.querySelector('input').checked]));
  check(opties.length === 7 && opties.some(([v, t]) => v === 'RV3B' && t === 'RV3B') && opties.some(([v, t]) => v === 'rv2b 2026-2027' && t === 'RV2B')
    && opties.filter(([, , aan]) => aan).map(([v]) => v).sort().join() === 'RV1A,RV1B,RV2A,RV3A,rv2b 2026-2027',
    `klassen kiezen: alle huidige groepen als keuze, standaard de bekende klassen aangevinkt (${JSON.stringify(opties)})`);
  await kies.locator('input[value="RV3B"]').check();
  await kies.locator('input[value="RV3A"]').uncheck();
  await kies.locator('.opslaan').click();
  await start.waitForFunction(() => [...document.querySelectorAll('#ext-klassen')].length === 1
    && [...document.getElementById('ext-klassen').shadowRoot.querySelectorAll('.klassen a')].some((a) => a.textContent === 'RV3B'), null, { timeout: 5000 }).catch(() => {});
  const keuzeLinks = await balk.locator('.klassen a').evaluateAll((as) => as.map((a) => [a.textContent, a.getAttribute('href')]));
  check(JSON.stringify(keuzeLinks) === JSON.stringify([
    ['RV1A', '/groups/school/id-rv1a/assignments?filters='], ['RV1B', '/groups/school/id-rv1b/assignments?filters='],
    ['RV2A', '/groups/school/id-rv2a/assignments?filters='], ['RV2B', '/groups/school/id-rv2b/assignments?filters='],
    ['RV3B', '/groups/school/id-rv3b/assignments?filters=']]),
    `klassen kiezen: eigen selectie op de balk, inclusief RV3B (${JSON.stringify(keuzeLinks)})`);
  check(JSON.stringify((await sw.evaluate(() => chrome.storage.sync.get('klassenKeuze'))).klassenKeuze) === JSON.stringify(['RV1A', 'RV1B', 'RV2A', 'rv2b 2026-2027', 'RV3B']),
    'klassen kiezen: selectie bewaard in chrome.storage.sync');
  await sw.evaluate(() => chrome.storage.sync.remove('klassenKeuze'));
  await start.waitForFunction(() => {
    const sh = document.getElementById('ext-klassen')?.shadowRoot;
    return sh && [...sh.querySelectorAll('.klassen a')].some((a) => a.textContent === 'RV3A') && ![...sh.querySelectorAll('.klassen a')].some((a) => a.textContent === 'RV3B');
  }, null, { timeout: 5000 }).catch(() => {});
  // Uitzetten in de instellingen
  await sw.evaluate(() => chrome.storage.sync.set({ klassen: false }));
  await start.waitForTimeout(300);
  check((await balk.count()) === 0, 'klassenbalk verdwijnt als de module uit gaat');
  await sw.evaluate(() => chrome.storage.sync.set({ klassen: true }));
  await balk.locator('a').first().waitFor({ timeout: 5000 }).catch(() => {});
  check((await balk.locator('a').count()) === 5, 'en komt terug als hij weer aan gaat');
  // Optie Klassen in het menu Aanpassen
  const itemK = start.locator('ul.dropdown-menu li.ext-menu-klassen');
  check((await itemK.count()) === 0, 'menu Aanpassen dicht: geen eigen item');
  await start.click('.dropdown-toggle');
  await itemK.waitFor({ timeout: 3000 }).catch(() => {});
  check((await itemK.textContent()).trim() === 'Klassen' && await itemK.locator('i.fa-eye').count() === 1, 'menu Aanpassen open: item Klassen met open oog (standaard aan)');
  await itemK.locator('a').click();
  await start.waitForTimeout(300);
  check((await balk.count()) === 0 && await itemK.locator('i.fa-eye-slash').count() === 1 && await start.locator('ul.dropdown-menu').count() === 1,
    'klik op Klassen: balk weg, oog doorgestreept, menu blijft open');
  check((await sw.evaluate(() => chrome.storage.sync.get('klassen'))).klassen === false, 'zelfde instelling als het zijpaneel');
  await start.click('.dropdown-toggle');
  await start.click('.dropdown-toggle');
  await itemK.waitFor({ timeout: 3000 }).catch(() => {});
  check(await itemK.locator('i.fa-eye-slash').count() === 1, 'menu opnieuw open: item staat er weer, nog steeds uit');
  await itemK.locator('a').click();
  await balk.locator('a').first().waitFor({ timeout: 5000 }).catch(() => {});
  check((await balk.locator('a').count()) === 5 && await itemK.locator('i.fa-eye').count() === 1, 'nog een klik: balk terug, open oog');
  await start.click('.dropdown-toggle');
  // Startpagina zonder actief menu-item Start, wel met de tegel Beoordelen: ook herkennen
  await start.evaluate(() => {
    document.querySelector('li[data-page="dashboard"]').classList.remove('active');
    document.querySelector('.s-card').insertAdjacentHTML('beforeend', '<a href="/assignments/assigned?filters=status:HANDED_IN">Beoordelen</a>');
    document.getElementById('ext-klassen')?.remove();
  });
  await balk.locator('a').first().waitFor({ timeout: 5000 }).catch(() => {});
  check((await balk.locator('a').count()) === 5, 'startpagina ook herkend aan de tegel Beoordelen');
  await start.evaluate(() => { document.querySelector('.s-card a').remove(); document.getElementById('ext-klassen')?.remove(); });
  await start.waitForTimeout(1200);
  check((await balk.count()) === 0, 'geen klassenbalk op een pagina met tegels die niet je startpagina is (zoals een studentprofiel)');
  await start.close();

  // ---------- Portfolio-links op de studentpagina ----------
  const pf = await ctx.newPage();
  pf.on('pageerror', (e) => check(false, `scriptfout op de studentpagina: ${e.message}`));
  await pf.goto('https://ma.simulise.com/@leerling');
  await pf.waitForFunction(() => document.querySelector('.panel table tr td:nth-child(2) > a')?.getAttribute('href'), null, { timeout: 5000 }).catch(() => {});
  const pfLinks = await pf.evaluate(() => [...document.querySelectorAll('.panel table tr')].map((tr) => [
    tr.querySelector('td:nth-child(2) > a')?.getAttribute('href'), tr.querySelector('.thumb-bl.avatar > a')?.getAttribute('href')]));
  check(JSON.stringify(pfLinks) === JSON.stringify([
    ['https://portfolio.simulise.com/@leerling/p/kunstkamer', 'https://portfolio.simulise.com/@leerling/p/kunstkamer'],
    ['https://portfolio.simulise.com/@leerling/p/m01-you-connect', 'https://portfolio.simulise.com/@leerling/p/m01-you-connect']]),
    `portfolio-links: items op de studentpagina linken naar hun eigen pagina (${JSON.stringify(pfLinks)})`);
  await sw.evaluate(() => chrome.storage.sync.set({ portfolioLinks: false }));
  await pf.waitForFunction(() => document.querySelector('.panel table tr td:nth-child(2) > a')?.getAttribute('href') === null, null, { timeout: 5000 }).catch(() => {});
  check(await pf.evaluate(() => document.querySelector('.panel table tr td:nth-child(2) > a')?.getAttribute('href') === null), 'portfolio-links: uit = links weer zonder href');
  await sw.evaluate(() => chrome.storage.sync.set({ portfolioLinks: true }));
  await pf.close();

  // ---------- Compacte opdrachtenpagina ----------
  const op = await ctx.newPage();
  op.on('pageerror', (e) => check(false, `scriptfout op de opdrachtenpagina: ${e.message}`));
  await op.goto('https://ma.simulise.com/groups/school/id-rv1a/assignments?filters=');
  await op.waitForFunction(() => document.documentElement.hasAttribute('data-ext-compact'), null, { timeout: 5000 }).catch(() => {});
  const maten = () => op.evaluate(() => ({
    kolom: document.querySelector('.rotated-header-container').getBoundingClientRect().width,
    rij: document.getElementById('rij').getBoundingClientRect().height,
    uitleg: getComputedStyle(document.querySelector('.td-small')).display,
  }));
  let m = await maten();
  check(m.kolom === 34 && m.rij < 51 && m.uitleg === 'none', `compact: smalle kolommen, lagere rijen, geen uitleg (${JSON.stringify(m)})`);
  const kopMaten = () => op.evaluate(() => { const k = document.querySelector('#content header.header-md');
    return { kop: Math.round(k.getBoundingClientRect().height), titel: Math.round(k.querySelector('.header-title').getBoundingClientRect().height),
      onder: getComputedStyle(document.getElementById('content-wrapper')).top }; });
  let km = await kopMaten();
  check(km.kop === 38 && km.titel === 38 && km.onder === '38px', `slank: paginakop met tabs 38px, blok eronder schuift mee (${JSON.stringify(km)})`);
  await sw.evaluate(() => chrome.storage.sync.set({ slank: false }));
  await op.waitForTimeout(300);
  km = await kopMaten();
  check(km.kop === 54 && km.onder === '54px', `slank uit: paginakop weer 54px (${JSON.stringify(km)})`);
  await sw.evaluate(() => chrome.storage.sync.set({ slank: true }));
  await sw.evaluate(() => chrome.storage.sync.set({ compact: false }));
  await op.waitForTimeout(300);
  m = await maten();
  check(m.kolom === 75 && m.rij >= 51 && m.uitleg === 'block', `compact uit: opdrachtenpagina weer zoals Simulise hem maakt (${JSON.stringify(m)})`);
  await sw.evaluate(() => chrome.storage.sync.set({ compact: true }));

  // ---------- Op deadline ----------
  const volgorde = () => op.evaluate(() => [...document.querySelectorAll('table.table-group-assignments-overview tbody tr')].map((r) => r.id || (r.querySelector('.divider-title') ? 'kop' : '?')).join());
  check(await volgorde() === 'kop,rij-b,rij-m,tussen,kop,rij,rij-x', `deadline: per sectie op deadline, zonder deadline onderaan (${await volgorde()})`);
  await sw.evaluate(() => chrome.storage.sync.set({ deadlineVolgorde: false }));
  await op.waitForTimeout(300);
  check(await volgorde() === 'kop,rij-m,rij-b,tussen,kop,rij,rij-x', `deadline uit: weer de volgorde van Simulise (${await volgorde()})`);
  await sw.evaluate(() => chrome.storage.sync.set({ deadlineVolgorde: true }));
  await op.waitForTimeout(300);

  // ---------- Leerlijnen bij beoordelingen ----------
  const llKleuren = () => op.evaluate(() => ['cel-vol', 'cel-weinig', 'cel-deels'].map((id) => document.getElementById(id).getAttribute('data-ext-ll')));
  await op.waitForFunction(() => document.querySelectorAll('td[data-ext-ll]').length === 3, null, { timeout: 5000 }).catch(() => {});
  check(JSON.stringify(await llKleuren()) === '["vol","weinig","deels"]', `leerlijnen: kleur naar deel gehaald, herkansing telt laatste poging (${JSON.stringify(await llKleuren())})`);
  const llVragen = vragen.filter((v) => v.naam === 'extLeerlijnen');
  check(llVragen.length === 3 && llVragen.every((v) => v.var.user.startsWith('@')), `leerlijnen: één vraag per afgeronde cel, gebruiker met @ (${llVragen.length})`);
  check(await op.evaluate(() => getComputedStyle(document.getElementById('cel-weinig')).backgroundColor) === 'rgb(246, 201, 196)', 'leerlijnen: minder dan de helft gehaald is rood');
  await op.hover('#cel-vol');
  await op.waitForTimeout(100);
  check(await op.evaluate(() => getComputedStyle(document.getElementById('cel-vol')).backgroundColor) === 'rgb(223, 240, 216)', 'leerlijnen: 100% blijft groen bij hover over de rij');
  await op.hover('#cel-deels');
  await op.waitForTimeout(200);
  const llKaart = await op.evaluate(() => document.getElementById('ext-leerlijnen')?.shadowRoot?.querySelector('.kaart')?.innerText || '');
  check(/2 van 3 leerlijnen gehaald/.test(llKaart) && /67%/.test(llKaart) && /3\. Ontwerpen[\s\S]*Nog niet aangetoond/.test(llKaart), `leerlijnen: venstertje bij aanwijzen met niveau per leerlijn (${JSON.stringify(llKaart)})`);
  check(vragen.find((v) => v.naam === 'extLeerlijnen')?.csrf === 'nep', 'brug gebruikt de headers van de app');
  check(!(await op.evaluate(() => document.getElementById('cel-open').hasAttribute('data-ext-ll'))) && !vragen.some((v) => v.var?.assignmentAssigned === 'a4'), 'leerlijnen: te beoordelen cel niet gekleurd en niet vooraf gevraagd');
  await op.hover('#cel-open');
  await op.waitForTimeout(300);
  const llOpen = await op.evaluate(() => document.getElementById('ext-leerlijnen')?.shadowRoot?.querySelector('.kaart')?.innerText || '');
  check(/1 van 3 leerlijnen al beoordeeld/.test(llOpen) && /Nog niet aangetoond \(vorige poging\)/.test(llOpen) && /3\. Ontwerpen[\s\S]*Nog niet beoordeeld/.test(llOpen), `leerlijnen: bij te beoordelen al beoordeelde leerlijnen, vorige poging apart (${JSON.stringify(llOpen)})`);
  await op.hover('#rij-x td.sticky');
  await op.waitForTimeout(100);
  check(await op.evaluate(() => getComputedStyle(document.getElementById('ext-leerlijnen')).display) === 'none', 'leerlijnen: venstertje weg buiten een beoordeling');
  await op.waitForTimeout(1300);
  const llOpslag = await sw.evaluate(() => chrome.storage.local.get('leerlijnenCache').then((x) => x.leerlijnenCache));
  const toast = await op.evaluate(() => { const h = document.getElementById('ext-leerlijnen-toast'); return h && { tekst: h.shadowRoot.querySelector('.tekst').textContent, weg: getComputedStyle(h).opacity }; });
  check(toast && /Leerlijnen bijgewerkt \(3\)/.test(toast.tekst) && toast.weg === '0', `leerlijnen: toast meldt klaar en verdwijnt (${JSON.stringify(toast)})`);
  check(Object.keys(llOpslag || {}).sort().join() === 'a1,a2,a3' && !JSON.stringify(llOpslag).includes('@s'), 'leerlijnen: uitslagen lokaal bewaard, zonder gebruikersnamen');
  await op.reload();
  await op.waitForFunction(() => document.querySelectorAll('td[data-ext-ll]').length === 3, null, { timeout: 5000 }).catch(() => {});
  check(vragen.filter((v) => v.naam === 'extLeerlijnen').length === 4 && JSON.stringify(await llKleuren()) === '["vol","weinig","deels"]', 'leerlijnen: na herladen uit de opslag, geen nieuwe vragen');
  await sw.evaluate(() => chrome.storage.local.get('leerlijnenCache').then(({ leerlijnenCache: c }) => { c.a2.t -= 13 * 3600 * 1000; return chrome.storage.local.set({ leerlijnenCache: c }); }));
  await op.reload();
  await op.waitForTimeout(1000);
  check(vragen.filter((v) => v.naam === 'extLeerlijnen').length === 5, 'leerlijnen: te oude uitslag op de achtergrond ververst');
  // Wit uit de opslag ("niets beoordeeld", bijv. afgerond vóór het beoordelen) terwijl er nu wel oordelen zijn: niet 12 uur
  // wit laten, maar meteen vers vragen.
  await sw.evaluate(() => chrome.storage.local.get('leerlijnenCache').then(({ leerlijnenCache: c }) => {
    c.a1 = { t: Date.now(), u: { regels: [
      { id: 'l1', naam: '1. Onderzoeken', fase: null, score: -1, oud: false, niveau: 'Niet beoordeeld', gehaald: false },
      { id: 'l2', naam: '2. Conceptualiseren', fase: null, score: -1, oud: false, niveau: 'Niet beoordeeld', gehaald: false }] } };
    return chrome.storage.local.set({ leerlijnenCache: c });
  }));
  const voorWit = vragen.filter((v) => v.var?.assignmentAssigned === 'a1').length;
  await op.reload();
  await op.waitForFunction(() => document.getElementById('cel-vol')?.getAttribute('data-ext-ll') === 'vol', null, { timeout: 5000 }).catch(() => {});
  check(await op.evaluate(() => document.getElementById('cel-vol').getAttribute('data-ext-ll')) === 'vol' && vragen.filter((v) => v.var?.assignmentAssigned === 'a1').length === voorWit + 1,
    'leerlijnen: witte uitslag uit de opslag wordt meteen vers gevraagd en krijgt zijn kleur');
  const voorKop = vragen.filter((v) => v.var?.assignmentAssigned === 'a3').length;
  const bk = await ctx.newPage();
  bk.on('pageerror', (e) => check(false, `scriptfout op het bekijkscherm: ${e.message}`));
  await bk.goto('https://ma.simulise.com/@s1/assignment/a3/review');
  await bk.waitForFunction(() => document.getElementById('ext-ll-kop')?.shadowRoot?.childElementCount, null, { timeout: 5000 }).catch(() => {});
  await bk.waitForTimeout(500);
  check(vragen.filter((v) => v.var?.assignmentAssigned === 'a3').length > voorKop, `leerlijnen: beoordeelscherm van een afgeronde opdracht vraagt vers (ook met een uitslag in de opslag) (${voorKop} -> ${vragen.filter((v) => v.var?.assignmentAssigned === 'a3').length})`);
  await bk.waitForFunction(() => document.querySelectorAll('.item[data-ext-ll]').length === 3, null, { timeout: 5000 }).catch(() => {});
  const bkKleur = await bk.evaluate(() => ({ ll: ['li-vol', 'li-weinig', 'li-open'].map((id) => document.getElementById(id).getAttribute('data-ext-ll')),
    bg: getComputedStyle(document.querySelector('#li-weinig .user-status')).backgroundColor }));
  check(JSON.stringify(bkKleur.ll) === '["vol","weinig",null]' && bkKleur.bg === 'rgb(246, 201, 196)', `leerlijnen: lijst op het bekijkscherm gekleurd (${JSON.stringify(bkKleur)})`);
  check(await bk.evaluate(() => !document.querySelector('.user-status[data-original-title]:not([data-original-title=""])')), 'leerlijnen: tooltip Afgerond van Simulise weg');
  await bk.hover('#li-nu .usercard');
  await bk.waitForTimeout(200);
  check(await bk.evaluate(() => document.getElementById('ext-leerlijnen')?.shadowRoot?.querySelector('.kaart')?.textContent) === 'Anna van Dijk', 'leerlijnen: volledige naam bij aanwijzen van de naam');
  await bk.hover('#li-open .user-status');
  await bk.waitForTimeout(300);
  const bkKaart = await bk.evaluate(() => document.getElementById('ext-leerlijnen')?.shadowRoot?.querySelector('.kaart')?.innerText || '');
  check(/1 van 3 leerlijnen al beoordeeld/.test(bkKaart), `leerlijnen: venstertje in de lijst op het bekijkscherm (${JSON.stringify(bkKaart)})`);
  const nu = await bk.evaluate(() => { const e = document.getElementById('li-nu'); return { kaart: getComputedStyle(e.querySelector('.usercard')).backgroundColor, naam: getComputedStyle(e.querySelector('.user-name')).color,
    status: getComputedStyle(e.querySelector('.user-status')).backgroundColor, ll: e.getAttribute('data-ext-ll'), hoog: Math.round(e.getBoundingClientRect().height) }; });
  check(nu.kaart === 'rgb(47, 111, 222)' && nu.naam === 'rgb(255, 255, 255)' && nu.ll === 'deels' && nu.status === 'rgb(251, 224, 191)' && nu.hoog === 26, `compact: huidige student blauw met witte naam, status in leerlijnkleur, rij 26px (${JSON.stringify(nu)})`);
  check(await bk.evaluate(() => { const e = document.querySelector('#li-nu .user-name'), s = getComputedStyle(e), st = getComputedStyle(document.querySelector('#li-nu .user-status'));
    return e.textContent.trim() === 'Anna van Dijk' && !e.hasAttribute('data-ext-kort') && s.textOverflow === 'ellipsis' && s.whiteSpace === 'nowrap'
      && s.overflow === 'hidden' && s.maxWidth === '100px' && parseFloat(st.width) === 28; }), 'compact: volledige naam, met CSS afgekapt, statusvakje smaller');

  // ---------- Sorteren van de studentenlijst ----------
  await bk.waitForFunction(() => document.querySelector('.ext-sorteer'), null, { timeout: 5000 }).catch(() => {});
  await bk.waitForTimeout(200);
  const sortVolgorde = () => bk.evaluate(() => [...document.querySelectorAll('.review-group-panel .groups-table > .item')]
    .sort((a, b) => (+getComputedStyle(a).order || 0) - (+getComputedStyle(b).order || 0)).map((e) => e.id));
  check(JSON.stringify(await sortVolgorde()) === '["li-weinig","li-nu","li-open","li-vol"]', `sorteren: standaard op achternaam (${JSON.stringify(await sortVolgorde())})`);
  await bk.selectOption('.ext-sorteer select', 'voornaam');
  await bk.waitForTimeout(100);
  check(JSON.stringify(await sortVolgorde()) === '["li-nu","li-vol","li-weinig","li-open"]', `sorteren: op voornaam (${JSON.stringify(await sortVolgorde())})`);
  await bk.selectOption('.ext-sorteer select', 'status');
  await bk.waitForTimeout(100);
  check(JSON.stringify(await sortVolgorde()) === '["li-vol","li-nu","li-weinig","li-open"]', `sorteren: op status/beoordeling (${JSON.stringify(await sortVolgorde())})`);
  await bk.click('.ext-sorteer button');
  await bk.waitForTimeout(100);
  check(JSON.stringify(await sortVolgorde()) === '["li-open","li-weinig","li-nu","li-vol"]', `sorteren: richting omkeren (${JSON.stringify(await sortVolgorde())})`);
  await bk.waitForFunction(() => document.getElementById('ext-ll-kop')?.shadowRoot?.querySelector('.kaart'), null, { timeout: 5000 }).catch(() => {});
  const kopKaart = await bk.evaluate(() => { const r = document.getElementById('ext-ll-kop')?.shadowRoot; return r && { tekst: r.querySelector('.titel')?.textContent, pct: r.querySelector('.ring b')?.textContent,
    soorten: [...r.querySelectorAll('.lijn')].map((l) => l.className.replace('lijn ', '')) }; });
  check(kopKaart?.tekst === '2 van 3 leerlijnen gehaald' && kopKaart.pct === '67%' && kopKaart.soorten.join() === 'goed,goed,mis', `leerlijnen: scorekaart in de kop met percentage en per leerlijn (${JSON.stringify(kopKaart)})`);
  const kopLink = await bk.evaluate(() => { const a = document.getElementById('ext-ll-kop').shadowRoot.querySelector('a.lijn'); return a && { href: a.getAttribute('href'), doel: a.target, cursor: getComputedStyle(a).cursor }; });
  check(/^\/@s1\/education\/aspect\/[^/]+\/phase\/\d+$/.test(kopLink?.href || '') && kopLink.doel === '_blank' && kopLink.cursor === 'pointer', `leerlijnen: leerlijn in de kop (handje) linkt naar de leerlijnpagina van de student, nieuw tabblad (${JSON.stringify(kopLink)})`);
  check(await bk.evaluate(() => { const k = document.getElementById('ext-ll-kop').getBoundingClientRect(), t = document.querySelector('.assignment-details h1').getBoundingClientRect(); return t.left - k.right >= 56; }), 'leerlijnen: scorekaart links, titel rechts, met ruimte ertussen');
  check(await bk.evaluate(() => getComputedStyle(document.getElementById('meer-inst')).display === 'none'), 'compact: knop Meer instellingen bekijken weg');
  await bk.waitForFunction(() => document.getElementById('ext-deadline'), null, { timeout: 5000 }).catch(() => {});
  const dl = await bk.evaluate(() => document.getElementById('ext-deadline')?.textContent);
  check(/^Deadline 5-10-2026 \d\d:45op tijd$/.test(dl || ''), `leerlijnen: deadline in de kop, op tijd ingeleverd (${dl})`);
  check(await bk.evaluate(() => getComputedStyle(document.getElementById('oms')).display) === 'none', 'compact: omschrijving standaard ingeklapt');
  await bk.click('h2[data-ext-klap]');
  await bk.waitForTimeout(200);
  check(await bk.evaluate(() => getComputedStyle(document.getElementById('oms')).display) !== 'none', 'compact: klik op Omschrijving klapt uit');

  // ---------- Teruggeven aangevinkt ----------
  await bk.waitForFunction(() => document.getElementById('terug')?.getAttribute('modelvalue') === '1', null, { timeout: 3000 }).catch(() => {});
  check(await bk.evaluate(() => document.getElementById('terug').getAttribute('modelvalue')) === '1', 'teruggeven: Portfolio opdracht teruggeven vanzelf aangevinkt op het beoordeelscherm');
  await bk.click('#terug');
  await bk.waitForTimeout(800);
  check(await bk.evaluate(() => document.getElementById('terug').getAttribute('modelvalue')) === '-1', 'teruggeven: zelf uitgezet blijft uit');

  // ---------- Checklist en feedback ----------
  const vw = await ctx.newPage();
  await vw.goto('https://ma.simulise.com/@s1/assignment/a3/view');
  await vw.waitForTimeout(1200);
  check(!(await vw.evaluate(() => document.getElementById('ext-checklist'))), 'checklist: niet op het bekijkscherm (/view), alleen bij beoordelen');
  await vw.close();
  const clR = () => document.getElementById('ext-checklist')?.shadowRoot;
  const cl = () => bk.evaluate(() => { const h = document.getElementById('ext-checklist'), k = h?.shadowRoot?.querySelector('.kaart');
    return k && { tabs: [...k.querySelectorAll('.tab')].map((t) => t.dataset.tab + ' ' + t.textContent), aan: k.querySelector('.tab.aan')?.dataset.tab,
      punten: [...k.querySelectorAll('label')].map((l) => l.textContent), af: [...k.querySelectorAll('input:checked')].map((i) => +i.dataset.n),
      crit: [...k.querySelectorAll('.crit')].map((c) => c.querySelector('.naam').textContent + ':' + (c.querySelector('button.aan')?.dataset.n || '-')),
      dicht: k.classList.contains('dicht'), rechts: innerWidth - h.getBoundingClientRect().right, pos: getComputedStyle(h).position }; });
  const klik = (sel) => bk.evaluate((s) => document.getElementById('ext-checklist').shadowRoot.querySelector(s).click(), sel);
  await bk.waitForFunction(() => document.getElementById('ext-checklist'), null, { timeout: 3000 }).catch(() => {});
  let lijst = await cl();
  check(lijst && JSON.stringify(lijst.punten) === '["1. Vijf schetsen","2. Een maquette","3. Reflectie"]' && JSON.stringify(lijst.tabs) === '["lijst 0/3","fb 0/4"]'
    && lijst.aan === 'lijst' && lijst.pos === 'fixed' && lijst.rechts < 40, `checklist: genummerde lijst uit de omschrijving rechtsboven, met tabblad Feedback (${JSON.stringify(lijst)})`);
  await klik('input[data-n="2"]');
  await bk.waitForTimeout(200);
  await bk.reload();
  await bk.waitForFunction(() => document.getElementById('ext-checklist'), null, { timeout: 3000 }).catch(() => {});
  lijst = await cl();
  check(lijst && JSON.stringify(lijst.af) === '[2]' && lijst.tabs[0] === 'lijst 1/3', `checklist: afvinken onthouden na herladen (${JSON.stringify(lijst)})`);
  await klik('.klap');
  await bk.waitForTimeout(100);
  check((await cl())?.dicht === true && !(await bk.evaluate(() => document.getElementById('ext-checklist').shadowRoot.querySelector('.inhoud').offsetHeight)), 'checklist: pijltje klapt het venster in');
  const inBalk = await bk.evaluate(() => { const h = document.getElementById('ext-checklist'), k = h.shadowRoot.querySelector('.kaart');
    const b = document.querySelector('#content header.header-md').getBoundingClientRect(), r = h.getBoundingClientRect();
    const s = getComputedStyle(k), t = getComputedStyle(k.querySelector('.tab'));
    return { attr: h.hasAttribute('data-ext-in-balk'), top: Math.round(r.top - b.top), hoogte: Math.round(r.height - b.height),
      rechts: Math.round(r.right - b.right), rand: s.borderRadius, schaduw: s.boxShadow, onder: s.borderBottomWidth,
      achtergrond: s.backgroundColor, tabRand: t.borderRadius, tabAchtergrond: t.backgroundColor }; });
  check(inBalk.attr && Math.abs(inBalk.top) < 2 && Math.abs(inBalk.hoogte) < 2 && Math.abs(inBalk.rechts) < 2
    && inBalk.rand === '0px' && inBalk.schaduw === 'none' && inBalk.onder === '0px' && inBalk.achtergrond === 'rgba(0, 0, 0, 0)'
    && inBalk.tabRand === '999px' && inBalk.tabAchtergrond !== 'rgba(0, 0, 0, 0)', `checklist: ingeklapt als pillen op de paginakop, zonder eigen blok (${JSON.stringify(inBalk)})`);
  await klik('.tab[data-tab="fb"]');
  await bk.waitForTimeout(100);
  lijst = await cl();
  check(!lijst.dicht && lijst.aan === 'fb' && JSON.stringify(lijst.crit) === '["Onderzoek:-","Concept:-","Ontwerp:-","Compleetheid:-"]'
    && await bk.evaluate(() => document.getElementById('ext-checklist').shadowRoot.querySelector('.klaar').disabled), `checklist: tabblad Feedback klapt uit, Klaar grijs zonder keuze (${JSON.stringify(lijst)})`);
  await klik('[data-crit="onderzoek"][data-n="3"]');
  await klik('[data-crit="compleet"][data-n="1"]');
  await klik('[data-crit="concept"][data-n="2"]');
  await klik('[data-crit="concept"][data-n="2"]'); // tweede klik zet hem weer uit
  await bk.waitForTimeout(100);
  lijst = await cl();
  check(JSON.stringify(lijst.crit) === '["Onderzoek:3","Concept:-","Ontwerp:-","Compleetheid:1"]' && lijst.tabs[1] === 'fb 2/4', `checklist: sterren aanklikken, zelfde ster weer leeg (${JSON.stringify(lijst)})`);
  await bk.fill('#fb-veld', 'Goed gedaan.');
  await klik('.klaar');
  await bk.waitForTimeout(200);
  const fbTekst = await bk.evaluate(() => ({ v: document.getElementById('fb-veld').value, input: window.__fbInput }));
  check(fbTekst.v === 'Onderzoek: je hebt een zeer compleet onderzoek gedaan.\nCompleetheid: niet alle onderdelen zijn ingeleverd. Dit mis ik nog: Vijf schetsen; Reflectie.'
    && fbTekst.input > 0, `checklist: Klaar maakt het feedbackveld leeg en zet de zinnen erin, met wat niet is afgevinkt (${JSON.stringify(fbTekst)})`);
  // Algemene opmerkingen: module vooraf uit de opdrachttitel, en achter de criteriuzinnen geplakt.
  await bk.evaluate(() => { document.querySelector('.assignment-details h1').textContent = 'RV26-M02-Kunstkamer-Pitstopweek'; });
  await klik('input[data-alg="portfolio"]');
  await bk.waitForTimeout(120);
  const moduleVeld = await bk.evaluate(() => document.getElementById('ext-checklist').shadowRoot.querySelector('.alg-module')?.value);
  await klik('input[data-alg="ziek"]');
  await klik('input[data-alg="teLaat"]');
  await bk.waitForTimeout(120);
  await klik('.klaar');
  await bk.waitForTimeout(200);
  const fbAlg = await bk.evaluate(() => document.getElementById('fb-veld').value);
  check(moduleVeld === 'M02 Kunstkamer' && fbAlg === 'Onderzoek: je hebt een zeer compleet onderzoek gedaan.\nCompleetheid: niet alle onderdelen zijn ingeleverd. Dit mis ik nog: Vijf schetsen; Reflectie.\nJe was ziek op het meetmoment, neem contact op met je SLBer.\nJe hebt geen portfolio pagina gekoppeld voor M02 Kunstkamer.\nJe hebt helaas te laat ingeleverd.',
    `checklist: algemene opmerkingen met module uit de titel, achter de sterren geplakt (${JSON.stringify({ moduleVeld, fbAlg })})`);
  await bk.waitForTimeout(2600);   // "Geplakt" laten terugvallen voor de volgende controles
  // Zoals docenten het vaak typen: "01 ...", zonder punt, met een losse <p> per regel en lege regels ertussen
  await bk.evaluate(() => { document.getElementById('oms').innerHTML = '<div data-block-type="SIMULISE__TEXT"><div><p>In week 4 heb je een pitstop gesprek.</p><p><br></p>'
    + '<p>De volgende bewijsstukken staan op je portfoliopagina.</p><p><br></p><p>01 Afspraken samenwerking</p><p>02 Debriefing</p><p>03 Werkblad &amp; Collage</p></div></div>'; });
  await bk.waitForTimeout(600);
  await klik('.tab[data-tab="lijst"]');
  lijst = await cl();
  check(lijst && JSON.stringify(lijst.punten) === '["1. Afspraken samenwerking","2. Debriefing","3. Werkblad & Collage"]' && lijst.tabs[0] === 'lijst 0/3',
    `checklist: nummers zonder punt ("01 ...") en een andere lijst begint opnieuw (${JSON.stringify(lijst)})`);
  await bk.evaluate(() => { document.getElementById('oms').innerHTML = '<p>Maak een presentatie van 5 minuten.</p><p>4 dia\'s, 2 video\'s.</p>'; });
  await bk.waitForTimeout(600);
  lijst = await cl();
  check(lijst && JSON.stringify(lijst.tabs) === '["fb 2/4"]', `checklist: zonder genummerde lijst alleen Feedback (${JSON.stringify(lijst)})`);
  await bk.evaluate(() => document.querySelector('#blok-fb .new-chat-item').remove());
  await bk.waitForTimeout(600);
  lijst = await cl();
  const kopie = await bk.evaluate(() => document.getElementById('ext-checklist')?.shadowRoot.querySelector('.klaar')?.textContent);
  check(lijst && JSON.stringify(lijst.tabs) === '["fb 2/4"]' && kopie === 'Kopiëren', `checklist: zonder feedbackveld blijft Feedback, Klaar wordt Kopiëren (${JSON.stringify({ tabs: lijst?.tabs, kopie })})`);
  check(await bk.evaluate(() => { const a = document.getElementById('blok-rubric').getBoundingClientRect(), b = document.getElementById('blok-fb').getBoundingClientRect(); return Math.abs(a.top - b.top) < 2 && b.left > a.right && a.width > 1.5 * b.width; }), 'compact: beoordelen breed, feedback smal ernaast');
  await bk.evaluate((h) => document.querySelector('.fluid-container-max-width').insertAdjacentHTML('beforeend', h), '<div class="d-flex flex-column radius-10 border-1 education-aspect-review-modal" style="position:absolute;width:302px"><div class="d-flex align-items-center flex-row"><div class="flex-grow-1 d-flex align-items-center"><div class="education-skill-phase-circle cursor-pointer without-border"><i class="fas fa-ban"></i></div><div class="tooltip fade top in">Op koers</div><div id="niv-nog" class="education-skill-phase-circle cursor-pointer"></div><div id="niv-op" class="education-skill-phase-circle cursor-pointer"></div><div id="niv-boven" class="education-skill-phase-circle cursor-pointer" style="background-color: rgb(0, 141, 111);"></div></div><div class="cursor-pointer">GO</div><div class="cursor-pointer text-muted cursor-not-allowed"><i class="fas fa-repeat"></i></div><div id="niv-sluit" class="radius-top-right-10 cursor-pointer" onclick="this.closest(\'.education-aspect-review-modal\').remove()"><div class="modal-close-button"><i class="far fa-trash-alt"></i></div></div></div></div>');
  await bk.waitForTimeout(400);
  const niv = await bk.evaluate(() => { const s = (id) => getComputedStyle(document.getElementById(id));
    return { nog: s('niv-nog').backgroundColor, op: s('niv-op').backgroundColor, opVaag: s('niv-op').opacity, boven: s('niv-boven').backgroundColor, rand: s('niv-boven').boxShadow, maat: document.getElementById('niv-op').offsetWidth }; });
  check(niv.op === 'rgb(40, 181, 151)' && niv.nog === 'rgb(212, 212, 212)' && niv.opVaag === '0.45' && niv.boven === 'rgb(0, 141, 111)' && /rgb\(46, 51, 65\) 0px 0px 0px 4px/.test(niv.rand) && niv.maat === 20, `compact: niveaus in het beoordeelpopupje in de leerlijnkleur (teruggerekend), tooltip ertussen telt niet mee, gekozen met rand, de rest vager (${JSON.stringify(niv)})`);
  check(await bk.evaluate(() => document.getElementById('niv-sluit').title === 'Sluiten' && getComputedStyle(document.querySelector('.modal-close-button'), '::after').content === '"\u2715"'), 'compact: prullenbak van het popupje is een kruisje met tooltip Sluiten');
  const pb = await bk.locator('#niv-op').boundingBox();
  await bk.mouse.move(pb.x + 5, pb.y + 5); await bk.mouse.down(); await bk.mouse.move(pb.x + 5, pb.y + 260); await bk.mouse.up();
  check(await bk.locator('.education-aspect-review-modal').count() === 1, 'compact: slepen vanuit het popupje naar buiten sluit het niet');
  await bk.mouse.click(pb.x + 5, pb.y + 260);
  check(await bk.locator('.education-aspect-review-modal').count() === 0, 'compact: klik buiten het popupje sluit het (via de sluitknop van Simulise)');
  // Kleur uit het web: paars label rechtsboven in een canvas, klik in dat vak, daarna opent het popupje (zonder keuze).
  await bk.evaluate(() => { const c = document.createElement('canvas'); c.id = 'web'; c.width = 300; c.height = 200; c.style.cssText = 'position:fixed;left:0;top:0;width:300px;height:200px;z-index:9';
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 300, 200); x.fillStyle = 'rgb(211, 117, 255)'; x.fillRect(200, 10, 40, 14); document.body.append(c); });
  await bk.mouse.click(175, 80);
  await bk.evaluate((h) => { document.getElementById('web').remove(); document.querySelector('.fluid-container-max-width').insertAdjacentHTML('beforeend', h.replace(' style="background-color: rgb(0, 141, 111);"', '')); }, '<div class="d-flex flex-column radius-10 border-1 education-aspect-review-modal" style="position:absolute;width:302px"><div class="d-flex align-items-center flex-row"><div class="flex-grow-1 d-flex align-items-center"><div class="education-skill-phase-circle cursor-pointer without-border"><i class="fas fa-ban"></i></div><div class="tooltip fade top in">Op koers</div><div id="niv-nog" class="education-skill-phase-circle cursor-pointer"></div><div id="niv-op" class="education-skill-phase-circle cursor-pointer"></div><div id="niv-boven" class="education-skill-phase-circle cursor-pointer" style="background-color: rgb(0, 141, 111);"></div></div><div class="cursor-pointer">GO</div><div class="cursor-pointer text-muted cursor-not-allowed"><i class="fas fa-repeat"></i></div><div id="niv-sluit" class="radius-top-right-10 cursor-pointer" onclick="this.closest(\'.education-aspect-review-modal\').remove()"><div class="modal-close-button"><i class="far fa-trash-alt"></i></div></div></div></div>');
  await bk.waitForTimeout(400);
  const paars = await bk.evaluate(() => getComputedStyle(document.getElementById('niv-op')).backgroundColor);
  check(paars === 'rgb(211, 117, 255)', `compact: popupje neemt de leerlijnkleur van het label in het web over, ook zonder keuze (${paars})`);
  // Leerlijnenweb (web.js, world MAIN): nagebootste Chart.js-grafiek in een Vue-component (prod: alleen _vnode), in een
  // kolom van 2/3 zoals op de echte pagina. Verwacht: volle breedte, eigen marge en hoogte, korte namen; uit = terug.
  await bk.evaluate(() => {
    document.querySelector('.fluid-container-max-width').insertAdjacentHTML('beforeend', '<div id="blok-web" class="spacing-bottom-30"><h2>Beoordelen</h2><div class="rounded-content-wrapper white" style="width:700px"><div id="web-kol" class="col-12 col-lg-8 col-md-10 mx-auto" style="width:66%;max-width:66%"><div><div style="position:relative"><canvas id="web2"></canvas></div></div></div></div></div>');
    const c = document.getElementById('web2'); c.$chartjs = { initial: {} };
    const namen = ['1. Onderzoeken', '7. Beroepshouding', 'Burgerschap'];
    class NepChart { static getChart(x) { return x === c ? window.__nepChart : undefined; }
      resize() { this.canvas.style.height = this.canvas.parentElement.style.height; } update() { this.geteld = (this.geteld || 0) + 1; } }
    const ch = new NepChart(); ch.canvas = c;
    ch.config = { options: { aspectRatio: 2, maintainAspectRatio: true, layout: { padding: { top: 50, right: 100, bottom: 50, left: 100 } },
      onClick: () => { window.__simVak = (window.__simVak || 0) + 1; },
      plugins: { datalabels: { formatter: (v, ctx) => namen[ctx.dataIndex], listeners: { click: () => { window.__simKlik = 1; } } } } } };
    ch.data = { labels: namen };
    window.__nepChart = ch;
    const app = document.createElement('section'); app.setAttribute('data-v-app', ''); app.__vue_app__ = {};
    document.body.append(app); app.append(document.querySelector('.fluid-container-max-width').parentElement);
    const anders = { component: { subTree: { el: document.createElement('div'), children: [] }, proxy: {} } };
    app._vnode = { children: [anders, { component: { subTree: { el: app, children: [{ component: { subTree: { el: c.parentElement, children: [] }, proxy: { chart: ch, aspectIdIndexMap: ['ll-ond', 'll-ber', 'll-bur'], context: { diagram: { phaseCount: 5 } } } } }] }, proxy: {} } }] };
  });
  await bk.waitForTimeout(900);
  const web = () => bk.evaluate(() => { const ch = window.__nepChart, f = ch.config.options.plugins.datalabels.formatter;
    return { kol: Math.round(document.getElementById('web-kol').getBoundingClientRect().width), vak: document.getElementById('web2').parentElement.style.height,
      marge: ch.config.options.layout.padding, ar: ch.config.options.maintainAspectRatio, namen: [0, 1, 2].map((i) => f(null, { dataIndex: i })) }; });
  let w = await web();
  check(w.kol > 650 && w.vak === '500px' && w.marge.left === 85 && w.marge.top === 40 && w.ar === false && JSON.stringify(w.namen) === '["1. OND","7. BER","Burgerschap"]',
    `web: volle breedte, eigen marge en hoogte, korte namen (alleen met nummer) (${JSON.stringify(w)})`);
  const labelKlik = await bk.evaluate(() => { const L = window.__nepChart.config.options.plugins.datalabels.listeners, open = window.open, weg = [];
    window.open = (u, doel) => { weg.push(u + ' ' + doel); return null; };
    L.enter({ dataIndex: 1 }); const cursor = window.__nepChart.canvas.style.cursor; L.click({ dataIndex: 1 }); L.leave({ dataIndex: 1 });
    window.open = open; return { weg, cursor, na: window.__nepChart.canvas.style.cursor, sim: window.__simKlik || 0 }; });
  check(JSON.stringify(labelKlik.weg) === '["/@s1/education/aspect/ll-ber/phase/1 _blank"]' && labelKlik.cursor === 'pointer' && labelKlik.na === '' && !labelKlik.sim,
    `web: label aanwijzen = handje, klik = stap-pagina van die leerlijn in een nieuw tabblad (M1 = stap 1), niet de link van Simulise (${JSON.stringify(labelKlik)})`);
  // Klik op een vakje in het web: al beoordeeld bij deze opdracht = eigen popupje met terugtrekken; anders gewoon Simulise.
  const vakKlik = (index, datasetIndex) => bk.evaluate(([i, d]) => window.__nepChart.config.options.onClick({ native: { clientX: 200, clientY: 200 } }, [{ index: i, datasetIndex: d }], window.__nepChart), [index, datasetIndex]);
  await vakKlik(1, 4);   // 7. BER, stap 1: geen oordeel
  await bk.waitForTimeout(400);
  check(await bk.evaluate(() => !document.getElementById('ext-web-oordeel') && window.__simVak === 1), 'web: klik op vakje zonder oordeel = gewoon Simulise');
  await vakKlik(0, 4);   // 1. OND, stap 1 (phaseCount 5 - 4): oordeel bij deze opdracht
  await bk.waitForFunction(() => document.getElementById('ext-web-oordeel'), null, { timeout: 3000 }).catch(() => {});
  const pop = await bk.evaluate(() => { const r = document.getElementById('ext-web-oordeel')?.shadowRoot; return r && { kop: r.querySelector('.kop b').textContent, stap: r.querySelector('.kop small').textContent, rijen: [...r.querySelectorAll('.rij .t')].map((x) => x.textContent), sim: window.__simVak }; });
  check(pop && pop.kop === '1. Onderzoeken' && pop.stap === 'stap 1' && JSON.stringify(pop.rijen) === '["Beoordeling 07-10-2026: Op koers"]' && pop.sim === 1,
    `web: klik op beoordeeld vakje = popupje met alleen het oordeel van deze opdracht, Simulise niet aangeroepen (${JSON.stringify(pop)})`);
  await bk.evaluate(() => { window.__herlaad = 0; const r = document.getElementById('ext-web-oordeel').shadowRoot; r.querySelector('.terug').click(); });
  const nogNiets = vragen.filter((v) => v.naam === 'userAspectReviewDelete').length;
  check(nogNiets === 0 && await bk.evaluate(() => !!document.getElementById('ext-web-oordeel').shadowRoot.querySelector('.zeker')), 'web: terugtrekken vraagt eerst bevestiging, nog niets verstuurd');
  await bk.evaluate(() => { window.__extHerlaad = () => { window.__herlaad = 1; }; document.getElementById('ext-web-oordeel').shadowRoot.querySelector('.zeker').click(); });
  await bk.waitForTimeout(600);
  const weg = vragen.filter((v) => v.naam === 'userAspectReviewDelete');
  check(weg.length === 1 && weg[0].var?.input?.id === 'r9' && /Teruggetrokken/.test(await bk.evaluate(() => document.getElementById('ext-web-oordeel')?.shadowRoot.querySelector('.melding').textContent)),
    `web: bevestigd = userAspectReviewDelete met het id van dat oordeel (${JSON.stringify(weg.map((v) => v.var))})`);
  await bk.waitForTimeout(400);
  check(await bk.evaluate(() => window.__herlaad === 1 && JSON.parse(sessionStorage.getItem('extScroll') || '{}').pad === location.pathname), 'web: na terugtrekken wordt de pagina herladen, scrollpositie bewaard');
  await bk.evaluate(() => document.getElementById('ext-web-oordeel')?.remove());
  await sw.evaluate(() => chrome.storage.sync.set({ compact: false }));
  await bk.waitForTimeout(900);
  w = await web();
  w.simVak = await bk.evaluate(() => { const v = window.__simVak; window.__nepChart.config.options.onClick({}, [{ index: 0, datasetIndex: 4 }]); return window.__simVak - v; });
  w.simKlik = await bk.evaluate(() => { window.__nepChart.config.options.plugins.datalabels.listeners.click({ dataIndex: 0 }); return window.__simKlik || 0; });
  check(w.kol < 480 && w.vak === '' && w.marge.left === 100 && w.ar === true && w.namen[0] === '1. Onderzoeken' && w.simKlik === 1 && w.simVak === 1, `web: compact uit = grafiek zoals Simulise hem maakt (${JSON.stringify(w)})`);
  await sw.evaluate(() => chrome.storage.sync.set({ compact: true }));
  await bk.waitForTimeout(300);
  if (process.env.FOTO) await bk.screenshot({ path: process.env.FOTO, clip: { x: 0, y: 0, width: 900, height: 330 } });
  await bk.close();
  // Alles "Niet beoordeeld", met een lege uitslag in de opslag van vóór het beoordelen: de kop vraagt vers en toont de leerlijnen grijs.
  await sw.evaluate(async () => { const { leerlijnenCache: c = {} } = await chrome.storage.local.get('leerlijnenCache'); c.a5 = { t: Date.now(), u: null }; await chrome.storage.local.set({ leerlijnenCache: c }); });
  const nb = await ctx.newPage();
  await nb.goto('https://ma.simulise.com/@s1/assignment/a5/review');
  await nb.waitForFunction(() => document.getElementById('ext-ll-kop')?.shadowRoot?.querySelector('.titel'), null, { timeout: 5000 }).catch(() => {});
  const nbKop = await nb.evaluate(() => { const r = document.getElementById('ext-ll-kop')?.shadowRoot; return r && { titel: r.querySelector('.titel')?.textContent || r.textContent.slice(-60), ring: r.querySelector('.ring b')?.textContent, soorten: [...r.querySelectorAll('.lijn')].map((l) => l.className.replace('lijn ', '')) }; });
  check(nbKop?.titel === '3 leerlijnen, geen beoordeeld' && nbKop.ring === '–' && nbKop.soorten.join() === 'grijs,grijs,grijs', `leerlijnen: alles Niet beoordeeld = leerlijnen grijs, niet "Geen leerlijnen" (ook met lege opslag) (${JSON.stringify(nbKop)})`);
  await nb.close();
  await sw.evaluate(() => chrome.storage.sync.set({ leerlijnen: false }));
  await op.waitForTimeout(300);
  check(await op.evaluate(() => !document.querySelector('td[data-ext-ll], #ext-leerlijnen')), 'leerlijnen uit: kleuren van Simulise terug, geen venstertje');
  await sw.evaluate(() => chrome.storage.sync.set({ leerlijnen: true }));

  const zichtbaar = (id) => op.evaluate((id) => getComputedStyle(document.getElementById(id)).display !== 'none', id);

  // ---------- Rapport en leerlijnenoverzicht ----------
  const knopR = op.locator('table.table-group-assignments-overview thead th:first-child .ext-rapport-knop');
  await knopR.waitFor({ timeout: 5000 }).catch(() => {});
  check(await knopR.count() === 1, 'rapport: knop in het hoekvak van de tabel');
  await knopR.click();
  check(await op.evaluate(() => [...document.querySelectorAll('#ext-rapport-menu button')].map((b) => b.dataset.soort).join()) === 'rapport,leerlijnen',
    'rapport: keuzemenu met rapport per student en leerlijnenoverzicht');
  const [rapport] = await Promise.all([ctx.waitForEvent('page', { timeout: 10000 }), op.locator('#ext-rapport-menu [data-soort="rapport"]').click()]);
  await rapport.waitForSelector('#balk select', { timeout: 15000 }).catch(() => {});
  const rp = await rapport.evaluate(() => ({
    paginas: document.querySelectorAll('.pagina').length,
    namen: [...document.querySelectorAll('.pagina h1')].map((h) => h.textContent).join('|'),
    secties: [...document.querySelector('.pagina').querySelectorAll('h2')].map((h) => h.textContent).join('|'),
    eerste: document.getElementById('inhoud').textContent,
    lijnen: document.querySelector('.pagina td.n-1') ? 1 : 0,
    opties: document.querySelectorAll('#balk option').length,
  }));
  check(rp.paginas === 2 && rp.namen === 'Student Een|Student Twee' && rp.opties === 3, `rapport: één pagina per student en een keuzelijst (${JSON.stringify(rp)})`);
  check(rp.secties === 'Leerlijnen|Opmerkingen docent' && /Op koers/.test(rp.eerste) && /Te beoordelen/.test(rp.eerste) && rp.lijnen === 1, `rapport: tabel leerlijnen x opdrachten met niveau en status (${JSON.stringify(rp)})`);
  if (process.env.RAPPORT_SHOT) { await rapport.selectOption('#balk select', '0'); await rapport.screenshot({ path: process.env.RAPPORT_SHOT.replace('.png', '-1.png'), fullPage: true }); }
  await rapport.selectOption('#balk select', '1');
  check(await rapport.evaluate(() => [...document.querySelectorAll('.pagina')].map((p) => p.hidden).join()) === 'true,false', 'rapport: één student kiezen verbergt de rest');
  if (process.env.RAPPORT_SHOT) await rapport.screenshot({ path: process.env.RAPPORT_SHOT, fullPage: true });
  await rapport.close();

  await knopR.click();
  const [llov] = await Promise.all([ctx.waitForEvent('page', { timeout: 10000 }), op.locator('#ext-rapport-menu [data-soort="leerlijnen"]').click()]);
  await llov.waitForSelector('.klastabel', { timeout: 15000 }).catch(() => {});
  const lv = await llov.evaluate(() => ({
    koppen: [...document.querySelectorAll('.klastabel tr:first-child th')].slice(1).map((x) => x.textContent).join('|'),
    een: [...[...document.querySelectorAll('.klastabel tr')][1].cells].slice(1).map((x) => `${x.className}|${x.textContent}`).join(';'),
    twee: [...[...document.querySelectorAll('.klastabel tr')][2].cells].slice(1).map((x) => `${x.className}|${x.textContent}`).join(';'),
    leg: [...document.querySelectorAll('.legenda-item')].map((x) => x.textContent).join('|'),
    tabelTekst: document.querySelector('.klastabel').textContent,
  }));
  check(lv.koppen === '1. Onderzoeken|2. Conceptualiseren|3. Ontwerpen' && lv.een === 'stapcel n-1|Stap 2;stapcel n-1|Stap 1;stapcel n-0|Stap 1'
    && lv.twee === 'stapcel n-1|Stap 1;stapcel n-0|Stap 1;stapcel n-0|Stap 1' && !/Boven verwachting|Op koers|Nog niet aangetoond/.test(lv.tabelTekst),
    `leerlijnenoverzicht: meest recente niveau (niet hoogste) met alleen kleur en stap in de cel (${JSON.stringify(lv)})`);
  check(lv.leg === 'Boven verwachting|Op koers|Nog niet aangetoond|Niet beoordeeld|Geen gegevens',
    `leerlijnenoverzicht: legenda onderaan met de kleuren (${JSON.stringify(lv.leg)})`);
  await llov.close();

  // ---------- Inlevergedrag: dashboard en csv ----------
  const knopD = op.locator('table.table-group-assignments-overview thead th:first-child .ext-data-knop');
  check(await knopD.count() === 1 && await op.locator('thead th:first-child .ext-rapport-knop').count() === 1, 'inlevergedrag: data-knop naast de rapportknop');
  const [dataTab] = await Promise.all([ctx.waitForEvent('page', { timeout: 10000 }), knopD.click()]);
  dataTab.on('pageerror', (e) => check(false, `scriptfout in het dashboard: ${e.message}`));
  await dataTab.waitForSelector('.kaarten .dash-kaart', { timeout: 15000 }).catch(() => {});
  const db = await dataTab.evaluate(() => ({
    kaarten: [...document.querySelectorAll('.dash-kaart')].map((k) => [k.querySelector('.label').textContent, k.querySelector('.waarde').textContent]),
    panelen: [...document.querySelectorAll('.dash-paneel h2')].map((h) => h.textContent),
    rijen: [...document.querySelectorAll('.balken')].map((x) => x.querySelectorAll('.balk-rij').length),
    segmenten: document.querySelectorAll('.balk-spoor .stapel .seg').length,
    laat: [...document.querySelectorAll('.laat-lijst li')].map((li) => li.textContent),
    hist: [...document.querySelectorAll('.hist-waarde')].map((x) => x.textContent),
    export: document.querySelector('#balk button')?.textContent,
    breed: document.querySelector('.balk-spoor .stapel')?.getBoundingClientRect().width > 10,
    ingeleverdSub: document.querySelector('.dash-kaart:nth-child(3) .sub')?.textContent,
  }));
  check(db.kaarten.map(([l]) => l).join() === 'Studenten,Opdrachten,Ingeleverd,Op tijd,Te laat,Niet ingeleverd,Nog open'
    && db.kaarten.map(([, w]) => w).join() === '2,4,4,3,1,2,2' && db.ingeleverdSub === '50% ingeleverd',
    `inlevergedrag: samenvatting met aantallen en percentage ingeleverd (${JSON.stringify({ kaarten: db.kaarten, sub: db.ingeleverdSub })})`);
  check(JSON.stringify(db.panelen) === '["Per opdracht","Per student","Moment van inleveren","Te laat ingeleverd"]'
    && JSON.stringify(db.rijen) === '[4,2]' && db.segmenten > 0 && db.breed, `inlevergedrag: balken per opdracht en per student (${JSON.stringify(db)})`);
  check(db.hist.join() === '0,3,0,0,0,1,0' && db.laat.length === 1 && db.laat[0].includes('Student Twee')
    && db.laat[0].includes('RV26-M02-Kunstkamer-Pitstopweek') && /1,7 dagen te laat/.test(db.laat[0]),
    `inlevergedrag: histogram en te late inlevering (${JSON.stringify({ hist: db.hist, laat: db.laat })})`);
  check(db.export === 'Export csv', 'inlevergedrag: exportknop in het dashboard');
  const fbData = await dataTab.evaluate(() => ({
    boven: (() => { const f = document.querySelector('.dash-filter'), k = document.querySelector('.kaarten');
      return !!(f && k && (f.compareDocumentPosition(k) & Node.DOCUMENT_POSITION_FOLLOWING)); })(),
    nu: document.querySelector('.dash-filter .klassen span.klas.nu')?.textContent,
    links: document.querySelectorAll('.dash-filter a').length,
    modules: [...document.querySelectorAll('.dash-filter .modules button')].map((b) => [b.textContent, b.getAttribute('aria-pressed')]),
    telling: document.querySelector('.dash-filter .telling')?.textContent,
  }));
  check(fbData.boven && fbData.nu === 'Groepen' && fbData.links === 0
    && JSON.stringify(fbData.modules) === '[["Alle","true"],["M01","false"],["M02","false"]]' && fbData.telling === '',
    `inlevergedrag: filterbalk boven het dashboard met klas als label en modules (${JSON.stringify(fbData)})`);
  await dataTab.click('.dash-filter .modules button[data-code="M01"]');
  await dataTab.waitForFunction(() => document.querySelector('.dash-filter .telling')?.textContent === '1 van 4 opdrachten', null, { timeout: 3000 }).catch(() => {});
  const fbM01 = await dataTab.evaluate(() => ({
    kaarten: [...document.querySelectorAll('.dash-kaart')].map((k) => [k.querySelector('.label').textContent, k.querySelector('.waarde').textContent]),
    rij: document.querySelectorAll('.balken')[0]?.querySelectorAll('.balk-rij').length,
    telling: document.querySelector('.dash-filter .telling')?.textContent,
    pressed: [...document.querySelectorAll('.dash-filter .modules button')].map((b) => b.getAttribute('aria-pressed')),
  }));
  check(fbM01.rij === 1 && fbM01.telling === '1 van 4 opdrachten' && JSON.stringify(fbM01.pressed) === '["false","true","false"]'
    && JSON.stringify(fbM01.kaarten.map(([l, w]) => l + w)) === '["Studenten2","Opdrachten1","Ingeleverd2","Op tijd2","Te laat0","Niet ingeleverd0","Nog open0"]',
    `inlevergedrag: filter M01 werkt op de hele data-pagina (${JSON.stringify(fbM01)})`);
  await dataTab.click('.dash-filter .modules button[data-code="M02"]');
  await dataTab.waitForFunction(() => document.querySelector('.dash-filter .telling')?.textContent === '2 van 4 opdrachten', null, { timeout: 3000 }).catch(() => {});
  const fbM02 = await dataTab.evaluate(() => ({
    rij: document.querySelectorAll('.balken')[0]?.querySelectorAll('.balk-rij').length,
    late: document.querySelectorAll('.laat-lijst li').length,
    telling: document.querySelector('.dash-filter .telling')?.textContent,
  }));
  check(fbM02.rij === 2 && fbM02.late === 1 && fbM02.telling === '2 van 4 opdrachten', `inlevergedrag: meerdere modules tegelijk (${JSON.stringify(fbM02)})`);
  await dataTab.click('.dash-filter .modules button');
  await dataTab.waitForFunction(() => document.querySelectorAll('.dash-filter .modules button')[1]?.getAttribute('aria-pressed') === 'false'
    && !document.querySelector('.dash-filter .telling')?.textContent, null, { timeout: 3000 }).catch(() => {});
  const fbAlle = await dataTab.evaluate(() => ({
    kaarten: [...document.querySelectorAll('.dash-kaart')].map((k) => [k.querySelector('.label').textContent, k.querySelector('.waarde').textContent]),
    rij: document.querySelectorAll('.balken')[0]?.querySelectorAll('.balk-rij').length,
  }));
  check(fbAlle.rij === 4 && JSON.stringify(fbAlle.kaarten.map(([l, w]) => l + w)) === '["Studenten2","Opdrachten4","Ingeleverd4","Op tijd3","Te laat1","Niet ingeleverd2","Nog open2"]',
    `inlevergedrag: Alle zet de filter weer uit (${JSON.stringify(fbAlle)})`);
  const [download] = await Promise.all([dataTab.waitForEvent('download', { timeout: 5000 }).catch(() => null), dataTab.click('#balk button')]);
  let csv = '';
  if (download) csv = fs.readFileSync(await download.path(), 'utf8').replace(/^\uFEFF/, '');
  const regels = csv.split(/\r?\n/);
  check(download && /^inlevergedrag-Groepen-\d{4}-\d{2}-\d{2}\.csv$/.test(download.suggestedFilename()) && regels.length === 9
    && regels[0] === 'Klas;Student;Sectie;Opdracht;Deadline;Status;Ingeleverd;Te laat;Dagen t.o.v. deadline;Categorie'
    && regels.some((r) => r.startsWith('Groepen;Student Twee;Opdrachten;RV26-M02-Kunstkamer-Pitstopweek;')
      && /;\d\d-\d\d-2026 \d\d:45;Te beoordelen;\d\d-\d\d-2026 \d\d:30;ja;1,7;Te laat$/.test(r))
    && regels.some((r) => r.includes(';Op tijd') && /;nee;-?\d+,\d;Op tijd$/.test(r))
    && regels.some((r) => r.includes(';niet ingeleverd') === false && r.includes(';Niet ingeleverd')),
    `inlevergedrag: csv-export met alle cellen, deadline, inlevermoment en categorie (${JSON.stringify({ naam: download?.suggestedFilename(), regels: regels.slice(0, 3) })})`);
  await dataTab.close();

  // ---------- Eigen filterbalk ----------
  const fb = op.locator('#ext-filterbalk');
  await fb.locator('.klassen a').first().waitFor({ timeout: 5000 }).catch(() => {});
  check(await op.evaluate(() => getComputedStyle(document.querySelector('.selectize-eloGroupAssignments').closest('.row')).display === 'none'), 'filterbalk van Simulise verborgen');
  check(await op.evaluate(() => document.getElementById('ext-filterbalk')?.nextElementSibling?.querySelector('.selectize-eloGroupAssignments') != null), 'eigen filterbalk staat op die plek');
  const fbKlassen = await fb.locator('.klassen a').evaluateAll((as) => as.map((a) => [a.textContent, a.className]));
  check(JSON.stringify(fbKlassen) === JSON.stringify([['RV1A', 'nu'], ['RV1B', ''], ['RV2A', ''], ['RV2B', ''], ['RV3A', '']]), `filterbalk: klassen van de startpagina, huidige klas gemarkeerd (${JSON.stringify(fbKlassen)})`);
  const fbKnoppen = await fb.locator('.modules button').allTextContents();
  check(JSON.stringify(fbKnoppen) === JSON.stringify(['Alle', 'M01', 'M02']), `filterbalk: M-codes uit de titels (${JSON.stringify(fbKnoppen)})`);
  await fb.locator('.modules button', { hasText: 'M02' }).click();
  check(await zichtbaar('rij') && !(await zichtbaar('rij-m')) && !(await zichtbaar('rij-b')) && !(await zichtbaar('rij-x')), 'M02 aan: alleen het RV-meetmoment van M02');
  check(!(await op.evaluate(() => getComputedStyle(document.querySelector('tr.active')).display !== 'none')) && !(await zichtbaar('tussen')), 'lege sectie Meetmomenten verdwijnt met zijn tussenrij');
  check((await fb.locator('.telling').textContent()) === '1 van 4 opdrachten', `telling (${await fb.locator('.telling').textContent()})`);
  const [filterTab] = await Promise.all([ctx.waitForEvent('page', { timeout: 10000 }), op.locator('thead th:first-child .ext-data-knop').click()]);
  await filterTab.waitForSelector('.kaarten .dash-kaart', { timeout: 15000 }).catch(() => {});
  const fDash = await filterTab.evaluate(() => ({
    opdrachten: [...document.querySelectorAll('.dash-kaart')].find((k) => k.querySelector('.label').textContent === 'Opdrachten')?.querySelector('.waarde').textContent,
    rijen: document.querySelectorAll('.balken')[0]?.querySelectorAll('.balk-rij').length,
    namen: [...document.querySelectorAll('.balken')[0]?.querySelectorAll('.balk-naam > div:first-child') || []].map((x) => x.textContent),
    knoppen: [...document.querySelectorAll('.dash-filter .modules button')].map((b) => b.textContent),
    pressed: [...document.querySelectorAll('.dash-filter .modules button[aria-pressed="true"]')].map((b) => b.textContent),
    links: document.querySelectorAll('.dash-filter a').length,
  }));
  check(fDash.opdrachten === '1' && fDash.rijen === 1 && fDash.namen.join() === 'RV26-M02-Kunstkamer-Pitstopweek'
    && fDash.knoppen.join() === 'Alle,M02' && fDash.pressed.join() === 'M02' && fDash.links === 0,
    `inlevergedrag: dashboard volgt de filterstand van de opdrachtenpagina, zonder weggelaten rijen op te halen (${JSON.stringify(fDash)})`);
  await filterTab.close();
  await fb.locator('.modules button', { hasText: 'M01' }).click();
  check(await zichtbaar('rij') && await zichtbaar('rij-m') && !(await zichtbaar('rij-b')) && !(await zichtbaar('rij-x')), 'M01 erbij: RV-meetmoment M01, niet burgerschap M1 of Module 1 Nederlands');
  await fb.locator('.modules button', { hasText: 'Alle' }).click();
  check(await zichtbaar('rij') && await zichtbaar('rij-m') && await zichtbaar('rij-b') && await zichtbaar('rij-x') && await zichtbaar('tussen'), 'Alle: alles weer zichtbaar');
  // Onthouden bij wisselen van klas
  await fb.locator('.modules button', { hasText: 'M02' }).click();
  await op.goto('https://ma.simulise.com/groups/school/id-rv1b/assignments?filters=');
  await op.waitForFunction(() => document.getElementById('rij-m')?.hasAttribute('data-ext-gefilterd'), null, { timeout: 5000 }).catch(() => {});
  check(await zichtbaar('rij') && !(await zichtbaar('rij-m')) && (await fb.locator('.modules button[aria-pressed="true"]').allTextContents()).join() === 'M02'
    && (await fb.locator('.klassen a.nu').textContent()) === 'RV1B', 'filter M02 blijft aan na wisselen naar een andere klas');
  // Een onthouden module die deze klas niet heeft: niet alles verbergen, wel bewaren
  await sw.evaluate(() => chrome.storage.local.set({ mFilter: ['M05'] }));
  await op.reload();
  await fb.locator('.modules button').first().waitFor({ timeout: 5000 }).catch(() => {});
  await op.waitForTimeout(400);
  check(await zichtbaar('rij') && await zichtbaar('rij-m') && (await fb.locator('.modules button[aria-pressed="true"]').allTextContents()).join() === 'Alle',
    'onthouden module die deze klas niet heeft: alles zichtbaar');
  check(JSON.stringify((await sw.evaluate(() => chrome.storage.local.get('mFilter'))).mFilter) === '["M05"]', 'en die module blijft bewaard voor een andere klas');
  await fb.locator('.modules button', { hasText: 'Alle' }).click();
  check(JSON.stringify((await sw.evaluate(() => chrome.storage.local.get('mFilter'))).mFilter) === '[]', 'Alle zet het onthouden filter helemaal uit');
  await sw.evaluate(() => chrome.storage.sync.set({ filterbalk: false }));
  await op.waitForTimeout(300);
  check((await fb.count()) === 0 && await op.evaluate(() => getComputedStyle(document.querySelector('.selectize-eloGroupAssignments').closest('.row')).display !== 'none'), 'module uit: filterbalk van Simulise terug');
  await sw.evaluate(() => chrome.storage.sync.set({ filterbalk: true }));

  // ---------- Secties inklappen ----------
  const kopMeet = op.locator('td.divider-title', { hasText: 'Meetmomenten' });
  await kopMeet.locator('.ext-klap').waitFor({ timeout: 5000 }).catch(() => {});
  check((await op.locator('.ext-klap').count()) === 2, 'elke sectiekop krijgt een pijltje');
  check(await zichtbaar('rij-m') && await zichtbaar('rij'), 'secties staan eerst open');
  await kopMeet.click();
  check(!(await zichtbaar('rij-m')) && await zichtbaar('rij') && await zichtbaar('tussen'), 'klik klapt alleen die sectie in (tussenrij blijft)');
  check((await kopMeet.locator('.ext-aantal').textContent()) === '2' && (await kopMeet.getAttribute('aria-expanded')) === 'false', 'ingeklapte sectie toont het aantal rijen');
  await op.reload();
  await op.waitForFunction(() => document.getElementById('rij-m')?.hasAttribute('data-ext-verborgen'), null, { timeout: 5000 }).catch(() => {});
  check(!(await zichtbaar('rij-m')), 'ingeklapt blijft onthouden na herladen');
  // Vue bouwt de rijen opnieuw op: de sectie moet ingeklapt blijven
  await op.evaluate(() => { const b = document.querySelector('tbody'); b.innerHTML = b.innerHTML.replace(/ data-ext-verborgen=""/g, '').replace(/<span class="ext-klap.*?<\/span><\/span>/g, ''); });
  await op.waitForFunction(() => document.getElementById('rij-m')?.hasAttribute('data-ext-verborgen'), null, { timeout: 3000 }).catch(() => {});
  check(!(await zichtbaar('rij-m')) && (await op.locator('.ext-klap').count()) === 2, 'na opnieuw opbouwen door Vue weer ingeklapt, met pijltjes');
  await op.waitForTimeout(800);   // laatste ronde van Ext.volg na het opbouwen afwachten
  const telVolg = await op.evaluate(() => new Promise((klaar) => { let n = 0; const mo = new MutationObserver((l) => { n += l.length; });
    mo.observe(document.body, { childList: true, subtree: true, attributes: true }); setTimeout(() => { mo.disconnect(); klaar(n); }, 1500); }));
  check(telVolg === 0, `geen eindeloze lus van wijzigingen (${telVolg} in 1,5 s)`);
  await kopMeet.click();
  check(await zichtbaar('rij-m') && (await kopMeet.locator('.ext-aantal').textContent()) === '', 'tweede klik klapt weer uit');
  await kopMeet.click();
  await sw.evaluate(() => chrome.storage.sync.set({ inklappen: false }));
  await op.waitForTimeout(300);
  check(await zichtbaar('rij-m') && (await op.locator('.ext-klap').count()) === 0, 'module uit: alles zichtbaar en geen pijltjes');
  await sw.evaluate(() => chrome.storage.sync.set({ inklappen: true }));
  await op.waitForFunction(() => document.getElementById('rij-m')?.hasAttribute('data-ext-verborgen'), null, { timeout: 3000 }).catch(() => {});
  check(!(await zichtbaar('rij-m')), 'module weer aan: de onthouden stand komt terug');
  await op.close();

  // ---------- Zijpaneel: groepen en tellers ----------
  await sw.evaluate(() => chrome.storage.local.remove('paneelOpen'));
  await sw.evaluate(() => chrome.storage.sync.set({ compact: true, inklappen: true, filterbalk: true, leerlijnen: true, deadlineVolgorde: true, rapport: true, naarOnder: true, checklist: true, teruggeven: true }));
  const pn = await ctx.newPage();
  pn.on('pageerror', (e) => check(false, `scriptfout in het paneel: ${e.message}`));
  await pn.goto(`chrome-extension://${id}/paneel.html`);
  const tekstVan = (sel) => pn.locator(sel).textContent();
  const wachtOp = async (sel, stuk) => { await pn.waitForFunction(([s, t]) => document.querySelector(s).textContent.includes(t), [sel, stuk], { timeout: 5000 }).catch(() => {}); return (await tekstVan(sel)).includes(stuk); };
  const groepen = pn.locator('#lijst details.ext-groep');
  check(await groepen.count() === 4, 'zijpaneel: vier inklapbare groepen');
  check(await pn.locator('#lijst details.ext-subgroep').count() === 0, 'zijpaneel: geen submenu\'s meer');
  check(await pn.evaluate(() => [...document.querySelectorAll('#lijst details')].every((d) => !d.open)), 'zijpaneel: standaard alles ingeklapt');
  check(await pn.evaluate(() => [...document.querySelectorAll('#lijst details')].every((d) => {
    const tel = d.querySelector(':scope > summary .ext-tel')?.textContent;
    const vakken = d.querySelectorAll('input[type=checkbox]');
    return tel === `${[...vakken].filter((v) => v.checked).length}/${vakken.length}`;
  })), 'zijpaneel: teller per categorie klopt');
  await pn.locator('#lijst details.ext-groep > summary').first().click();
  check(await pn.evaluate(() => document.querySelector('#lijst details.ext-groep').open), 'zijpaneel: sectie klapt open');
  await pn.waitForTimeout(100);
  const openGroep = await pn.evaluate(() => chrome.storage.local.get('paneelOpen').then((x) => x.paneelOpen));
  check(openGroep?.['g:interface'] === true, 'zijpaneel: uitgeklapte sectie onthouden');
  await pn.locator('#lijst details.ext-groep > summary').first().click();
  check(await pn.evaluate(() => !document.querySelector('#lijst details.ext-groep').open), 'zijpaneel: sectie klapt weer in');
  // Groep openen en een module aan/uitzetten: de teller van de groep verandert mee.
  await pn.evaluate(() => {
    const g = [...document.querySelectorAll('#lijst details.ext-groep')].find((d) => d.querySelector(':scope > summary').textContent.includes('Opdrachtenpagina'));
    g.open = true;
  });
  const telVan = () => pn.evaluate(() => {
    const g = [...document.querySelectorAll('#lijst details.ext-groep')].find((d) => d.querySelector(':scope > summary').textContent.includes('Opdrachtenpagina'));
    return g.querySelector(':scope > summary .ext-tel').textContent;
  });
  const voorTel = await telVan();
  const eersteVak = pn.locator('#lijst details.ext-groep', { hasText: 'Opdrachtenpagina' }).locator('input[type=checkbox]').first();
  await eersteVak.click();
  await pn.waitForTimeout(100);
  const naTel = await telVan();
  check(voorTel !== naTel, 'zijpaneel: teller verandert als je een module aan- of uitzet');
  await eersteVak.click();
  await pn.waitForTimeout(100);
  check(await telVan() === voorTel, 'zijpaneel: teller telt terug');
  await pn.evaluate(() => chrome.storage.local.remove('update'));
  await pn.waitForFunction(() => document.getElementById('bw-doe').textContent === 'Controleren', null, { timeout: 3000 }).catch(() => {});
  ghVragen.length = 0;
  check((await tekstVan('#bw-doe')) === 'Controleren', 'knop begint met Controleren');
  await pn.click('#bw-doe');
  check(await wachtOp('#bw-map', 'Simulise-RV-main'), 'zijpaneel kent de map van de welkomstpagina');
  await pn.locator('#bw-instellen').evaluate((d) => { d.open = true; });
  await pn.click('#bw-vergeet');
  check(await wachtOp('#bw-map', 'Nog geen extensiemap'), 'map vergeten in het zijpaneel');
  check(await wachtOp('#bw-status', 'Versie 9.9.9 staat klaar'), 'zonder token: nieuwe versie gevonden');
  check(ghVragen.length === 1 && ghVragen[0] === 'raw main manifest.json', 'controleren gebruikt de API niet (geen grens van 60 per uur)');
  check((await pn.evaluate(() => chrome.action.getBadgeText({}))) === '↑', 'badge op het icoon bij een nieuwe versie');
  check((await tekstVan('#bw-doe')) === 'Bijwerken naar 9.9.9', 'knop wordt pas bijwerken als er iets gevonden is');

  await pn.click('#bw-doe');
  check(await wachtOp('#bw-melding', 'Kies eerst de extensiemap'), 'zonder map: vraagt om de map');

  // Een "extensiemap" in de opslag van de browser (OPFS), met hetzelfde soort handle als het kiesvenster geeft.
  const maakMap = (naam, bestanden) => pn.evaluate(async ([naam, bestanden]) => {
    const wortel = await navigator.storage.getDirectory();
    await wortel.removeEntry(naam, { recursive: true }).catch(() => {});
    const d = await wortel.getDirectoryHandle(naam, { create: true });
    for (const [pad, t] of Object.entries(bestanden)) { const w = await (await d.getFileHandle(pad, { create: true })).createWritable(); await w.write(t); await w.close(); }
    document.documentElement.dataset.herladen = '';
    Bijwerken.herlaad = () => { document.documentElement.dataset.herladen = 'ja'; };
    await Bijwerken.zetMap(d);
  }, [naam, bestanden]);
  const leesMap = (naam, pad) => pn.evaluate(async ([naam, pad]) => {
    let d = await (await navigator.storage.getDirectory()).getDirectoryHandle(naam);
    const delen = pad.split('/'); const f = delen.pop();
    for (const x of delen) d = await d.getDirectoryHandle(x);
    return (await (await d.getFileHandle(f)).getFile()).text();
  }, [naam, pad]).catch(() => null);
  const herladen = () => pn.waitForFunction(() => document.documentElement.dataset.herladen === 'ja', null, { timeout: 8000 }).then(() => true, () => false);

  await pn.waitForFunction(() => chrome.storage.local.get('simuliseTabs').then((x) => Array.isArray(x.simuliseTabs) && x.simuliseTabs.length), null, { timeout: 3000 }).catch(() => {});
  const tabsOpslag = await pn.evaluate(() => chrome.storage.local.get('simuliseTabs').then((x) => x.simuliseTabs));
  check(Array.isArray(tabsOpslag) && tabsOpslag.length > 0 && tabsOpslag.every(Number.isInteger), 'achtergrond onthoudt Simulise-tabs voor verversen na update');

  await maakMap('ext', { 'manifest.json': JSON.stringify({ name: 'Simulise RV', version: '0.2.0' }), 'README.md': 'zelfde' });
  ghVragen.length = 0;
  await pn.click('#bw-doe');
  check(await herladen(), 'bijwerken eindigt met herladen van de extensie');
  check((await pn.evaluate(() => chrome.storage.local.get('herlaadTabs'))).herlaadTabs === true, 'na bijwerken worden de Simulise-tabs ververst');
  check(JSON.parse(await leesMap('ext', 'manifest.json')).version === '9.9.9', 'manifest.json bijgewerkt naar 9.9.9');
  check((await leesMap('ext', 'modules/nieuw.js')) === '// nieuw', 'nieuw bestand in een submap geschreven');
  check(!ghVragen.some((v) => v.endsWith(' README.md')), 'ongewijzigd bestand niet opnieuw gedownload');
  check(ghVragen.filter((v) => v.startsWith('api ')).length === 2, `bijwerken gebruikt de API maar twee keer (${ghVragen.filter((v) => v.startsWith('api ')).length})`);
  check(ghVragen.includes('raw sha-main modules/nieuw.js'), 'bestanden worden opgehaald bij de commit, niet bij de tak');

  // Geforceerd: ook zonder nieuw versienummer worden ontbrekende bestanden opgehaald.
  await maakMap('ext', { 'manifest.json': JSON.stringify({ name: 'Simulise RV', version: '9.9.9' }), 'README.md': 'zelfde' });
  await pn.evaluate(() => chrome.storage.local.set({ update: { laatste: '9.9.9', beschikbaar: false, tijd: Date.now() } }));
  await pn.waitForFunction(() => document.getElementById('bw-doe').textContent === 'Controleren', null, { timeout: 3000 }).catch(() => {});
  await pn.click('#bw-forceer');
  check(await herladen(), 'geforceerd bijwerken herlaadt de extensie');
  check((await leesMap('ext', 'modules/nieuw.js')) === '// nieuw', 'geforceerd bijwerken haalt ontbrekende bestanden op');
  check(await wachtOp('#bw-laatst', 'main sha-'), 'paneel toont commit van de laatste update');

  // Verkeerde map: niets schrijven.
  await maakMap('ander', { 'manifest.json': JSON.stringify({ name: 'Iets anders', version: '1.0.0' }) });
  await pn.click('#bw-forceer');
  check(await wachtOp('#bw-melding', 'andere extensie'), 'verkeerde map: geweigerd');
  check((await leesMap('ander', 'modules/nieuw.js')) === null, 'en niets geschreven in die map');

  await ctx.close();
  console.log(fouten ? `\n${fouten} fout(en)` : '\nAlles goed');
  process.exit(fouten ? 1 : 0);
})();
