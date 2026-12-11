/* Knop "Extensie" (tandwiel) onderaan het menu van Simulise. Een klik opent het zijpaneel.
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
    a.title = 'Instellingen van Simulise RV';
    const i = document.createElement('i');
    i.className = 'fa fa-fw fa-cog';
    const span = document.createElement('span');
    span.textContent = 'Extensie';
    a.append(i, span);
    a.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();   // niet laten afhandelen door de router van Simulise
      chrome.runtime.sendMessage({ type: 'open-paneel' });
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

  destroy() {
    this.aan = false;
    this._stop?.();
    document.querySelector('aside#nav ul.ext-menu')?.remove();
  },
});
