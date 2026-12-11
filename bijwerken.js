/* Bijwerken in het zijpaneel: de extensie schrijft de nieuwe bestanden van GitHub in zijn eigen map en herlaadt.
 *
 * Een uitgepakte extensie mag zijn eigen map niet zomaar beschrijven. Met de File System Access API wel, als je
 * die map één keer zelf aanwijst. Die keuze (een "handle") bewaren we in IndexedDB. Chrome vraagt bij het bijwerken
 * soms opnieuw om toestemming; dat is één klik.
 *
 * Twee knoppen: "Nu bijwerken" alleen als het versienummer op GitHub hoger is; "Geforceerd bijwerken" (Ontwikkelaar)
 * altijd, ook zonder nieuw versienummer, vanaf de gekozen tak (handig tijdens het ontwikkelen).
 *
 * Werkwijze: laatste commit van de tak opvragen, de lijst met bestanden (git tree) ophalen, per bestand de git-hash van het
 * bestand op schijf vergelijken en alleen wat anders is downloaden. Pas als alles binnen is wordt er geschreven,
 * manifest.json als laatste, zodat een afgebroken download niets half achterlaat. Er wordt niets verwijderd.
 */
(() => {
  const $ = (id) => document.getElementById(id);
  const huidig = chrome.runtime.getManifest();
  let map = null;

  /* ---------- Map-handle in IndexedDB ---------- */
  const db = () => new Promise((ok, nee) => {
    const r = indexedDB.open('simulise-rv', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onsuccess = () => ok(r.result);
    r.onerror = () => nee(r.error);
  });
  const kv = async (modus, f) => {
    const d = await db();
    return new Promise((ok, nee) => {
      const tx = d.transaction('kv', modus);
      const r = f(tx.objectStore('kv'));
      tx.oncomplete = () => ok(r?.result);
      tx.onerror = () => nee(tx.error);
    });
  };
  const leesMap = () => kv('readonly', (s) => s.get('map'));
  const bewaarMap = (h) => kv('readwrite', (s) => s.put(h, 'map'));
  const vergeetMap = () => kv('readwrite', (s) => s.delete('map'));

  /* ---------- Bestanden ---------- */
  async function bestand(dir, pad, maken = false) {
    const delen = pad.split('/');
    const naam = delen.pop();
    let d = dir;
    for (const deel of delen) d = await d.getDirectoryHandle(deel, { create: maken });
    return d.getFileHandle(naam, { create: maken });
  }

  async function schrijf(dir, pad, data) {
    const w = await (await bestand(dir, pad, true)).createWritable();
    await w.write(data);
    await w.close();
  }

  /* Git-hash van een bestand op schijf (sha1 van "blob <lengte>\0<inhoud>"), of null als het er niet is. */
  async function gitHash(dir, pad) {
    let data;
    try { data = new Uint8Array(await (await (await bestand(dir, pad)).getFile()).arrayBuffer()); }
    catch { return null; }
    const kop = new TextEncoder().encode(`blob ${data.length}\0`);
    const alles = new Uint8Array(kop.length + data.length);
    alles.set(kop); alles.set(data, kop.length);
    const h = new Uint8Array(await crypto.subtle.digest('SHA-1', alles));
    return [...h].map((b) => b.toString(16).padStart(2, '0')).join('');
  }

  /* Controleert dat de gekozen map deze extensie bevat. */
  async function controleerMap(dir) {
    let m;
    try { m = JSON.parse(await (await (await dir.getFileHandle('manifest.json')).getFile()).text()); }
    catch { throw new Error('Deze map bevat geen manifest.json. Kies de map waarin de extensie staat.'); }
    if (m.name !== huidig.name) throw new Error(`Deze map bevat een andere extensie (${m.name}).`);
  }

  async function toestemming(dir) {
    if ((await dir.queryPermission({ mode: 'readwrite' })) === 'granted') return true;
    return (await dir.requestPermission({ mode: 'readwrite' })) === 'granted';
  }

  /* ---------- Bijwerken ---------- */
  async function bijwerken(geforceerd = false) {
    if (!map) throw new Error('Kies eerst de extensiemap (zie Instellen hieronder).');
    if (!(await toestemming(map))) throw new Error('Geen toestemming om in de extensiemap te schrijven.');
    await controleerMap(map);

    if (!geforceerd) {
      melding('Controleren…');
      const s = await GH.controleer();
      if (s.fout) throw new Error(s.fout);
      if (!s.beschikbaar) { melding(`Je hebt al de nieuwste versie (${huidig.version}). Zonder nieuw versienummer: Geforceerd bijwerken onder Ontwikkelaar.`); return; }
    }
    const tak = await GH.tak();
    melding(`Laatste versie van ${tak} opvragen…`);
    const sha = (await (await GH.api(`/commits/${encodeURIComponent(tak)}`, 'application/vnd.github.sha')).text()).trim();
    const boom = await (await GH.api(`/git/trees/${sha}?recursive=1`)).json();
    if (boom.truncated) throw new Error('De repo is te groot om zo bij te werken.');
    const lijst = boom.tree.filter((x) => x.type === 'blob' && !x.path.split('/').some((d) => d === '..' || d === ''));

    const nieuw = [];
    for (const [n, b] of lijst.entries()) {
      melding(`Vergelijken en ophalen: ${n + 1} van ${lijst.length}`);
      if ((await gitHash(map, b.path)) === b.sha) continue;   // al gelijk
      const data = new Uint8Array(await (await GH.api(`/git/blobs/${b.sha}`, 'application/vnd.github.raw')).arrayBuffer());
      nieuw.push({ pad: b.path, data });
    }
    if (!nieuw.length) melding('Alle bestanden zijn al gelijk aan GitHub.');

    const m = nieuw.find((f) => f.pad === 'manifest.json');
    if (m && JSON.parse(new TextDecoder().decode(m.data)).name !== huidig.name) throw new Error('Het manifest op GitHub hoort bij een andere extensie; niets gewijzigd.');
    nieuw.sort((a, b) => (a.pad === 'manifest.json') - (b.pad === 'manifest.json'));   // manifest als laatste
    for (const [n, f] of nieuw.entries()) {
      melding(`Schrijven: ${n + 1} van ${nieuw.length}`);
      await schrijf(map, f.pad, f.data);
    }
    melding(`${nieuw.length} bestand(en) bijgewerkt vanaf ${tak} (${sha.slice(0, 7)}). Extensie herladen… Herlaad daarna je Simulise-tabbladen.`);
    await chrome.storage.local.set({ bijgewerkt: { tijd: Date.now(), bestanden: nieuw.length, tak, commit: sha } });
    setTimeout(() => Bijwerken.herlaad(), 1500);
  }

  /* ---------- Scherm ---------- */
  function melding(t, fout = false) {
    $('bw-melding').textContent = t;
    $('bw-melding').classList.toggle('fout', fout);
  }

  async function toon() {
    const { update, ghToken } = await chrome.storage.local.get(['update', 'ghToken']);
    const s = $('bw-status');
    if (!ghToken) s.textContent = `Versie ${huidig.version}. Stel eerst een GitHub-token in om op updates te controleren.`;
    else if (!update) s.textContent = `Versie ${huidig.version}. Nog niet gecontroleerd.`;
    else if (update.fout) s.textContent = `Versie ${huidig.version}. Controleren lukte niet: ${update.fout}.`;
    else if (update.beschikbaar) s.textContent = `Versie ${update.laatste} staat klaar (je hebt ${huidig.version}).`;
    else s.textContent = `Je hebt de nieuwste versie (${huidig.version}).`;
    if (update?.tijd) s.textContent += ` Gecontroleerd: ${new Date(update.tijd).toLocaleString('nl-NL', { dateStyle: 'short', timeStyle: 'short' })}.`;
    $('bw-nu').textContent = update?.beschikbaar ? `Nu bijwerken naar ${update.laatste}` : 'Nu bijwerken';
    $('bw-nu').classList.toggle('opvallend', !!update?.beschikbaar);
    const { ghTak, bijgewerkt } = await chrome.storage.local.get(['ghTak', 'bijgewerkt']);
    $('bw-tak').placeholder = GH.TAK;
    if (document.activeElement !== $('bw-tak')) $('bw-tak').value = ghTak || '';
    $('bw-laatst').textContent = bijgewerkt?.commit ? `Laatst bijgewerkt: ${bijgewerkt.tak} ${bijgewerkt.commit.slice(0, 7)}, ${new Date(bijgewerkt.tijd).toLocaleString('nl-NL', { dateStyle: 'short', timeStyle: 'short' })}.` : '';
    if (ghTak && ghTak !== GH.TAK) $('bw-dev').open = true;
    $('bw-token-status').textContent = ghToken ? 'Token ingesteld.' : 'Nog geen token.';
    $('bw-map').textContent = map ? `Extensiemap: ${map.name}` : 'Nog geen extensiemap gekozen.';
    $('bw-kies').textContent = map ? 'Andere map kiezen' : 'Extensiemap kiezen';
    $('bw-vergeet').hidden = !map;
    if (!ghToken || !map) $('bw-instellen').open = true;
  }

  const knop = (id, f) => $(id).addEventListener('click', async () => {
    $(id).disabled = true;
    try { await f(); } catch (e) { melding(e.message, true); }
    $(id).disabled = false;
    toon();
  });

  knop('bw-nu', () => bijwerken(false));
  knop('bw-forceer', () => bijwerken(true));
  knop('bw-tak-opslaan', async () => {
    const t = $('bw-tak').value.trim();
    if (t && t !== GH.TAK) await chrome.storage.local.set({ ghTak: t });
    else await chrome.storage.local.remove('ghTak');
    melding(`Tak: ${t || GH.TAK}. Controleren…`);
    const s = await GH.controleer();
    melding(s.fout ? '' : `Tak ${t || GH.TAK} gevonden, versie ${s.laatste}.`);
  });
  knop('bw-controleer', async () => {
    melding('Controleren…');
    const s = await GH.controleer();
    melding(s.fout ? '' : s.beschikbaar ? `Versie ${s.laatste} staat klaar.` : 'Geen nieuwere versie.');
  });
  knop('bw-token-opslaan', async () => {
    const t = $('bw-token').value.trim();
    if (!t) throw new Error('Plak eerst een token.');
    await chrome.storage.local.set({ ghToken: t });
    $('bw-token').value = '';
    melding('Token opgeslagen. Controleren…');
    const s = await GH.controleer();
    melding(s.fout ? '' : 'Token werkt.');
  });
  knop('bw-kies', async () => {
    if (typeof window.showDirectoryPicker !== 'function') throw new Error('Deze browser kan geen map kiezen.');
    let dir;
    try { dir = await window.showDirectoryPicker({ id: 'simulise-rv', mode: 'readwrite' }); }
    catch (e) {
      if (e.name === 'AbortError') return;
      // In het zijpaneel mag kiezen soms niet: dan in een gewoon tabblad.
      chrome.tabs.create({ url: chrome.runtime.getURL('paneel.html#bijwerken') });
      throw new Error('Kiezen lukte hier niet; probeer het in het tabblad dat net is geopend.');
    }
    await controleerMap(dir);
    await bewaarMap(dir);
    map = dir;
    melding('Map onthouden.');
  });
  knop('bw-vergeet', async () => { await vergeetMap(); map = null; melding('Map vergeten.'); });
  chrome.storage.onChanged.addListener((_, gebied) => { if (gebied === 'local') toon(); });

  /* Voor de test (tools/test.js): een map instellen zonder kiesvenster, en herladen vervangen. */
  globalThis.Bijwerken = {
    herlaad: () => chrome.runtime.reload(),
    async zetMap(dir) { await bewaarMap(dir); map = dir; await toon(); },
  };

  (async () => {
    map = (await leesMap().catch(() => null)) || null;
    await toon();
    if (location.hash === '#bijwerken') $('bijwerken').scrollIntoView();
  })();
})();
