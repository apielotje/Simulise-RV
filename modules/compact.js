/* Compacte opdrachtenpagina van een groep (/groups/school/<id>/assignments): smallere kolommen per student,
 * een lagere kop met schuine namen, lagere rijen en sectiekoppen zonder de vaste uitleg. Alleen CSS: zet een
 * attribuut op <html>; de regels staan in stijl.css onder html[data-ext-compact]. */
Ext.register({
  id: 'compact',
  init(Ext) { Ext.root.setAttribute('data-ext-compact', ''); },
  destroy(Ext) { Ext.root.removeAttribute('data-ext-compact'); },
});
