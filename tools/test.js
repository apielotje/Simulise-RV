// Test: laadt de extensie in headless Chromium tegen een nagebootste Simulise (geen echt netwerk, geen echte data).
// Gebruik: node tools/test.js   (vereist Playwright met Chromium: npm i -D playwright && npx playwright install chromium)
const { chromium } = require('playwright');
const path = require('path');
const crypto = require('crypto');

const ext = path.resolve(__dirname, '..');

// Een heel kleine nep-Simulise: een hulpknop, en een app die bij het laden één GraphQL-verzoek doet
// (zoals de echte app), zodat de brug de sessie kan oppikken.
const PAGINA = `<!DOCTYPE html><html><head></head><body>
  <aside id="nav"><section class="vbox"><ul class="nav nav-main">
    <li><a href="/"><i class="fa fa-fw fa-home"></i><span>Start</span></a></li>
    <li><a href="/groups"><i class="fa fa-fw fa-users"></i><span>Groepen</span></a></li>
  </ul></section></aside>
  <a class="support-button" href="#" style="position:fixed;right:0;bottom:0">Hulp nodig?</a>
  <script>
    // Zoals een app die klikken in de zijbalk zelf afhandelt en inslikt.
    document.querySelector('aside#nav').addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); });
    fetch('https://api.simulise.com/graphql', { method: 'POST', credentials: 'include',
      headers: { 'content-type': 'application/json', 'x-csrf-token': 'nep' },
      body: JSON.stringify({ operationName: 'appZelf', query: 'query appZelf { viewer { id } }' }) });
  </script></body></html>`;

(async () => {
  const ctx = await chromium.launchPersistentContext('', {
    headless: true, channel: 'chromium', // extensies laden alleen in de nieuwe headless-modus
    args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`],
  });
  const vragen = [];
  await ctx.route('https://ma.simulise.com/**', (r) => r.fulfill({ contentType: 'text/html', headers: { 'content-security-policy': "frame-src 'self'" }, body: PAGINA }));
  await ctx.route('https://api.simulise.com/graphql', (r) => {
    const j = r.request().postDataJSON();
    vragen.push({ naam: j.operationName, csrf: r.request().headers()['x-csrf-token'] });
    const data = j.operationName === 'extWachtteller'
      ? { assignedAssignments: { paginatorInfo: { total: 7 } } }
      : { viewer: { id: '1' } };
    return r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': 'https://ma.simulise.com', 'access-control-allow-credentials': 'true', 'access-control-allow-headers': '*' }, body: JSON.stringify({ data }) });
  });

  // Nagebootste GitHub (privérepo: alleen met het juiste token). Twee takken: main (9.9.9) en proef (0.0.1).
  const gitHash = (t) => crypto.createHash('sha1').update(`blob ${Buffer.byteLength(t)}\0${t}`).digest('hex');
  const TAKKEN = {
    main: { 'manifest.json': JSON.stringify({ name: 'Simulise RV', version: '9.9.9' }), 'modules/nieuw.js': '// nieuw', 'README.md': 'zelfde' },
    proef: { 'manifest.json': JSON.stringify({ name: 'Simulise RV', version: '0.0.1' }), 'proef.js': '// proef', 'README.md': 'zelfde' },
  };
  const BLOBS = {};
  for (const bestanden of Object.values(TAKKEN)) for (const t of Object.values(bestanden)) BLOBS[gitHash(t)] = t;
  const ghVragen = [];
  await ctx.route('https://api.github.com/**', (r) => {
    const u = new URL(r.request().url());
    const pad = u.pathname.replace('/repos/apielotje/Simulise-RV', '');
    ghVragen.push(pad);
    if (r.request().headers().authorization !== 'Bearer testtoken') return r.fulfill({ status: 401, body: '{}' });
    const tekst = (t) => r.fulfill({ contentType: 'text/plain', body: t });
    let m;
    if (pad === '/contents/manifest.json') return tekst(TAKKEN[u.searchParams.get('ref')]['manifest.json']);
    if ((m = pad.match(/^\/commits\/(.+)$/))) return tekst(`sha-${m[1]}`);
    if ((m = pad.match(/^\/git\/trees\/sha-(.+)$/))) return r.fulfill({ contentType: 'application/json',
      body: JSON.stringify({ truncated: false, tree: Object.entries(TAKKEN[m[1]]).map(([path, t]) => ({ path, type: 'blob', sha: gitHash(t) })) }) });
    if ((m = pad.match(/^\/git\/blobs\/(.+)$/))) return tekst(BLOBS[m[1]]);
    return r.fulfill({ status: 404, body: '{}' });
  });

  let fouten = 0;
  const check = (ok, tekst) => { console.log(`${ok ? 'OK  ' : 'FOUT'} ${tekst}`); if (!ok) fouten++; };

  const page = await ctx.newPage();
  page.on('pageerror', (e) => check(false, `scriptfout in de pagina: ${e.message}`));
  await page.goto('https://ma.simulise.com/');

  // Wachtteller
  const knop = page.locator('#ext-wachtteller').locator('a');
  await knop.filter({ hasText: 'Nakijken: 7' }).waitFor({ timeout: 5000 }).catch(() => {});
  check((await knop.textContent()) === 'Nakijken: 7', `wachtteller toont het aantal (${await knop.textContent()})`);
  const eigen = vragen.find((v) => v.naam === 'extWachtteller');
  check(eigen?.csrf === 'nep', 'brug gebruikt de headers van de app');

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
  // Klik: venster met de instellingen op de pagina zelf
  await page.locator('li.ext-instellingen a').click();
  const venster = page.locator('#ext-instellingen-venster dialog');
  check(await venster.isVisible().catch(() => false), 'klik opent het venster met de instellingen');
  const frame = page.locator('#ext-instellingen-venster iframe').contentFrame();
  await frame.locator('#lijst input').first().waitFor({ timeout: 5000 }).catch(() => {});
  check((await frame.locator('#lijst input[type=checkbox]').count()) === 2, 'venster toont de instellingen (ondanks CSP van de pagina)');
  check(await frame.locator('#bw-status').isVisible(), 'venster toont ook Bijwerken');
  // Schakelaar in het venster werkt direct op de pagina
  await frame.locator('#lijst input[type=checkbox]').nth(0).uncheck();
  await page.waitForTimeout(300);
  check(await page.locator('a.support-button').isVisible(), 'schakelaar in het venster werkt direct op de pagina');
  await frame.locator('#lijst input[type=checkbox]').nth(0).check();
  await page.waitForTimeout(300);
  check(page.url() === 'https://ma.simulise.com/', 'klik laat de pagina van Simulise staan');
  await page.keyboard.press('Escape');
  check(!(await venster.isVisible()), 'Esc sluit het venster');
  await page.locator('li.ext-instellingen a').click();
  await page.locator('#ext-instellingen-venster button[aria-label=Sluiten]').click();
  check(!(await venster.isVisible()), 'kruisje sluit het venster');

  // Module uitzetten via de instellingen (zoals het zijpaneel doet)
  let [sw] = ctx.serviceWorkers();
  if (!sw) sw = await ctx.waitForEvent('serviceworker');
  await sw.evaluate(() => chrome.storage.sync.set({ wachtteller: false, hulpknopWeg: false }));
  await page.waitForTimeout(300);
  check((await page.locator('#ext-wachtteller').count()) === 0, 'wachtteller verdwijnt als hij uit gaat');
  check(await page.locator('a.support-button').isVisible(), 'hulpknop komt terug als de module uit gaat');

  // Zijpaneel
  const id = new URL(sw.url()).host;
  const paneel = await ctx.newPage();
  await paneel.goto(`chrome-extension://${id}/paneel.html`);
  const vakken = paneel.locator('input[type=checkbox]');
  check((await vakken.count()) === 2, 'zijpaneel toont een schakelaar per module');
  check(!(await vakken.nth(1).isChecked()), 'zijpaneel toont de opgeslagen stand');
  await vakken.nth(1).check();
  await page.locator('#ext-wachtteller a').filter({ hasText: 'Nakijken: 7' }).waitFor({ timeout: 5000 }).catch(() => {});
  check((await page.locator('#ext-wachtteller').count()) === 1, 'aanzetten in het zijpaneel zet de wachtteller terug');

  // ---------- Bijwerken vanaf GitHub ----------
  const pn = await ctx.newPage();
  pn.on('pageerror', (e) => check(false, `scriptfout in het paneel: ${e.message}`));
  await pn.goto(`chrome-extension://${id}/paneel.html`);
  const tekstVan = (sel) => pn.locator(sel).textContent();
  const wachtOp = async (sel, stuk) => { await pn.waitForFunction(([s, t]) => document.querySelector(s).textContent.includes(t), [sel, stuk], { timeout: 5000 }).catch(() => {}); return (await tekstVan(sel)).includes(stuk); };
  check(await wachtOp('#bw-status', 'Stel eerst een GitHub-token in'), 'zonder token: vraagt om een token');

  await pn.fill('#bw-token', 'fout');
  await pn.click('#bw-token-opslaan');
  check(await wachtOp('#bw-status', 'weigert het token'), 'verkeerd token: duidelijke melding');

  await pn.fill('#bw-token', 'testtoken');
  await pn.click('#bw-token-opslaan');
  check(await wachtOp('#bw-status', 'Versie 9.9.9 staat klaar'), 'goed token: nieuwe versie gevonden');
  check((await pn.evaluate(() => chrome.action.getBadgeText({}))) === '↑', 'badge op het icoon bij een nieuwe versie');
  check((await tekstVan('#bw-nu')) === 'Nu bijwerken naar 9.9.9', 'knop noemt de nieuwe versie');

  await pn.click('#bw-nu');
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

  await maakMap('ext', { 'manifest.json': JSON.stringify({ name: 'Simulise RV', version: '0.2.0' }), 'README.md': 'zelfde' });
  ghVragen.length = 0;
  await pn.click('#bw-nu');
  check(await herladen(), 'bijwerken eindigt met herladen van de extensie');
  check(JSON.parse(await leesMap('ext', 'manifest.json')).version === '9.9.9', 'manifest.json bijgewerkt naar 9.9.9');
  check((await leesMap('ext', 'modules/nieuw.js')) === '// nieuw', 'nieuw bestand in een submap geschreven');
  check(!ghVragen.includes(`/git/blobs/${gitHash('zelfde')}`), 'ongewijzigd bestand niet opnieuw gedownload');

  // Andere tak, met een lager versienummer: gewoon bijwerken doet niets, geforceerd wel.
  await pn.locator('#bw-dev').evaluate((d) => { d.open = true; });
  await pn.fill('#bw-tak', 'proef');
  await pn.click('#bw-tak-opslaan');
  check(await wachtOp('#bw-melding', 'Tak proef gevonden, versie 0.0.1'), 'andere tak kiezen');
  await maakMap('ext', { 'manifest.json': JSON.stringify({ name: 'Simulise RV', version: '0.2.0' }), 'README.md': 'zelfde' });
  await pn.click('#bw-nu');
  check(await wachtOp('#bw-melding', 'Je hebt al de nieuwste versie'), 'Nu bijwerken zonder hoger versienummer: niets gedaan');
  check((await leesMap('ext', 'proef.js')) === null, 'en niets geschreven');
  await pn.click('#bw-forceer');
  check(await herladen(), 'geforceerd bijwerken herlaadt de extensie');
  check((await leesMap('ext', 'proef.js')) === '// proef', 'geforceerd bijwerken haalt de bestanden van de tak op');
  check(await wachtOp('#bw-laatst', 'proef sha-pro'), 'paneel toont tak en commit van de laatste update');

  // Verkeerde map: niets schrijven.
  await maakMap('ander', { 'manifest.json': JSON.stringify({ name: 'Iets anders', version: '1.0.0' }) });
  await pn.click('#bw-forceer');
  check(await wachtOp('#bw-melding', 'andere extensie'), 'verkeerde map: geweigerd');
  check((await leesMap('ander', 'proef.js')) === null, 'en niets geschreven in die map');

  await ctx.close();
  console.log(fouten ? `\n${fouten} fout(en)` : '\nAlles goed');
  process.exit(fouten ? 1 : 0);
})();
