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
  { id: 'beoordelen', naam: 'Beoordelen', uitleg: 'De opdrachtenpagina en het beoordelscherm', subgroepen: [
    { id: 'overzicht', naam: 'Opdrachtenpagina' },
    { id: 'review', naam: 'Beoordelscherm' },
  ] },
];

globalThis.MODULES = [
  { id: 'hulpknop', groep: 'interface', naam: 'Hulpknop verbergen', uitleg: 'Verbergt de zwevende knop "Hulp nodig?" van Simulise', sleutel: 'hulpknopWeg' },
  { id: 'klassen', groep: 'start', naam: 'Klassen', uitleg: 'Knoppen op je startpagina naar de opdrachten van RV1A, RV1B, RV2A, RV2B, RV3A en RV4A', sleutel: 'klassen' },
  { id: 'compact', groep: 'beoordelen', subgroep: 'overzicht', naam: 'Compacte opdrachten', uitleg: 'Opdrachtenpagina van een groep kleiner (smallere kolommen, lagere rijen); op het bekijkscherm een smalle lijst met korte namen; op het beoordeelscherm een groter leerlijnenweb met korte namen (1. OND); klik op een naam opent die leerlijn van de student bij de juiste stap (M01/M02 = stap 1 ...) in een nieuw tabblad', sleutel: 'compact' },
  { id: 'inklappen', groep: 'beoordelen', subgroep: 'overzicht', naam: 'Secties inklappen', uitleg: 'Klik op Meetmomenten, Opdrachten of een plan op de opdrachtenpagina om die sectie in of uit te klappen', sleutel: 'inklappen' },
  { id: 'slank', groep: 'interface', naam: 'Slanke bovenbalk', uitleg: 'Bovenbalk en paginakop (zoals Groepen met de tabs) minder hoog met kleinere icoontjes; met ingeklapte zijbalk alleen het logo op donker', sleutel: 'slank' },
  { id: 'leerlijnen', groep: 'beoordelen', subgroep: 'review', naam: 'Leerlijnen bij beoordelingen', uitleg: 'Op de opdrachtenpagina: afgeronde beoordelingen oranje of rood als niet alle leerlijnen gehaald zijn, en bij aanwijzen het niveau per leerlijn. Op het bekijk- en beoordeelscherm opent een klik op een leerlijn in de kop de leerlijnpagina van de student (nieuw tabblad), waar je een oordeel aanpast of terugtrekt', sleutel: 'leerlijnen' },
  { id: 'deadline', groep: 'beoordelen', subgroep: 'overzicht', naam: 'Op deadline', uitleg: 'Op de opdrachtenpagina: meetmomenten en opdrachten per sectie op deadline in plaats van op naam, zonder deadline onderaan', sleutel: 'deadlineVolgorde' },
  { id: 'filterbalk', groep: 'beoordelen', subgroep: 'overzicht', naam: 'Eigen filterbalk', uitleg: 'Op de opdrachtenpagina: knoppen naar je klassen en filters per module (M01, M02, ...) in plaats van het filterveld van Simulise', sleutel: 'filterbalk' },
  { id: 'reviewlinks', groep: 'beoordelen', subgroep: 'overzicht', naam: 'Altijd naar beoordelen', uitleg: 'Op de opdrachtenpagina: afgeronde en ingeleverde opdrachten openen op het beoordeelscherm (met leerlijnenweb) in plaats van het bekijkscherm', sleutel: 'reviewLinks' },
  { id: 'rapport', groep: 'beoordelen', subgroep: 'overzicht', naam: 'Rapport per student', uitleg: 'Op de opdrachtenpagina: knop Rapport linksboven in de tabel voor een printbaar overzicht per student (opdrachten, status en leerlijnen) voor student en ouders', sleutel: 'rapport' },
  { id: 'naaronder', groep: 'beoordelen', subgroep: 'review', naam: 'Knop naar onderen', uitleg: 'Op het bekijk- en beoordeelscherm: ronde knop rechtsonder die in één keer naar onderen scrolt; weg zodra je onderaan bent', sleutel: 'naarOnder' },
  { id: 'teruggeven', groep: 'beoordelen', subgroep: 'review', naam: 'Teruggeven aangevinkt', uitleg: 'Op het beoordeelscherm staat "Portfolio opdracht teruggeven" onderin vanzelf aan (één keer per student; zelf uitzetten blijft uit). Let op: Afronden geeft de opdracht dan terug aan de student om opnieuw in te leveren', sleutel: 'teruggeven' },
  { id: 'checklist', groep: 'beoordelen', subgroep: 'review', naam: 'Checklist en feedback', uitleg: 'Op het beoordeelscherm rechtsboven: een checklist uit de genummerde lijst in de omschrijving, en snelle feedback met sterren (onderzoek, concept, ontwerp, compleetheid) plus algemene opmerkingen, die je met Klaar in het feedbackveld zet (zonder veld: naar het klembord)', sleutel: 'checklist' },
  { id: 'sorteer', groep: 'beoordelen', subgroep: 'review', naam: 'Studentenlijst sorteren', uitleg: 'Op het bekijk- en beoordeelscherm: sorteerbalk boven de lijst met studenten (achternaam, voornaam of status/beoordeling, met richting)', sleutel: 'sorteerLijst' },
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
  reviewLinks: true,
  naarOnder: true,
  checklist: true,
  sorteerLijst: true,
  teruggeven: true,
};
