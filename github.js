/* Bijwerken vanaf GitHub: gedeeld door background.js (controleren, badge) en paneel.html (bijwerken).
 * De repo is privé, dus elke vraag aan GitHub gaat met een token met alleen leesrechten
 * (chrome.storage.local.ghToken, blijft op deze computer; wordt niet gesynchroniseerd).
 * Er gaat niets over Simulise of studenten naar GitHub: alleen het ophalen van de eigen bestanden.
 */
globalThis.GH = {
  REPO: 'apielotje/Simulise-RV',
  TAK: 'main',   // standaard; in het zijpaneel (Ontwikkelaar) kun je een andere tak kiezen

  async token() { return (await chrome.storage.local.get('ghToken')).ghToken || ''; },
  async tak() { return (await chrome.storage.local.get('ghTak')).ghTak || GH.TAK; },

  /* Vraag aan de GitHub-API voor deze repo. Gooit een fout met een begrijpelijke tekst. */
  async api(pad, accept = 'application/vnd.github+json') {
    const token = await GH.token();
    if (!token) throw new Error('Nog geen GitHub-token ingesteld (zie Instellen hieronder)');
    let r;
    try {
      r = await fetch(`https://api.github.com/repos/${GH.REPO}${pad}`, {
        headers: { Accept: accept, Authorization: `Bearer ${token}`, 'X-GitHub-Api-Version': '2022-11-28' },
        cache: 'no-store',
      });
    } catch { throw new Error('GitHub is niet bereikbaar (geen internet?)'); }
    if (r.status === 401) throw new Error('GitHub weigert het token: verlopen of verkeerd overgenomen?');
    if (r.status === 403 || r.status === 404) throw new Error('Geen toegang: heeft het token leesrechten (Contents) op Simulise-RV?');
    if (!r.ok) throw new Error(`GitHub gaf fout ${r.status}`);
    return r;
  },

  /* Is versie a hoger dan b? ("0.10.0" > "0.9.3") */
  nieuwer(a, b) {
    const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number);
    for (let i = 0; i < Math.max(x.length, y.length); i++) {
      if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
    }
    return false;
  },

  /* Kijkt welke versie op GitHub staat; bewaart de uitkomst in chrome.storage.local.update en zet de badge. */
  async controleer() {
    const huidig = chrome.runtime.getManifest().version;
    let status;
    try {
      const tak = await GH.tak();
      const r = await GH.api(`/contents/manifest.json?ref=${encodeURIComponent(tak)}`, 'application/vnd.github.raw');
      const m = JSON.parse(await r.text());
      status = { laatste: m.version, beschikbaar: GH.nieuwer(m.version, huidig), tak };
    } catch (e) {
      status = { fout: e.message };
    }
    status.tijd = Date.now();
    await chrome.storage.local.set({ update: status });
    await chrome.action.setBadgeText({ text: status.beschikbaar ? '↑' : '' });
    if (status.beschikbaar) await chrome.action.setBadgeBackgroundColor({ color: '#d97a06' });
    return status;
  },
};
