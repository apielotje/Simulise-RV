/* GraphQL-brug. Draait in de pagina zelf (world MAIN), niet in de extensie.
 *
 * Waarom: de extensie kan niet zelf met je Simulise-sessie praten. Dit script kijkt naar het eerste
 * GraphQL-verzoek van de app naar api.simulise.com, onthoudt de url en de headers, en stelt daarmee
 * de vragen die de extensie via postMessage stuurt:
 *   { type: 'ext-gql', id, naam, query, variabelen } -> { type: 'ext-gql-antwoord', id, http, data, errors }
 * Er wordt niets bewaard en niets naar een andere server gestuurd.
 */
(() => {
  if (window.__extBrug) return;
  window.__extBrug = true;
  const echteFetch = window.fetch;
  let bron = null;          // { url, headers, credentials }
  const wachtrij = [];      // vragen van voor het eerste verzoek van de app

  const stel = async (v) => {
    const terug = (x) => window.postMessage({ type: 'ext-gql-antwoord', id: v.id, ...x }, location.origin);
    try {
      const res = await echteFetch(bron.url, {
        method: 'POST',
        headers: bron.headers,
        credentials: bron.credentials,
        body: JSON.stringify({ operationName: v.naam, query: v.query, variables: v.variabelen || {} }),
      });
      const j = await res.json();
      terug({ http: res.status, data: j.data ?? null, errors: (j.errors || []).map((e) => String(e.message || e)) });
    } catch (e) {
      terug({ http: 0, data: null, errors: [String(e?.message || e)] });
    }
  };

  window.fetch = function (input, init) {
    try {
      const url = typeof input === 'string' ? input : input?.url || '';
      if (/\/\/api\.simulise\.com\/graphql/.test(url) && init?.body) {
        const nieuw = !bron;
        bron = { url, headers: init.headers, credentials: init.credentials };   // houd headers actueel (tokens)
        if (nieuw) wachtrij.splice(0).forEach(stel);
      }
    } catch { /* nooit de pagina breken */ }
    return echteFetch.apply(this, arguments);
  };

  window.addEventListener('message', (e) => {
    if (e.source !== window || e.data?.type !== 'ext-gql') return;
    if (bron) stel(e.data); else wachtrij.push(e.data);
  });
})();
