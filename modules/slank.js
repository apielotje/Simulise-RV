/* Slanke bovenbalk: de balk met het logo, zoeken, meldingen en je naam (header.header.navbar) van 60 naar 40px, kleinere
 * icoontjes en avatar. Ook de paginakop eronder (header.header-md: "Groepen / RV3A" met de tabs, "Start / Aanpassen")
 * van 54 naar 38px. Met ingeklapte zijbalk (body.nav-collapsed) blijft het logovak donker zoals de zijbalk, even
 * breed (70px) en alleen met het icoon, zonder de naam Simulise. Alleen CSS: zet een attribuut op <html>; de regels
 * staan in stijl.css onder html[data-ext-slank]. */
Ext.register({
  id: 'slank',
  init(Ext) { Ext.root.setAttribute('data-ext-slank', ''); },
  destroy(Ext) { Ext.root.removeAttribute('data-ext-slank'); },
});
