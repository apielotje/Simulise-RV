/* Knop "Extensie" (tandwiel) onderaan het menu van Simulise (aside#nav .nav-main). Een klik opent het zijpaneel.
 * Deze module staat bewust niet in MODULES (modules.js): dan staat hij altijd aan en kun je jezelf niet buitensluiten.
 * De knop gebruikt dezelfde opbouw en classes als de menu-items van Simulise (li > a > i.fa + span), zodat hij erbij past.
 * Vue bouwt het menu soms opnieuw op; Ext.volg zet de knop dan terug. */
Ext.register({
  id: 'instellingen',

  init(Ext) {
    this.aan = true;
    Ext.klaar(() => {
      if (!this.aan) return;
      this.plaats();
      this._stop = Ext.volg(() => this.plaats(), 1000);
    });
  },

  plaats() {
    const menu = document.querySelector('aside#nav .nav-main');
    if (!menu) return;
    let li = menu.querySelector(':scope > li.ext-instellingen');
    if (!li) {
      li = document.createElement('li');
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
    }
    if (menu.lastElementChild !== li) menu.append(li);   // altijd onderaan
  },

  destroy() {
    this.aan = false;
    this._stop?.();
    document.querySelector('aside#nav li.ext-instellingen')?.remove();
  },
});
