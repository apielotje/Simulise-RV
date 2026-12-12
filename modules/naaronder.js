/* Knop "Naar onderen" op het bekijk- en beoordeelscherm (/@gebruiker/assignment/<id>/view|review).
 * Daar scrolt de hele pagina in section#scrollable-page-wrapper (gemeten op de echte pagina). Een ronde knop rechtsonder
 * (eigen shadow root, boven de balk onderin met Afronden als die er is) scrolt dat vak in één keer naar onderen; onderaan (of als er niets te scrollen is) is de knop weg.
 */
Ext.register({
  id: 'naaronder',

  init(Ext) {
    this.aan = true;
    this.kijk = () => this.pas();
    document.addEventListener('scroll', this.kijk, true);
    window.addEventListener('resize', this.kijk);
    Ext.klaar(() => {
      if (!this.aan) return;
      this.pas();
      this._stop = Ext.volg(() => this.pas(), 500);
    });
  },

  vak() {
    if (!/\/assignment\/[^/]+\/(view|review)/.test(location.pathname)) return null;
    return document.getElementById('scrollable-page-wrapper');
  },

  knop() {
    if (this.host?.isConnected) return this.host;
    const host = document.createElement('div');
    host.className = 'ext-naaronder';
    const sh = host.attachShadow({ mode: 'open' });
    sh.innerHTML = `<style>
      button { position: fixed; right: 24px; bottom: 24px; z-index: 1000; width: 40px; height: 40px; border-radius: 50%;
        border: 0; background: #2e3341; color: #fff; cursor: pointer; box-shadow: 0 2px 8px rgba(0,0,0,.25);
        display: flex; align-items: center; justify-content: center; opacity: .85; }
      button:hover { opacity: 1; }
      svg { width: 18px; height: 18px; }
    </style><button type="button" title="Naar onderen" aria-label="Naar onderen">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M6 5l6 6 6-6M6 13l6 6 6-6"/></svg></button>`;
    sh.querySelector('button').addEventListener('click', () => {
      const v = this.vak();
      if (v) v.scrollTo({ top: v.scrollHeight, behavior: 'smooth' });
    });
    document.body.append(host);
    this.host = host;
    return host;
  },

  pas() {
    if (!this.aan) return;
    const v = this.vak();
    const onder = !v || v.scrollHeight - v.clientHeight - v.scrollTop < 40;
    if (onder) { if (this.host && !this.host.hidden) this.host.hidden = true; return; }
    const h = this.knop();
    if (h.hidden) h.hidden = false;
    // Boven de balk onderin (Afronden & volgende) blijven als die er is
    const balk = document.querySelector('.fixed-bottom-bar');
    const r = balk?.getBoundingClientRect();
    const onderkant = r && r.height ? Math.max(24, Math.round(innerHeight - r.top) + 16) : 24;
    const k = h.shadowRoot.querySelector('button');
    if (k.style.bottom !== `${onderkant}px`) k.style.bottom = `${onderkant}px`;
  },

  destroy() {
    this.aan = false;
    this._stop?.();
    document.removeEventListener('scroll', this.kijk, true);
    window.removeEventListener('resize', this.kijk);
    this.host?.remove();
    this.host = null;
  },
});
