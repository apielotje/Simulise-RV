// Test: laadt de extensie in headless Chromium tegen een nagebootste Simulise (geen echt netwerk, geen echte data).
// Gebruik: node tools/test.js   (vereist Playwright met Chromium: npm i -D playwright && npx playwright install chromium)
const { chromium } = require('playwright');
const path = require('path');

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
  await ctx.route('https://ma.simulise.com/**', (r) => r.fulfill({ contentType: 'text/html', body: PAGINA }));
  await ctx.route('https://api.simulise.com/graphql', (r) => {
    const j = r.request().postDataJSON();
    vragen.push({ naam: j.operationName, csrf: r.request().headers()['x-csrf-token'] });
    const data = j.operationName === 'extWachtteller'
      ? { assignedAssignments: { paginatorInfo: { total: 7 } } }
      : { viewer: { id: '1' } };
    return r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': 'https://ma.simulise.com', 'access-control-allow-credentials': 'true', 'access-control-allow-headers': '*' }, body: JSON.stringify({ data }) });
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
  const laatste = page.locator('aside#nav .nav-main > li').last();
  await page.locator('li.ext-instellingen').waitFor({ timeout: 5000 }).catch(() => {});
  check((await laatste.getAttribute('class')) === 'ext-instellingen', 'knop Extensie staat onderaan het menu');
  check((await laatste.textContent()).trim() === 'Extensie', 'knop heeft de tekst Extensie');
  // Vue bouwt het menu opnieuw op: de knop moet terugkomen, weer onderaan
  await page.evaluate(() => { const m = document.querySelector('.nav-main'); m.innerHTML = m.innerHTML.replace(/<li class="ext-instellingen">.*<\/li>/, ''); m.insertAdjacentHTML('beforeend', '<li><a href="/x"><i class="fa"></i><span>Nieuw</span></a></li>'); });
  await page.waitForTimeout(1500);
  check((await page.locator('aside#nav .nav-main > li').last().getAttribute('class')) === 'ext-instellingen', 'knop komt terug na opnieuw opbouwen van het menu');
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

  await ctx.close();
  console.log(fouten ? `\n${fouten} fout(en)` : '\nAlles goed');
  process.exit(fouten ? 1 : 0);
})();
