# Simulise RV

Een eigen Chrome-extensie voor Simulise (`*.simulise.com`). Alles draait lokaal in je browser.

## Installeren
1. Download de extensie: [Simulise-RV-main.zip](https://github.com/apielotje/Simulise-RV/archive/refs/heads/main.zip)
   en pak hem uit in een map die blijft staan (bijvoorbeeld `Documenten/Simulise-RV`). Of met git:
   `git clone https://github.com/apielotje/Simulise-RV`.
   Op een **Mac**: kies een map **buiten iCloud** (bijvoorbeeld `~/Simulise-RV` in je thuismap, niet
   `Documenten` of `Bureaublad` als die met iCloud Drive synchroniseren). macOS kan bestanden anders
   "offloaden" of sync-conflicten geven, waardoor Chrome de uitgepakte extensie niet meer kan laden of
   de update vastloopt. Zorg ook dat Chrome is bijgewerkt (het zijpaneel werkt vanaf Chrome 114).
2. Ga naar `chrome://extensions` en zet rechtsboven **Ontwikkelaarsmodus** aan.
3. Klik **Uitgepakte extensie laden** en kies de map met `manifest.json`.
4. Open Simulise. Het zijpaneel open je met de knop **Extensie** (tandwiel) onderaan het menu van Simulise,
   of met het icoon van de extensie (puzzelstukje, eventueel vastpinnen).
5. Er opent vanzelf een welkomstpagina: klik **Map kiezen** en kies dezelfde map. Eén keer; daarna werkt de
   extensie zichzelf bij. (Overgeslagen? Kan later in het zijpaneel: Bijwerken > Instellen.)

## Bijwerken
De extensie kijkt elk uur op GitHub (tak `main`) of `manifest.json` een hoger versienummer heeft. Zo ja, dan
krijgt het icoon een oranje ↑. In het zijpaneel bij **Bijwerken** klik je op **Controleren**; vindt hij een nieuwe
versie, dan wordt die knop **Bijwerken naar <versie>** en schrijft hij de gewijzigde bestanden in je extensiemap.
Daarna herlaadt de extensie zichzelf en ververst hij je Simulise-tabbladen automatisch. Gebeurt dat niet (bijvoorbeeld
omdat een tabblad net gesloten is), herlaad ze dan zelf. Chrome vraagt bij een update soms opnieuw om toestemming voor
de map (één klik). De repo is openbaar, er is geen GitHub-account of token nodig.

**Geforceerd bijwerken** staat altijd naast die knop: het haalt alles op wat afwijkt van GitHub, ook zonder nieuw
versienummer, en herlaadt de extensie (handig tijdens het ontwikkelen).

Er wordt nooit iets verwijderd: een bestand dat uit de repo is gehaald blijft in je map staan.
Met git kan het ook: `git pull` en dan ↻ bij de extensie in `chrome://extensions`.

## Zelf aanpassen
Na elke wijziging in de code: klik ↻ bij de extensie in `chrome://extensions` en herlaad Simulise.

## Hoe het werkt
| Bestand | Wat |
|---|---|
| `manifest.json` | Welke bestanden waar draaien |
| `modules.js` | Lijst van modules met hun instelling en standaardwaarde |
| `kern.js` | `Ext`: zet modules aan/uit en biedt hulpfuncties |
| `start.js` | Start alles (staat als laatste in het manifest) |
| `brug.js` | Draait in de pagina zelf; stelt GraphQL-vragen met je eigen Simulise-sessie |
| `stijl.css` | CSS op de pagina van Simulise |
| `paneel.html/.js` | Zijpaneel met een schakelaar per module |
| `background.js` | Opent het zijpaneel; controleert elk uur op updates |
| `github.js` | Praten met GitHub: versie controleren via raw.githubusercontent.com (gedeeld door achtergrond en zijpaneel) |
| `bijwerken.js` | Bijwerken in het zijpaneel: bestanden ophalen en in de extensiemap schrijven |
| `map.js` | De extensiemap kiezen, controleren en onthouden (gedeeld door welkomstpagina en zijpaneel) |
| `welkom.html/.js` | Welkomstpagina direct na installeren: extensiemap aanwijzen |
| `modules/` | De modules zelf; `instellingen.js` (knop Extensie in het menu) staat altijd aan |
| `tools/test.js` | Test tegen een nagebootste Simulise |

Content scripts kunnen niet met je Simulise-sessie praten. Daarom draait `brug.js` in de pagina zelf:
het onthoudt de headers van het eerste GraphQL-verzoek van de app en stelt daarmee jouw vragen.
Modules gebruiken dat via `Ext.gql(naam, query, variabelen)`.

### Hulpfuncties in `Ext`
- `Ext.klaar(fn)`: wacht tot `<body>` bestaat.
- `Ext.eigenVak(id, css)`: eigen element in een shadow root, buiten de CSS van Simulise.
- `Ext.volg(fn, ms)`: roept fn aan als de pagina verandert; geeft een stopfunctie terug.
- `Ext.gql(naam, query, variabelen)`: GraphQL-vraag, geeft `{ data, errors }`.
- `Ext.root`: het `<html>`-element, handig voor attributen waar `stijl.css` op reageert.
- `Ext.instellingen`: de huidige instellingen.

## Nieuwe module toevoegen
1. Maak `modules/<id>.js`:
   ```js
   Ext.register({
     id: 'mijnmodule',
     init(Ext) { /* aanzetten */ },
     update(Ext) { /* een instelling is veranderd (mag weg) */ },
     destroy(Ext) { /* alles opruimen wat init maakte */ },
   });
   ```
2. Zet een regel in `MODULES` en een standaardwaarde in `STANDAARD` (`modules.js`).
3. Zet het bestand in `manifest.json` bij `content_scripts`, vóór `start.js`.

Het zijpaneel toont de schakelaar dan vanzelf. Verhoog het versienummer in `manifest.json`, anders ziet
de controle op updates de wijziging niet (Geforceerd bijwerken wel).

## Testen
```
npm i -D playwright
npx playwright install chromium
node tools/test.js
```

## Aandachtspunten bij Simulise
- Selecteer nooit op `data-v-xxxx`: die veranderen bij elke versie van Simulise. Gebruik id's en
  Bootstrap-classes (`#content`, `#nav`, `.panel`, `.table-index`).
- Stel alleen GraphQL-vragen die de app zelf ook stelt (kijk in DevTools > Network > graphql).
  Afwijkende vragen geven vaak "Internal server error".
- Wees voorzichtig met mutaties (vragen die iets wijzigen), en met het openen van het beoordeelscherm:
  dat kan een inlevering al op jouw naam zetten.
- Geen persoonsgegevens van studenten in code, logs of opslag. Gebruikersnamen staan in URL's (`/@naam/...`).
