import { parseArgs } from 'node:util'
import { generateCalendar } from './src/awb.js'

const USAGE = `Usage: awb2ics <options> > my_cal.ics

Options:
  -s, --street <street_name>            Ihr Straßenname
  -p, --plz <zipcode>                   Ihre Postleitzahl
  -n, --bn <building_number>            Ihre Hausnummer
  -z, --hz <building_number_addition>   Ihr Hausnummernzusatz
  -y, --year <year>                     Jahr der Abfuhrtermine
  -h, --help                            Hilfe anzeigen
`

let values
try {
  ({ values } = parseArgs({
    options: {
      street: { type: 'string', short: 's' },
      plz: { type: 'string', short: 'p' },
      bn: { type: 'string', short: 'n' },
      hz: { type: 'string', short: 'z', default: '' },
      year: { type: 'string', short: 'y' },
      help: { type: 'boolean', short: 'h' }
    }
  }))
} catch (error) {
  console.error(`${error.message}\n\n${USAGE}`)
  process.exit(1)
}

if (values.help || !values.street || !values.bn || !values.year || !values.plz) {
  console.log(USAGE)
  process.exit(values.help ? 0 : 1)
}

try {
  const { ics } = await generateCalendar({
    street: values.street,
    buildingNumber: values.bn,
    buildingNumberAddition: values.hz,
    plz: values.plz,
    year: values.year
  })
  process.stdout.write(ics)
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
