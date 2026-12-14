# Simulise RV: projectcontext

Eigen Chrome-extensie (Manifest V3) voor Simulise (`https://*.simulise.com/*`), het e-portfolio van het
Mediacollege. Opzet geïnspireerd op mark-jg/simulise-docent (zonder licentie, dus geen code daaruit kopiëren;
de kennis over de pagina's en GraphQL-vragen van Simulise in de CLAUDE.md van die repo is wel bruikbaar).

## Opbouw
- `modules.js` (MODULES + STANDAARD), `kern.js` (`Ext`: register, klaar, eigenVak, volg, gql), `start.js`
- `brug.js` (world MAIN): GraphQL met de sessie van de app, via postMessage `ext-gql` / `ext-gql-antwoord`
- `modules/klassen.js`: balk met klasknoppen boven de tegels van de startpagina, naar
  `/groups/school/<id>/assignments?filters=`. Id's op naam via `extKlassen` (viewer.groupsByType only SCHOOL_GROUP,
  zonder gearchiveerde), cache chrome.storage.local `klassenCache` 6 uur. Standaard `KLASSEN` (RV1A t/m RV4A), of de
  selectie in chrome.storage.sync `klassenKeuze` (namen van groepen). Tandwiel-knopje op de balk opent een kieslijst met
  alle huidige SCHOOL_GROUP-groepen (aanvinken welke klassen erin staan, opslaan); leeg = melding "Geen klassen gekozen".
  Startpagina = `.s-card` in beeld en (Start actief, of adres "/", of tegel met link naar /assignments/assigned). Op de echte startpagina (/@gebruiker) gecontroleerd: Start is daar
  actief en er staat een tegel met /assignments/assigned; de balk komt voor `div.p-0` (het tegelblok) en verschijnt pas
  na het ophalen van de klassen.
- `modules/slank.js`: alleen CSS (`html[data-ext-slank]`): bovenbalk `header.header.navbar` 60 -> 40px (niet de paginakop
  `header.header-md`!), blok eronder `section.vbox > header + section` top 40px, kleinere icoontjes/avatar. Ingeklapt
  (`body.nav-collapsed`, zijbalk in Simulise 70px, hier 44px, items blijven 37px hoog (wens gebruiker); knop inklappen = `aside#nav footer a.btn`, gecentreerd): logovak 44px donker rgb(46,51,65), `path.logo-text` weg (logo-svg 22px = 104px breed). Alleen met `aside#nav` (`:has`): de portfoliopagina (portfolio.simulise.com/@student/p/...) heeft body.nav-collapsed maar geen zijbalk.
  Ook de paginakop `#content header.header-md` (Groepen + tabs, Start + Aanpassen) 54 -> 38px; `.header-title` heeft
  min-height 54px in de cdn-CSS, blok eronder `header.header-md + section` top 38px. Avatar `.thumb-sm` margin-top -1px.
- `modules/startmenu.js` (niet in MODULES, altijd aan): item "Klassen" (li.ext-menu-klassen, oog/oog doorgestreept) in
  het menu Aanpassen op Start; zet chrome.storage.sync `klassen` om, net als het zijpaneel. Dat menu (ul.dropdown-menu
  naast button "Aanpassen") bestaat alleen zolang het open is; Ext.volg (50 ms) zet het item erin.
- `klassenlijst.js` (`ExtKlassen`): KLASSEN (standaard) of `klassenKeuze` uit chrome.storage.sync, id's op naam,
  klassenCache; gedeeld door klassen en filterbalk.
- `modules/portfoliolinks.js`: op de studentpagina (`/@gebruiker`, het dashboard met het Portfolio-paneel): Simulise
  rendert de titel en het icoon van elk portfolio-item als link zonder href (de app gebruikt `item.author.permalink`,
  maar `author.permalink` zit niet in de vraag). Deze module haalt met dezelfde vraag als de app
  (`dashboardTilePortfolioItems`, id = `@gebruiker` uit de link van het paneel, orderBy UPDATED_AT DESC) de
  `permalink` per item op en zet die als href op icoon en titel. Alleen lezen; niets bewaard, alleen in geheugen.
- `modules/filterbalk.js`: verbergt de filterbalk van Simulise (`.row:has(.selectize-eloGroupAssignments)`) en zet
  er een eigen balk voor: klasknoppen (huidige gemarkeerd) + knoppen per module van de RV-meetmomenten.
  Alleen titels (`a.divider-plan`) als "RV26-M01-You Connect-Finishweek" / "RV24 M08 finishweek": RV + cohort, M + nr,
  pitstop of finish. Niet: "Meetmoment RV burgerschap M1 (Cohort 2026)", "Module 1 Nederlands", "RV25 M5 BUR",
  "RV2-M7" (wens gebruiker). In Simulise hangt aan de RV-meetmomenten geen leerlijn (filteropties, optgroup skills),
  dus de titel is het enige kenmerk.
  Rijen verbergen met `data-ext-gefilterd`; lege secties en hun tussenrij ook. Gekozen modules onthouden in
  chrome.storage.local `mFilter` (over klassen heen); telt per klas alleen wat daar bestaat.
- `modules/inklappen.js`: klik op `td.divider-title` klapt de rijen tot de volgende sectie in (`data-ext-verborgen`),
  onthouden per sectienaam in chrome.storage.local `ingeklapt`. Alleen schrijven wat verandert (Ext.volg-lus).
- `modules/leerlijnen.js`: afgeronde cellen (`td[data-status=FINISHED]`) kleuren naar deel gehaalde leerlijnen
  (`data-ext-ll` vol/deels >= 50%/weinig; geen = gekoppeld maar niets beoordeeld: wit) en venstertje bij aanwijzen. Bij
  hover over een rij blijft het groen van 100% (`vol`) staan; Bootstrap's table-hover maakt het anders donkerder. Per cel `assignmentAssignedForUser(user: "@naam", id)`
  met `aspects` en `aspectReviewHistory { phase score attempt createdAt scoreName aspect { id name skill { weights } } }`
  (uit de fragmenten van getUserAssignmentAspects; nooit claimIfUnclaimed). Gehaald = score >= 1; RV-beroepsleerlijnen
  -1/0/1/2 (Niet beoordeeld, Nog niet aangetoond, Op koers, Boven verwachting), BAVA 0/1. `assignedAssignments` met
  filter group: geeft aspectReviewHistory leeg, dus per cel, 4 tegelijk. Cache `leerlijnenCache` { id: { t, u } },
  ouder dan 12 uur op de achtergrond verversen, na 60 dagen weg. De groepspagina zelf is HTML van de server; de
  vragen van de app staan in simulise.js (cdn).
  Niet-afgeronde cellen (behalve NOT_STARTED): alleen venstertje "x van y al beoordeeld", vers bij aanwijzen (1 min in
  geheugen, niet bewaard); `attempts { number }` om oordelen uit een vorige poging te markeren (bij open cellen in RV
  gezien: attempts leeg, history leeg).
  Scorekaart `#ext-ll-kop` in de kop van het bekijk- en beoordeelscherm: elke leerlijn is een link (nieuw tabblad) naar
  `/@student/education/aspect/<aspect.id>/phase/<stap>`. Stap uit het modulenummer in de titel (wens gebruiker): M01/M02 = 1, M03/M04 = 2,
  ... M09/M10 = 5; zonder M1-M10 in de titel de phase uit aspectReviewHistory (getal; gemeten: phase 1 = Stap 1). Handje en rand op de pillen. Daar staan
  Niveau bepaling en alle oordelen op die leerlijn met per oordeel ▾ "Beoordeling terugtrekken": de enige plek om een afgeronde
  beoordeling aan te passen (gevonden via de CLAUDE.md van mark-jg/simulise-docent, "beoordelen op leerlijn"). Op het beoordeelscherm zelf
  is een afgeronde opdracht alleen-lezen. Oude cache zonder aspect-id: één keer vers vragen.
  Toast `#ext-leerlijnen-toast` onderin met "x van y" en een balkje zolang er gevraagd wordt (ook bij verversen).
- `modules/deadline.js`: rijen per sectie (tussen `td.divider-title`/tussenrijen) op deadline uit "Deadline: dd-mm-jjjj uu:mm"
  in de eerste cel; zonder deadline ("Deadline aanpassen") onderaan. Oude plek in `data-ext-plek`, uit = terugzetten.
- `modules/rapport.js`: knop "Rapport" in het hoekvak (`thead th:first-child`) van de opdrachtentabel opent een keuzemenu
  (`#ext-rapport-menu`) met: Rapport per student (bestaand) en Leerlijnenoverzicht. Elk opent een venster (window.open +
  document.write, eigen CSS). Rapport per student: per student (kolom, naam uit de kop) een A4-pagina: simpele kop en één
  tabel met links de leerlijnen en als kolommen de opdrachten waar bij iemand leerlijnen bekend zijn (kop kort: "M1 Finish",
  volledige naam als title). Cel = niveau in kleur; nog niet afgerond = één cel over de kolom met de status. Zelfde rijen en
  kolommen voor iedereen. Keuzelijst één student/alle + Printen (pdf per student); gebruiker wil het simpel (geen balken,
  ringen of samenvattingen). Leerlijnenoverzicht (liggend A4): studenten x leerlijnen met per cel alleen de kleur van het
  meest recente oordeel (niet het hoogste) en de stap (fase) van dat oordeel erin; legenda onderaan legt de kleuren uit.
  Leerlijnen uit leerlijnenCache, anders dezelfde vraag als leerlijnen.js. Rijen met `data-ext-gefilterd` tellen niet mee.
  Namen alleen in dat venster, niet bewaard. Op de echte RV1A-pagina: 26 kolommen, sectienaam = tekst zonder `small`.
  Daarnaast in hetzelfde hoekvak een data-knop (`.ext-data-knop`, grafiek-icoon) die direct een dashboard in een nieuw tabblad
  opent (window.open + document.write, eigen CSS): kaarten (studenten, opdrachten, ingeleverd, op tijd, te laat, niet
  ingeleverd, nog open), gestapelde balken per opdracht en per student (op tijd, te laat, niet ingeleverd, nog open, tijd
  onbekend), histogram van het inlevermoment t.o.v. de deadline en een lijst van te late inleveringen. Inlevermomenten via
  dezelfde vraag als de deadline in leerlijnen.js (`endDate`, `deliveredAt` per cel met link, 4 tegelijk, alleen in geheugen);
  zonder deadline uit de GraphQL-vraag valt hij terug op "Deadline: ..." in de tabel. Knop "Export csv" downloadt alle cellen
  met `;`-scheiding en BOM (Klas;Student;Sectie;Opdracht;Deadline;Status;Ingeleverd;Te laat;Dagen t.o.v. deadline;Categorie).
  Namen alleen in dat venster en de csv, niet bewaard. Module heet in het zijpaneel "Rapport en data". Boven het dashboard
  een filterbalk met de klas als niet-klikbaar label en dezelfde moduleknoppen (M01/M02) als de filterbalk op de
  opdrachtenpagina; filtert kaarten, balken, histogram, late lijst en de csv. Het dashboard leest alleen de zichtbare
  rijen van de opdrachtenpagina (weggefilterde rijen tellen niet mee en worden ook niet opgehaald).
- `modules/reviewlinks.js`: op de opdrachtenpagina links in cellen FINISHED/HANDED_IN van /view naar /review (gemeten: FINISHED
  linkt altijd naar /view, en op /view zet Simulise geen blok Beoordelen, dus geen web; de studentenlijst linkt wel naar /review).
  Oude href in `data-ext-view`, uit = terug. Op /review van een afgeronde opdracht is er geen statusbalk, dus teruggeven doet niets.
- `modules/teruggeven.js`: op /assignment/<id>/review één keer per adres een klik op het vak "Portfolio opdracht teruggeven"
  (`.assignment-status-bar .group-list-items > .cursor-pointer`, `.meta`, modelvalue -1/1; gemeten) als het uit staat (wens gebruiker;
  Afronden geeft dan dooverWithFeedback). Zelf uitzetten blijft uit.
- `modules/naaronder.js`: ronde knop rechtsonder (16px boven `.fixed-bottom-bar` als die er is) (shadow root, `.ext-naaronder`) op /assignment/<id>/view|review die
  `section#scrollable-page-wrapper` (daar scrolt de hele pagina, gemeten) naar onderen scrolt; onderaan (< 40px) weg.
- `modules/checklist.js`: venstertje rechtsboven (fixed, shadow root `#ext-checklist`) alleen op /assignment/<id>/review (niet /view: wens gebruiker) met tabbladen
  (icoon + teller): Checklist = eerste genummerde lijst uit de omschrijving (`.spacing-bottom-30` met `h2` Omschrijving >
  `.renderable-html-content`; op het beoordeelscherm ingeklapt maar in de DOM, dus tekst uit de HTML, niet innerText; `<ol>`, of
  regels "1. ", "1) " of "01 " oplopend vanaf 1, minstens 2; docenten typen meestal "01 Debriefing" in losse `<p>`). Feedback =
  Onderzoek, Concept, Ontwerp, Compleetheid elk in 3 sterren (zelfde ster nog eens klikken = leeg; zin in de tooltip; wens
  gebruiker: sterren, geen tekst) plus algemene opmerkingen om aan te vinken (ziek, geen portfolio pagina met module uit de
  opdrachttitel `.assignment-details h1` als "M02 Kunstkamer" en aanpasbaar, te laat; constateringen, geen opdrachten — het
  meetmoment is voorbij). Klaar
  maakt het feedbackveld leeg en zet de zinnen erin (`.spacing-bottom-30` met `h2` Feedback > `.new-chat-item textarea`, gemeten;
  geen verzendknop, versturen doet de docent zelf) met een input-event voor Vue; bij Compleetheid 1 ook wat niet is afgevinkt.
  Pijltje klapt in (`checklistDicht`), laatste tabblad `checklistTab`. Ingeklapt hangt het venstertje rechts in de
  paginakop (`#content header.header-md`, de balk met de naam van de student): de container is transparant en de
  tabbladen en het pijltje staan als pillen op de balk (wens gebruiker), zie `plaats()`.
  chrome.storage.local `checklist` { id: { t, s, v, f, g } }, g = algemene opmerkingen { ziek, teLaat, portfolio: "M02 ..." },
  s = vingerafdruk van de lijst (andere lijst = opnieuw afvinken), na 60 dagen weg. Feedback is er altijd (wens gebruiker), ook zonder feedbackveld (afgerond, niet meer te typen): dan heet Klaar "Kopiëren" en gaan de zinnen naar het klembord.
- `modules/sorteer.js`: sorteerbalk boven de studentenlijst op /assignment/<id>/view|review (alleen als de lijst
  uitgeklapt is): achternaam (standaard), voornaam of status/beoordeling, met richtingknop. Volgorde via CSS `order`
  op de items (de lijst is daarvoor een flex-kolom); status uit `data-ext-ll` (vol/bijna/deels/weinig/geen, van
  leerlijnen) of anders het statusicoon. Keuze in chrome.storage.local `sorteerKeuze`, zonder namen.
- `modules/compact.js`: vooral CSS (stijl.css, `html[data-ext-compact]`) voor de opdrachtenpagina van een groep
  (`table.table-group-assignments-overview`). Simulise zet de 51px celhoogte in zijn cdn-CSS (niet uit te lezen) en
  padding-top inline, dus regels met !important. Gemeten op de echte pagina: kolom 75 -> 34px, tabel 676 -> 353px.
  In de studentenlijst op het bekijk- en beoordeelscherm volledige namen (niet afgekort) die met CSS op 100px worden
  afgekapt (...), statusvakje 28px breed (wens gebruiker). De lijst vult het paneel: geen padding of kop-/voetruimte
  eromheen, en de lijst scrolt zelf binnen de hoogte (`.review-group-panel` is een flex-kolom). Hoogte van het paneel = zichtbare hoogte van `#scrollable-page-wrapper` (compact.js zet `--ext-paneel-h`;
  Simulise zet inline 100vh - 40px, maar het scrollvak begint op 78px, dus het paneel stak 38px onder het scherm uit). Het terug-knopje van
  Simulise boven de lijst (`.review-group-panel > a` met `fa-angle-left`) is verborgen; compact.js zet een pijltje in
  een rondje (`.ext-terug`) voor de studentnaam in de paginakop, met dezelfde href (of de `_continue`-parameter).
  Deadline verlopen (`td[data-status=DEADLINE_PAST]`, class danger, rgb(242,222,222), grijs `i.fa-clock`) wit met rood
  klokje #d0463b (wens gebruiker).
  Ook het popupje bij een klik in het leerlijnenweb (`.education-aspect-review-modal`, 302px, popper met inline transform):
  rondjes `.education-skill-phase-circle` (16px, wit) in volgorde Niet beoordeeld (fa-ban), Nog niet aangetoond, Op koers,
  Boven verwachting (tooltips, niet in de DOM) worden altijd gekleurde bolletjes van 20px (geen tekst erin: wens gebruiker).
  Gekozen = Simulise zet inline `background-color` = getShadeForScore(leerlijnkleur): 0 = #d4d4d4, 1 = leerlijnkleur,
  2 = 40% donkerder (aanwijzen zet niets inline); bij Niet beoordeeld krijgt het rondje `.background-white` zonder icoon.
  Gekozen: dubbele rand en vinkje, de rest vager. GO (opslaan, grijs tot er een niveau is) en Herkansing sluiten elkaar uit.
  De rode prullenbak (`.modal-close-button`) roept closeAspect aan: sluit alleen (vraagt via sweetalert `.swal-overlay` bij
  niet-opgeslagen feedback), wist niets; hier een grijs kruisje "Sluiten". compact.js sluit het popupje bij een klik erbuiten
  die ook buiten begon, via die knop. Naam en kleur van de leerlijn staan niet in het popupje (web en labels zijn canvas, Vue zonder
  devtools-koppeling). compact.js leest bij een klik in het web de kleur van het label het dichtst bij die hoek uit de
  canvas-pixels (labels in de leerlijnkleur, bv. 7,181,151 en 211,117,255; grijze labels = niet bij de opdracht), anders
  terugrekenen uit de inline tint van het gekozen rondje (darkenHex = -40 per kanaal); --ext-k1.. op het popupje. Een tooltip (.tooltip) komt tussen de rondjes: tel met :nth-child(n of ...).
- `web.js` (world MAIN, hoort bij compact: alleen zolang `html[data-ext-compact]`): leerlijnenweb op het beoordeelscherm
  (canvas in `.spacing-bottom-30` met `h2` Beoordelen). Gemeten: Chart.js 4.6, type pie, namen via chartjs-plugin-datalabels
  (formatter), layout.padding 100/50 en aspectRatio 2 in een kolom `col-12 col-lg-8 col-md-10 mx-auto` (Bootstrap 5: width 66%),
  dus op een smal scherm een klein web met afgesneden labels. Chart.js is niet globaal; de instantie staat als `chart` op de
  Vue-component (Vue 3 prod: alleen `host._vnode` lopen, geen `_instance`), daarna `chart.constructor.getChart(canvas)`. Hier:
  formatter ingepakt ("1. Onderzoeken" -> "1. OND", alleen met nummer), marge 85/40, maintainAspectRatio false en de hoogte van
  het vak op de breedte (web max. 420px); kolom volle breedte via stijl.css.
  Labels: Simulise heeft datalabels-listeners (click: router naar `/@student/education/aspect/<id>/review`, zelfde tabblad; enter/leave:
  tooltip met de hele naam) en options.onClick (vak in het web: popupje of `/phase/<n>` met n = phaseCount - datasetIndex). Hier (wens
  gebruiker) click = nieuw tabblad naar `/@student/education/aspect/<aspectIdIndexMap[dataIndex]>/phase/<stap>` (stap uit M01-M10 in de
  titel, zie leerlijnen.js; zonder M-nummer `/review`), enter/leave zetten het handje op het canvas en roepen die van Simulise aan.
  `__ext` op de listeners niet opsombaar.
  Klik op een vakje in het web (options.onClick ingepakt, wens gebruiker): stap = phaseCount (proxy.context.diagram) - datasetIndex;
  `getUserAspectReviews(userId: "@student", filters ["aspect:<id>", "phase:<n>"])` (filter "assignmentAssigned:<id>" gaf op de echte
  pagina niets terug), alleen oordelen met reviewedAssignments.assignedAssignment.id = opdracht uit het adres. Gevonden: eigen popupje
  (#ext-web-oordeel, shadow root) met "Beoordeling terugtrekken" + bevestiging = mutatie `userAspectReviewDelete` ->
  `educationSkillAspectReviewDelete(input: { id })` (zelfde als withdrawReview in aspects.js, overleg: gevraagd door gebruiker), daarna herladen.
  Niets gevonden: onClick van Simulise.
  Scrollpositie van #scrollable-page-wrapper gaat via sessionStorage `extScroll` mee over het herladen (wens gebruiker). Uit = originele formatter, listeners, marge en hoogte terug.
- `modules/`: hulpknop, instellingen (knop Extensie in eigen `ul.ext-menu` onder `aside#nav .nav-main`;
  niet in MODULES, dus altijd aan)
- `paneel.html/.js`: zijpaneel (ook options_page), schakelaars in inklapbare groepen (`GROEPEN` in modules.js: Algemene interface, Startscherm, Opdrachtenpagina, Beoordelscherm; geen subgroepen). Standaard alles ingeklapt; open/dicht in chrome.storage.local `paneelOpen`; per groep een teller met aangevinkte modules, een schakelaar (ext-alle) om alles in die groep aan of uit te zetten (deels = half). Knop Extensie is een schakelaar: paneel.js houdt als zijpaneel een
  port `zijpaneel` met zijn windowId open, background.js (`openPanelen`) stuurt bij een klik `sluit` (window.close())
  of opent het paneel (sidePanel.open, zonder await vanwege de klik). Kleuren volgen licht/donker (Canvas, prefers-color-scheme);
  de themakleur van Chrome is niet uit te lezen.
- `bijwerken.js` + `github.js`: bijwerken vanaf deze openbare repo
  zonder token. Versie en bestanden via raw.githubusercontent.com (geen grens), de API alleen voor commit en
  bestandslijst (2 vragen per update; zonder token 60 per uur per internetadres, collega's delen dat op school).
  Tak is altijd `main`. In het zijpaneel: één knop die eerst controleert en pas daarna bijwerkt als er een hogere
  versie is; daarnaast Geforceerd bijwerken (altijd zichtbaar). Na het schrijven zet hij `herlaadTabs`;
  background.js onthoudt de Simulise-tabbladen (`simuliseTabs`, alleen nummers via start.js) en ververst ze bij de
  volgende start. De extensiemap (map.js, `ExtMap`, handle in IndexedDB
  `simulise-rv`) kies je op `welkom.html`, die background.js alleen bij reason 'install' opent; of later in het zijpaneel.
- De repo is openbaar: nooit tokens, wachtwoorden of studentgegevens committen.
- `tools/test.js`: test in headless Chromium met nagebootste Simulise en GitHub

## Regels
- **Elke wijziging aan de extensie (js, html, css, manifest) die naar main gaat: versie in manifest.json ophogen**,
  anders ziet de controle hem niet. Alleen documentatie of `tools/` gewijzigd (README.md, CLAUDE.md, test.js): niet ophogen.
  Fix of kleine aanpassing (tekst, kleur, selector): laatste getal omhoog (0.6.0 → 0.6.1). Iets nieuws (module, functie):
  middelste getal omhoog en laatste op 0 (0.6.1 → 0.7.0). `GH.nieuwer` vergelijkt per getal, dus 0.6.10 > 0.6.9.
- Voor elke push: `node tools/test.js` (in deze cloud: `NODE_PATH=$(npm root -g) node tools/test.js`).
- Nederlands in UI-teksten en commentaar.
- Geen persoonsgegevens van studenten in code, commits, logs of opslag. Uitzondering (op verzoek van Ruben): `leerlijnenCache` bewaart per
  beoordelings-id de uitslag per leerlijn, zonder namen of gebruikersnamen. Gebruikersnamen staan in URL's (`/@naam/...`).
- Niets naar externe servers behalve GitHub (alleen de eigen bestanden ophalen).
- Selecteer nooit op `data-v-xxxx` van Vue; eigen UI in een shadow root of met eigen classes (`ext-`).
- Alleen GraphQL-vragen die de app van Simulise zelf ook stelt; geen mutaties zonder overleg.
