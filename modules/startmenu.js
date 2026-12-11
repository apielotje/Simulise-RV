/* Optie "Klassen" in het menu Aanpassen op de startpagina: zet de klassenbalk (module klassen) aan of uit, net als de
 * schakelaar in het zijpaneel (zelfde instelling, chrome.storage.sync klassen).
 * Staat bewust niet in MODULES (modules.js): dan staat hij altijd aan, ook als de klassenbalk uit staat, zodat je
 * hem hier weer aan kunt zetten.
 *
 * Het menu van Simulise bestaat alleen zolang het open is (Vue: div.btn-group > button "Aanpassen" + ul.dropdown-menu).
 * Elk item is li > a > i.fad.fa-fw.fa-eye (zichtbaar) of .fa-eye-slash (verborgen) + de naam. Ons item heeft dezelfde
 * opbouw en een eigen class (ext-menu-klassen); Ext.volg zet het erin zodra het menu opengaat. */
Ext.register({
  id: 'startmenu',

  init(Ext) {
    this.aan = true;
    this.Ext = Ext;
    Ext.klaar(() => {
      if (!this.aan) return;
      this.plaats();
      this._stop = Ext.volg(() => this.plaats(), 50);
    });
  },

  update() { this.plaats(); },   // instelling veranderd (ook via het zijpaneel): oogje bijwerken

  menu() {
    if (!document.querySelector('#content .header-title .fa-home')) return null;   // alleen op Start
    const knop = [...document.querySelectorAll('#content .btn-group > .dropdown-toggle')].find((b) => b.textContent.trim() === 'Aanpassen');
    return knop?.parentElement.querySelector(':scope > ul.dropdown-menu') || null;
  },

  plaats() {
    const ul = this.menu();
    if (!ul) return;
    let li = ul.querySelector(':scope > li.ext-menu-klassen');
    if (!li) {
      li = document.createElement('li');
      li.className = 'ext-menu-klassen';
      const a = document.createElement('a');
      a.href = '#';
      a.setAttribute('role', 'menuitem');
      a.append(document.createElement('i'), ' Klassen');
      a.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();          // menu open laten, net als bij de tegels van Simulise
        if (!chrome.runtime?.id) return;   // extensie herladen: dit script is losgekoppeld
        chrome.storage.sync.set({ klassen: !this.Ext.isAan('klassen') });
      });
      li.append(a);
      ul.append(li);
    }
    const aan = this.Ext.isAan('klassen');
    const i = li.querySelector('i');
    const cls = `fad fa-fw ${aan ? 'fa-eye' : 'fa-eye-slash'}`;
    if (i.className !== cls) i.className = cls;
    const titel = aan ? 'Klassenbalk verbergen' : 'Klassenbalk tonen';
    if (li.firstChild.title !== titel) li.firstChild.title = titel;
  },

  destroy() {
    this.aan = false;
    this._stop?.();
    document.querySelectorAll('li.ext-menu-klassen').forEach((li) => li.remove());
  },
});
