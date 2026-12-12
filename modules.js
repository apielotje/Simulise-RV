/* Lijst van modules. Wordt gelezen door de content scripts (kern.js) en door het zijpaneel (paneel.js).
 * Nieuwe module toevoegen:
 *   1. maak modules/<id>.js met Ext.register({ id, init, update, destroy })
 *   2. zet hieronder een regel in MODULES en een standaardwaarde in STANDAARD
 *   3. zet het bestand in manifest.json bij content_scripts, vóór start.js
 */
globalThis.MODULES = [
  { id: 'hulpknop', naam: 'Hulpknop verbergen', uitleg: 'Verbergt de zwevende knop "Hulp nodig?" van Simulise', sleutel: 'hulpknopWeg' },
  { id: 'klassen', naam: 'Klassen', uitleg: 'Knoppen op je startpagina naar de opdrachten van RV1A, RV1B, RV2A, RV2B, RV3A en RV4A', sleutel: 'klassen' },
  { id: 'compact', naam: 'Compacte opdrachten', uitleg: 'Opdrachtenpagina van een groep kleiner (smallere kolommen, lagere rijen); op het bekijkscherm een smalle lijst met korte namen', sleutel: 'compact' },
  { id: 'inklappen', naam: 'Secties inklappen', uitleg: 'Klik op Meetmomenten, Opdrachten of een plan op de opdrachtenpagina om die sectie in of uit te klappen', sleutel: 'inklappen' },
  { id: 'slank', naam: 'Slanke bovenbalk', uitleg: 'Bovenbalk en paginakop (zoals Groepen met de tabs) minder hoog met kleinere icoontjes; met ingeklapte zijbalk alleen het logo op donker', sleutel: 'slank' },
  { id: 'leerlijnen', naam: 'Leerlijnen bij beoordelingen', uitleg: 'Op de opdrachtenpagina: afgeronde beoordelingen oranje of rood als niet alle leerlijnen gehaald zijn, en bij aanwijzen het niveau per leerlijn', sleutel: 'leerlijnen' },
  { id: 'deadline', naam: 'Op deadline', uitleg: 'Op de opdrachtenpagina: meetmomenten en opdrachten per sectie op deadline in plaats van op naam, zonder deadline onderaan', sleutel: 'deadlineVolgorde' },
  { id: 'filterbalk', naam: 'Eigen filterbalk', uitleg: 'Op de opdrachtenpagina: knoppen naar je klassen en filters per module (M01, M02, ...) in plaats van het filterveld van Simulise', sleutel: 'filterbalk' },
  { id: 'rapport', naam: 'Rapport per student', uitleg: 'Op de opdrachtenpagina: knop Rapport linksboven in de tabel voor een printbaar overzicht per student (opdrachten, status en leerlijnen) voor student en ouders', sleutel: 'rapport' },
];

/* Instellingen (chrome.storage.sync) met hun standaardwaarde. */
globalThis.STANDAARD = {
  hulpknopWeg: true,
  klassen: true,
  compact: true,
  inklappen: true,
  filterbalk: true,
  slank: true,
  leerlijnen: true,
  deadlineVolgorde: true,
  rapport: true,
};
