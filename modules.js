/* Lijst van modules. Wordt gelezen door de content scripts (kern.js) en door het zijpaneel (paneel.js).
 * Nieuwe module toevoegen:
 *   1. maak modules/<id>.js met Ext.register({ id, init, update, destroy })
 *   2. zet hieronder een regel in MODULES (met groep uit GROEPEN) en een standaardwaarde in STANDAARD
 *   3. zet het bestand in manifest.json bij content_scripts, vóór start.js
 */
/* Groepen in het zijpaneel, in deze volgorde. */
globalThis.GROEPEN = [
  { id: 'interface', naam: 'Algemene interface' },
  { id: 'start', naam: 'Startscherm' },
  { id: 'overzicht', naam: 'Opdrachtenpagina' },
  { id: 'review', naam: 'Beoordelscherm' },
];

globalThis.MODULES = [
  { id: 'hulpknop', groep: 'interface', naam: 'Hulpknop verbergen', uitleg: 'Verbergt de knop "Hulp nodig?"', sleutel: 'hulpknopWeg' },
  { id: 'klassen', groep: 'start', naam: 'Klassen', uitleg: 'Knoppen naar je klassen op Start', sleutel: 'klassen' },
  { id: 'portfoliolinks', groep: 'interface', naam: 'Portfolio-links', uitleg: 'Portfolio-items op de studentpagina linken naar hun pagina', sleutel: 'portfolioLinks' },
  { id: 'compact', groep: 'overzicht', naam: 'Compacte opdrachten', uitleg: 'Compacte opdrachtenlijst en smaller beoordelscherm', sleutel: 'compact' },
  { id: 'inklappen', groep: 'overzicht', naam: 'Secties inklappen', uitleg: 'Klap secties op de opdrachtenpagina in', sleutel: 'inklappen' },
  { id: 'slank', groep: 'interface', naam: 'Slanke bovenbalk', uitleg: 'Lagere bovenbalk en paginakop', sleutel: 'slank' },
  { id: 'leerlijnen', groep: 'review', naam: 'Leerlijnen bij beoordelingen', uitleg: 'Kleur en niveau per leerlijn', sleutel: 'leerlijnen' },
  { id: 'deadline', groep: 'overzicht', naam: 'Op deadline', uitleg: 'Sorteer opdrachten op deadline', sleutel: 'deadlineVolgorde' },
  { id: 'filterbalk', groep: 'overzicht', naam: 'Eigen filterbalk', uitleg: 'Eigen balk met klassen en modulefilters', sleutel: 'filterbalk' },
  { id: 'reviewlinks', groep: 'overzicht', naam: 'Altijd naar beoordelen', uitleg: 'Open afgeronde opdrachten direct op Beoordelen', sleutel: 'reviewLinks' },
  { id: 'rapport', groep: 'overzicht', naam: 'Rapport en data', uitleg: 'Rapport, leerlijnenoverzicht en inlevergedrag', sleutel: 'rapport' },
  { id: 'naaronder', groep: 'review', naam: 'Knop naar onderen', uitleg: 'Knop naar onderen op bekijk- en beoordeelscherm', sleutel: 'naarOnder' },
  { id: 'teruggeven', groep: 'review', naam: 'Teruggeven aangevinkt', uitleg: 'Zet "Portfolio opdracht teruggeven" aan', sleutel: 'teruggeven' },
  { id: 'checklist', groep: 'review', naam: 'Checklist en feedback', uitleg: 'Checklist en snelle feedback', sleutel: 'checklist' },
  { id: 'sorteer', groep: 'review', naam: 'Studentenlijst sorteren', uitleg: 'Sorteer de studentenlijst', sleutel: 'sorteerLijst' },
];

/* Instellingen (chrome.storage.sync) met hun standaardwaarde. */
globalThis.STANDAARD = {
  hulpknopWeg: true,
  klassen: true,
  portfolioLinks: true,
  compact: true,
  inklappen: true,
  filterbalk: true,
  slank: true,
  leerlijnen: true,
  deadlineVolgorde: true,
  rapport: true,
  reviewLinks: true,
  naarOnder: true,
  checklist: true,
  sorteerLijst: true,
  teruggeven: true,
};
