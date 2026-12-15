/* Knop "Extensie" (tandwiel) onderaan het menu van Simulise. Een klik opent het zijpaneel, nog een klik sluit het.
 * Deze module staat bewust niet in MODULES (modules.js): dan staat hij altijd aan en kun je jezelf niet buitensluiten.
 *
 * De knop staat in een eigen lijstje (ul.nav.nav-main.ext-menu) direct ná het menu van Simulise, niet ín dat menu.
 * Zo zit hij niet in de weg van Simulise zelf en ook niet van andere extensies die het menu ombouwen (de "schil"
 * van Simulise Docent deelt onbekende items in bij de ingeklapte groep "Meer" en verbergt ze dan).
 * Door dezelfde classes als het menu van Simulise (nav nav-main, li > a > i.fa + span) ziet hij er hetzelfde uit.
 * Vue bouwt het menu soms opnieuw op; Ext.volg zet de knop dan terug. */
Ext.register({
  id: 'instellingen',

  init(Ext) {
    this.aan = true;
    this.gemeld = false;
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
    a.title = 'Instellingen van Simulise RV openen of sluiten';
    const i = document.createElement('i');
    i.className = 'fa fa-fw fa-cog';
    const span = document.createElement('span');
    span.textContent = 'Extensie';
    a.append(i, span);
    // Chrome opent de zijbalk alleen vlak na een klik. Slaapt de achtergrond (background.js) dan nog, dan kan het
    // wakker worden te lang duren (gezien op een Mac) en weigert Chrome. Daarom wekken we hem al bij aanwijzen.
    const wek = () => { try { chrome.runtime.sendMessage({ type: 'ext-wek' }).catch(() => {}); } catch { /* losgekoppeld */ } };
    a.addEventListener('pointerenter', wek);
    a.addEventListener('focus', wek);
    a.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();   // niet laten afhandelen door de router van Simulise
      // Na bijwerken of herladen van de extensie is dit script losgekoppeld van de extensie; zeg dat dan.
      if (!chrome.runtime?.id) { this.melding('Simulise RV is bijgewerkt of herladen. Herlaad deze pagina om de knop weer te gebruiken.'); return; }
      chrome.runtime.sendMessage({ type: 'open-paneel' }).catch(() =>
        this.melding('Simulise RV is bijgewerkt of herladen. Herlaad deze pagina om de knop weer te gebruiken.'));
    });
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

  /* Korte melding onderin beeld; alleen gewone DOM, zodat het ook werkt als de extensie losgekoppeld is. */
  melding(tekst) {
    const host = document.createElement('div');
    host.className = 'ext-melding';
    const shadow = host.attachShadow({ mode: 'open' });
    shadow.innerHTML = `<style>div { position: fixed; left: 50%; bottom: 24px; transform: translateX(-50%); z-index: 2147483000;
      max-width: 90vw; padding: 10px 16px; border-radius: 8px; background: #1e2328; color: #fff;
      font: 14px system-ui, sans-serif; box-shadow: 0 4px 16px rgba(0, 0, 0, .3); }</style><div role="status"></div>`;
    shadow.querySelector('div').textContent = tekst;
    document.body.append(host);
    setTimeout(() => host.remove(), 6000);
  },

  destroy() {
    this.aan = false;
    this._stop?.();
    document.querySelector('aside#nav ul.ext-menu')?.remove();
  },
});
