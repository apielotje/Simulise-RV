# Simulise RV: projectcontext

Eigen Chrome-extensie (Manifest V3) voor Simulise (`https://*.simulise.com/*`), het e-portfolio van het
Mediacollege. Opzet geïnspireerd op mark-jg/simulise-docent (zonder licentie, dus geen code daaruit kopiëren;
de kennis over de pagina's en GraphQL-vragen van Simulise in de CLAUDE.md van die repo is wel bruikbaar).

## Opbouw
- `modules.js` (MODULES + STANDAARD), `kern.js` (`Ext`: register, klaar, eigenVak, volg, gql), `start.js`
- `brug.js` (world MAIN): GraphQL met de sessie van de app, via postMessage `ext-gql` / `ext-gql-antwoord`
- `modules/klassen.js`: balk met klasknoppen (KLASSEN, nu RV1A t/m RV4A) boven de tegels van de startpagina, naar
  `/groups/school/<id>/assignments?filters=`. Id's op naam via `extKlassen` (viewer.groupsByType only SCHOOL_GROUP,
  zonder gearchiveerde), cache chrome.storage.local `klassenCache` 6 uur. Startpagina = `.s-card` in beeld en (Start actief,
  of adres "/", of tegel met link naar /assignments/assigned). Op de echte startpagina (/@gebruiker) gecontroleerd: Start is daar
  actief en er staat een tegel met /assignments/assigned; de balk komt voor `div.p-0` (het tegelblok) en verschijnt pas
  na het ophalen van de klassen.
- `modules/slank.js`: alleen CSS (`html[data-ext-slank]`): bovenbalk `header.header.navbar` 60 -> 40px (niet de paginakop
  `header.header-md`!), blok eronder `section.vbox > header + section` top 40px, kleinere icoontjes/avatar. Ingeklapt
  (`body.nav-collapsed`, zijbalk in Simulise 70px, hier 44px, items blijven 37px hoog (wens gebruiker); knop inklappen = `aside#nav footer a.btn`, gecentreerd): logovak 44px donker rgb(46,51,65), `path.logo-text` weg (logo-svg 22px = 104px breed).
  Ook de paginakop `#content header.header-md` (Groepen + tabs, Start + Aanpassen) 54 -> 38px; `.header-title` heeft
  min-height 54px in de cdn-CSS, blok eronder `header.header-md + section` top 38px. Avatar `.thumb-sm` margin-top -1px.
- `modules/startmenu.js` (niet in MODULES, altijd aan): item "Klassen" (li.ext-menu-klassen, oog/oog doorgestreept) in
  het menu Aanpassen op Start; zet chrome.storage.sync `klassen` om, net als het zijpaneel. Dat menu (ul.dropdown-menu
  naast button "Aanpassen") bestaat alleen zolang het open is; Ext.volg (50 ms) zet het item erin.
- `klassenlijst.js` (`ExtKlassen`): KLASSEN, id's op naam, klassenCache; gedeeld door klassen en filterbalk.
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
  (`data-ext-ll` vol/deels >= 50%/weinig) en venstertje bij aanwijzen. Per cel `assignmentAssignedForUser(user: "@naam", id)`
  met `aspects` en `aspectReviewHistory { phase score attempt createdAt scoreName aspect { id name skill { weights } } }`
  (uit de fragmenten van getUserAssignmentAspects; nooit claimIfUnclaimed). Gehaald = score >= 1; RV-beroepsleerlijnen
  -1/0/1/2 (Niet beoordeeld, Nog niet aangetoond, Op koers, Boven verwachting), BAVA 0/1. `assignedAssignments` met
  filter group: geeft aspectReviewHistory leeg, dus per cel, 4 tegelijk. Cache `leerlijnenCache` { id: { t, u } },
  ouder dan 12 uur op de achtergrond verversen, na 60 dagen weg. De groepspagina zelf is HTML van de server; de
  vragen van de app staan in simulise.js (cdn).
  Niet-afgeronde cellen (behalve NOT_STARTED): alleen venstertje "x van y al beoordeeld", vers bij aanwijzen (1 min in
  geheugen, niet bewaard); `attempts { number }` om oordelen uit een vorige poging te markeren (bij open cellen in RV
  gezien: attempts leeg, history leeg).
  Toast `#ext-leerlijnen-toast` onderin met "x van y" en een balkje zolang er gevraagd wordt (ook bij verversen).
- `modules/deadline.js`: rijen per sectie (tussen `td.divider-title`/tussenrijen) op deadline uit "Deadline: dd-mm-jjjj uu:mm"
  in de eerste cel; zonder deadline ("Deadline aanpassen") onderaan. Oude plek in `data-ext-plek`, uit = terugzetten.
- `modules/rapport.js`: knop "Rapport" in het hoekvak (`thead th:first-child`) van de opdrachtentabel; opent een venster
  (window.open + document.write, eigen CSS) met per student (kolom, naam uit de kop) een A4-pagina: simpele kop en één
  tabel met links de leerlijnen en als kolommen de opdrachten waar bij iemand leerlijnen bekend zijn (kop kort: "M1 Finish",
  volledige naam als title). Cel = niveau in kleur; nog niet afgerond = één cel over de kolom met de status. Zelfde rijen en
  kolommen voor iedereen. Leerlijnen uit leerlijnenCache, anders dezelfde vraag als leerlijnen.js. Rijen met
  `data-ext-gefilterd` tellen niet mee. Keuzelijst één student/alle + Printen (pdf per student); gebruiker wil het simpel
  (geen balken, ringen of samenvattingen). Namen alleen in dat venster, niet bewaard. Op de echte RV1A-pagina: 26 kolommen, sectienaam = tekst zonder `small`.
- `modules/naaronder.js`: ronde knop rechtsonder (shadow root, `.ext-naaronder`) op /assignment/<id>/view|review die
  `section#scrollable-page-wrapper` (daar scrolt de hele pagina, gemeten) naar onderen scrolt; onderaan (< 40px) weg.
- `modules/compact.js`: alleen CSS (stijl.css, `html[data-ext-compact]`) voor de opdrachtenpagina van een groep
  (`table.table-group-assignments-overview`). Simulise zet de 51px celhoogte in zijn cdn-CSS (niet uit te lezen) en
  padding-top inline, dus regels met !important. Gemeten op de echte pagina: kolom 75 -> 34px, tabel 676 -> 353px.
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
- `modules/`: hulpknop, instellingen (knop Extensie in eigen `ul.ext-menu` onder `aside#nav .nav-main`;
  niet in MODULES, dus altijd aan)
- `paneel.html/.js`: zijpaneel (ook options_page), schakelaars in groepen (`GROEPEN` in modules.js, `groep` per module: Beoordelen, Startscherm, Algemene interface). Knop Extensie is een schakelaar: paneel.js houdt als zijpaneel een
  port `zijpaneel` met zijn windowId open, background.js (`openPanelen`) stuurt bij een klik `sluit` (window.close())
  of opent het paneel (sidePanel.open, zonder await vanwege de klik). Kleuren volgen licht/donker (Canvas, prefers-color-scheme);
  de themakleur van Chrome is niet uit te lezen.
- `bijwerken.js` + `github.js`: bijwerken vanaf deze openbare repo
  zonder token. Versie en bestanden via raw.githubusercontent.com (geen grens), de API alleen voor commit en
  bestandslijst (2 vragen per update; zonder token 60 per uur per internetadres, collega's delen dat op school).
  Tak in chrome.storage.local `ghTak`. De extensiemap (map.js, `ExtMap`, handle in IndexedDB `simulise-rv`) kies je
  op `welkom.html`, die background.js alleen bij reason 'install' opent; of later in het zijpaneel.
- De repo is openbaar: nooit tokens, wachtwoorden of studentgegevens committen.
- `tools/test.js`: test in headless Chromium met nagebootste Simulise en GitHub

## Regels
- **Elke wijziging aan de extensie (js, html, css, manifest) die naar main gaat: versie in manifest.json ophogen**,
  anders ziet "Nu bijwerken" hem niet. Alleen documentatie of `tools/` gewijzigd (README.md, CLAUDE.md, test.js): niet ophogen.
  Fix of kleine aanpassing (tekst, kleur, selector): laatste getal omhoog (0.6.0 → 0.6.1). Iets nieuws (module, functie):
  middelste getal omhoog en laatste op 0 (0.6.1 → 0.7.0). `GH.nieuwer` vergelijkt per getal, dus 0.6.10 > 0.6.9.
- Voor elke push: `node tools/test.js` (in deze cloud: `NODE_PATH=$(npm root -g) node tools/test.js`).
- Nederlands in UI-teksten en commentaar.
- Geen persoonsgegevens van studenten in code, commits, logs of opslag. Uitzondering (op verzoek van Ruben): `leerlijnenCache` bewaart per
  beoordelings-id de uitslag per leerlijn, zonder namen of gebruikersnamen. Gebruikersnamen staan in URL's (`/@naam/...`).
- Niets naar externe servers behalve GitHub (alleen de eigen bestanden ophalen).
- Selecteer nooit op `data-v-xxxx` van Vue; eigen UI in een shadow root of met eigen classes (`ext-`).
- Alleen GraphQL-vragen die de app van Simulise zelf ook stelt; geen mutaties zonder overleg.
