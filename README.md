# awb2ics

## Backup of https://github.com/asciidisco/awb2ics, just in case.. 

Abfuhrkalender ICS Generator für Köln AWB

Da die Stadt Köln & die AWB Betriebe es seit Jahren nicht hinbekommen die Abfuhrtermine
als [ICS anzubieten](https://www.offenedaten-koeln.de/anfragen/abfuhrtermine-im-ical-format), gibt es hier die inoffizielle Lösung.

Als gehostete Version: [https://asciidisco.github.io/awb2ics/](https://asciidisco.github.io/awb2ics/)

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
    -h, --help                            Hilfe anzeigen
```

## Programmatically

```js
import { generateCalendar } from './index.js'

const { ics, events } = await generateCalendar({
  street: 'Venloer Str', buildingNumber: '1', plz: '50672', year: 2026
})
```

Die alte Callback-Variante `awb2ics(street, number, year, zip, addition, cb)` ist
weiterhin der Default-Export von `index.js`.

Die Termine werden als `Europe/Berlin`-Zeiten (mit VTIMEZONE) und mit stabilen UIDs
geschrieben, ein erneuter Import aktualisiert also bestehende Einträge.

## Website

```
git clone git@github.com:asciidisco/awb2ics.git
npm run browser
open index.html 
```
