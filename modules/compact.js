/* Compacte opdrachtenpagina van een groep (/groups/school/<id>/assignments): smallere kolommen per student,
 * een lagere kop met schuine namen, lagere rijen en sectiekoppen zonder de vaste uitleg. Op het bekijk- en
 * beoordeelscherm de kop als kaartje links met de omschrijving ernaast. Vooral CSS: zet een attribuut op <html>; de
 * regels staan in stijl.css onder html[data-ext-compact]. Het kaartje krijgt hier met JS dezelfde hoogte als het blok
 * Omschrijving ernaast (andere tak in de DOM, dus niet met CSS te doen); alleen schrijven als de hoogte verandert. */
Ext.register({
  id: 'compact',
  init(Ext) {
    this.aan = true;
    Ext.root.setAttribute('data-ext-compact', '');
    this.meet = () => {
      const kaart = document.querySelector('.review-group-panel + .flex-column > .full-width-wrapper .width-filling-header');
      const oms = document.querySelector('.review-group-panel + .flex-column > .fluid-container-max-width > .spacing-bottom-30');
      if (!kaart || !oms) return;
      const h = Math.max(150, Math.round(oms.getBoundingClientRect().bottom - kaart.getBoundingClientRect().top));
      if (kaart.style.getPropertyValue('--ext-hoogte') !== `${h}px`) kaart.style.setProperty('--ext-hoogte', `${h}px`);
    };
    this._rs = () => this.meet();
    window.addEventListener('resize', this._rs);
    Ext.klaar(() => { if (!this.aan) return; this.meet(); this._stop = Ext.volg(this.meet, 300); });
  },
  destroy(Ext) {
    this.aan = false;
    this._stop?.();
    window.removeEventListener('resize', this._rs);
    document.querySelectorAll('.width-filling-header').forEach((k) => k.style.removeProperty('--ext-hoogte'));
    Ext.root.removeAttribute('data-ext-compact');
  },
});
