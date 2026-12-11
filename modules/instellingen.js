/* Knop "Extensie" (tandwiel) onderaan het menu van Simulise. Een klik opent de instellingen (paneel.html) in een
 * venster op de pagina zelf. Bewust niet het zijpaneel van Chrome: dat mag alleen direct na een klik open, en via
 * een bericht aan background.js raakt die klik soms kwijt, waarna er zonder melding niets gebeurt.
 *
 * Deze module staat bewust niet in MODULES (modules.js): dan staat hij altijd aan en kun je jezelf niet buitensluiten.
 *
 * Plaats: een eigen lijstje (ul.nav.nav-main.ext-menu) direct ná het menu van Simulise, niet ín dat menu. Zo zit hij
 * niet in de weg van Simulise en ook niet van andere extensies die het menu ombouwen (de "schil" van Simulise Docent
 * verbergt onbekende items onder de ingeklapte groep "Meer"). Dezelfde classes als het menu van Simulise
 * (nav nav-main, li > a > i.fa + span), zodat hij er hetzelfde uitziet. Vue bouwt het menu soms opnieuw op;
 * Ext.volg zet de knop dan terug.
 *
 * Klikken: een luisteraar op document in de capture-fase, zoals Simulise Docent doet. Die komt vóór de eigen
 * afhandeling van Simulise, zodat die de klik niet kan inslikken.
 */
Ext.register({
  id: 'instellingen',

  CSS: `
    :host { all: initial; }
    dialog { width: min(560px, 94vw); height: min(760px, 88vh); padding: 0; border: 0; border-radius: 12px;
      box-shadow: 0 12px 40px rgba(0, 0, 0, .3); overflow: hidden; font: 14px system-ui, sans-serif; }
    dialog::backdrop { background: rgba(15, 20, 25, .45); }
    .vak { display: flex; flex-direction: column; height: 100%; }
    .kop { display: flex; align-items: center; justify-content: flex-end; padding: 6px 8px; border-bottom: 1px solid #e3e6ea; background: #f8f9fb; }
    button { font: 20px/1 system-ui, sans-serif; width: 32px; height: 32px; border: 0; border-radius: 6px; background: transparent; color: #5b6470; cursor: pointer; }
    button:hover { background: #e3e6ea; color: #1e2328; }
    iframe { flex: 1; width: 100%; border: 0; background: #fff; }
    .melding { position: fixed; left: 50%; bottom: 24px; transform: translateX(-50%); z-index: 2147483000; max-width: 90vw;
      padding: 10px 16px; border-radius: 8px; background: #1e2328; color: #fff; font: 14px system-ui, sans-serif;
      box-shadow: 0 4px 16px rgba(0, 0, 0, .3); }
  `,

  init(Ext) {
    this.aan = true;
    this.gemeld = false;
    this._klik = (e) => {
      if (!e.target.closest?.('aside#nav .ext-instellingen')) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      this.open();
    };
    document.addEventListener('click', this._klik, true);
    Ext.klaar(() => {
      if (!this.aan) return;
      this.plaats();
      this._stop = Ext.volg(() => this.plaats(), 1000);
    });
  },

  maak() {
    const ul = document.createElement('ul');
    ul.className = 'nav nav-main ext-menu';
    const li = document.createElement('li');
    li.className = 'ext-instellingen';
    const a = document.createElement('a');
    a.href = '#';
    a.title = 'Instellingen van Simulise RV';
    a.setAttribute('role', 'button');
    const i = document.createElement('i');
    i.className = 'fa fa-fw fa-cog';
    const span = document.createElement('span');
    span.textContent = 'Extensie';
    a.append(i, span);
    li.append(a);
    ul.append(li);
    return ul;
  },

  plaats() {
    // Het menu van Simulise is de eerste .nav-main in de zijbalk die niet van ons is.
    const menu = document.querySelector('aside#nav .nav-main:not(.ext-menu)');
    if (!menu) {
      if (!this.gemeld && document.readyState === 'complete') {
        this.gemeld = true;
        console.info('[Simulise RV] menu van Simulise (aside#nav .nav-main) niet gevonden; knop Extensie nog niet geplaatst');
      }
      return;
    }
    const ul = document.querySelector('aside#nav ul.ext-menu') || this.maak();
    if (menu.nextElementSibling !== ul) menu.after(ul);   // direct onder het menu
  },

  /* Het venster met de instellingen. */
  open() {
    // Na bijwerken of herladen van de extensie is dit script losgekoppeld: dan kan het niets meer openen.
    if (!chrome.runtime?.id) { this.melding('Simulise RV is bijgewerkt of herladen. Herlaad deze pagina om de knop weer te gebruiken.'); return; }
    if (!this.host) {
      const { host, shadow } = Ext.eigenVak('ext-instellingen-venster', this.CSS);
      this.host = host;
      this.dialog = document.createElement('dialog');
      this.dialog.setAttribute('aria-label', 'Instellingen van Simulise RV');
      this.dialog.innerHTML = '<div class="vak"><div class="kop"><button type="button" aria-label="Sluiten" title="Sluiten">×</button></div></div>';
      const iframe = document.createElement('iframe');
      iframe.title = 'Instellingen van Simulise RV';
      iframe.src = chrome.runtime.getURL('paneel.html');
      this.dialog.querySelector('.vak').append(iframe);
      this.dialog.querySelector('button').onclick = () => this.dialog.close();
      this.dialog.addEventListener('click', (e) => { if (e.target === this.dialog) this.dialog.close(); });   // klik naast het venster
      shadow.append(this.dialog);
    }
    if (!this.dialog.open) this.dialog.showModal();
  },

  /* Korte melding onderin beeld (ook als de extensie losgekoppeld is: alleen gewone DOM). */
  melding(tekst) {
    const host = document.createElement('div');
    const shadow = host.attachShadow({ mode: 'open' });
    shadow.innerHTML = `<style>${this.CSS}</style><div class="melding" role="status"></div>`;
    shadow.querySelector('.melding').textContent = tekst;
    document.body.append(host);
    setTimeout(() => host.remove(), 6000);
  },

  destroy() {
    this.aan = false;
    this._stop?.();
    document.removeEventListener('click', this._klik, true);
    document.querySelector('aside#nav ul.ext-menu')?.remove();
    this.host?.remove();
    this.host = this.dialog = null;
  },
});
