/* Kern: modules registreren en aan- of uitzetten op basis van de instellingen.
 * Een module is een object { id, init(Ext), update(Ext)?, destroy(Ext)? }.
 *   init     wordt aangeroepen als de module aan gaat
 *   update   bij elke wijziging van de instellingen, zolang de module aan staat
 *   destroy  als de module uit gaat: ruim alles op wat init heeft gemaakt
 */
(() => {
  if (globalThis.Ext) return;
  const modules = new Map();

  const Ext = {
    instellingen: { ...globalThis.STANDAARD },
    root: document.documentElement,

    register(mod) { modules.set(mod.id, { ...mod, actief: false }); },

    /* Voert fn uit zodra <body> bestaat (we starten al bij document_start). */
    klaar(fn) {
      if (document.body) fn();
      else document.addEventListener('DOMContentLoaded', fn, { once: true });
    },

    /* Eigen element in een shadow root: de CSS van Simulise raakt het niet. */
    eigenVak(id, css) {
      const host = document.createElement('div');
      host.id = id;
      const shadow = host.attachShadow({ mode: 'open' });
      const style = document.createElement('style');
      style.textContent = css;
      shadow.append(style);
      document.body.append(host);
      return { host, shadow };
    },

    /* Roept fn aan als de pagina verandert (Vue bouwt delen steeds opnieuw op), uiterlijk wacht ms na de eerste
     * wijziging: de timer schuift niet op bij nieuwe wijzigingen, anders komt fn nooit aan de beurt zolang er iets
     * blijft veranderen (bv. de toast van leerlijnen tijdens het ophalen). Geeft een functie terug om weer te stoppen. */
    volg(fn, wacht = 500) {
      let t = null;
      const mo = new MutationObserver(() => {
        if (t === null) t = setTimeout(() => { t = null; try { fn(); } catch (e) { console.warn('[Simulise RV]', e); } }, wacht);
      });
      mo.observe(document.body, { childList: true, subtree: true });
      return () => { clearTimeout(t); t = null; mo.disconnect(); };
    },

    /* Een GraphQL-vraag aan Simulise met je eigen sessie, via brug.js.
     * Geeft altijd { data, errors } terug. */
    gql(naam, query, variabelen = {}) {
      if (!Ext._wacht) {
        Ext._wacht = new Map();
        window.addEventListener('message', (e) => {
          if (e.source !== window || e.data?.type !== 'ext-gql-antwoord') return;
          const k = Ext._wacht.get(e.data.id);
          if (k) { Ext._wacht.delete(e.data.id); k(e.data); }
        });
      }
      return new Promise((klaar) => {
        const id = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
        const t = setTimeout(() => {
          Ext._wacht.delete(id);
          klaar({ data: null, errors: ['Geen antwoord van Simulise. Herlaad de pagina.'] });
        }, 20000);
        Ext._wacht.set(id, (a) => { clearTimeout(t); klaar(a); });
        window.postMessage({ type: 'ext-gql', id, naam, query, variabelen }, location.origin);
      });
    },

    isAan(id) {
      const m = globalThis.MODULES.find((x) => x.id === id);
      return m ? Ext.instellingen[m.sleutel] !== false : true;
    },

    draai() {
      for (const mod of modules.values()) {
        const aan = Ext.isAan(mod.id);
        try {
          if (aan && !mod.actief) { mod.init(Ext); mod.actief = true; }
          else if (!aan && mod.actief) { mod.destroy?.(Ext); mod.actief = false; }
          else if (aan) mod.update?.(Ext);
        } catch (e) { console.warn(`[Simulise RV] module ${mod.id} faalde`, e); }
      }
    },

    async start() {
      const laad = async () => { Ext.instellingen = await chrome.storage.sync.get(globalThis.STANDAARD); Ext.draai(); };
      await laad();
      chrome.storage.onChanged.addListener((_, gebied) => { if (gebied === 'sync') laad(); });
    },
  };
  globalThis.Ext = Ext;
})();
