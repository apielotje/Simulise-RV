/* Voorbeeld 1, alleen CSS: zet een attribuut op <html>; stijl.css verbergt dan de hulpknop. */
Ext.register({
  id: 'hulpknop',
  init(Ext) { Ext.root.setAttribute('data-ext-hulpknop-weg', ''); },
  destroy(Ext) { Ext.root.removeAttribute('data-ext-hulpknop-weg'); },
});
