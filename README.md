# awb2ics

## Backup of https://github.com/asciidisco/awb2ics, just in case.. 

Abfuhrkalender ICS Generator für Köln AWB

Da die Stadt Köln & die AWB Betriebe es seit Jahren nicht hinbekommen die Abfuhrtermine
als [ICS anzubieten](https://www.offenedaten-koeln.de/anfragen/abfuhrtermine-im-ical-format), gibt es hier die inoffizielle Lösung.

Als gehostete Version: [https://bkix.github.io/awb2ics/](https://bkix.github.io/awb2ics/) (Original: [asciidisco.github.io/awb2ics](https://asciidisco.github.io/awb2ics/))

## Install

Benötigt Node.js >= 18.17. Keine weiteren Abhängigkeiten.

```
git clone https://github.com/bkix/awb2ics.git
cd awb2ics
npm test            # optional
node cli.js --help
```

## CLI

```
  Usage: awb2ics <options> > my_cal.ics

  Options:

    -s, --street <street_name>            Ihr Straßenname
    -p, --plz <zipcode>                   Ihre Postleitzahl
    -n, --bn <building_number>            Ihre Hausnummer
    -z, --hz <building_number_addition>   Ihr Hausnummernzusatz
    -y, --year <year>                     Jahr der Abfuhrtermine
        --start <HH:MM>                   Beginn der Termine (Standard: 06:00)
        --end <HH:MM>                     Ende der Termine (Standard: 07:00)
        --reminder <spec>                 Erinnerung: none, 30m, 2h, 1d oder evening@18:00
    -h, --help                            Hilfe anzeigen
```

Beispiel: Termin von 06:00 bis 07:00, Erinnerung am Vorabend um 18:00:

```
node cli.js -s "Venloer Str" -n 1 -p 50672 -y 2026 --reminder evening@18:00 > abfuhr.ics
```

## Programmatically

```js
import { generateCalendar } from './index.js'

const { ics, events } = await generateCalendar(
  { street: 'Venloer Str', buildingNumber: '1', plz: '50672', year: 2026 },
  {
    startTime: '06:00',
    endTime: '07:00',
    // null | { type: 'before', amount: 2, unit: 'hours' | 'minutes' | 'days' }
    //      | { type: 'evening-before', time: '18:00' }
    reminder: { type: 'evening-before', time: '18:00' }
  }
)
```

Die alte Callback-Variante `awb2ics(street, number, year, zip, addition, cb)` ist
weiterhin der Default-Export von `index.js`.

Die Termine werden als `Europe/Berlin`-Zeiten (mit VTIMEZONE) und mit stabilen UIDs
geschrieben, ein erneuter Import aktualisiert also bestehende Einträge.

## Website

Kein Build-Schritt nötig. Die Seite nutzt ES-Module und muss deshalb über HTTP
ausgeliefert werden (ein Doppelklick auf `index.html` / `file://` funktioniert nicht):

```
git clone https://github.com/bkix/awb2ics.git
cd awb2ics
python3 -m http.server 8000   # oder: npx serve
open http://localhost:8000
```

Der Workflow `.github/workflows/pages.yml` testet und veröffentlicht die Seite bei jedem
Push auf `master` über GitHub Pages (Repository-Einstellungen → Pages → Source: *GitHub Actions*).
Die Seite hat eine strenge Content-Security-Policy und spricht ausschließlich `www.awbkoeln.de` an.
