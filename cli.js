import { parseArgs } from 'node:util'
import { generateCalendar } from './src/awb.js'
import { parseReminder, DEFAULT_START_TIME, DEFAULT_END_TIME } from './src/ics.js'

const USAGE = `Usage: awb2ics <options> > my_cal.ics

Options:
  -s, --street <street_name>            Ihr Straßenname
  -p, --plz <zipcode>                   Ihre Postleitzahl
  -n, --bn <building_number>            Ihre Hausnummer
  -z, --hz <building_number_addition>   Ihr Hausnummernzusatz
  -y, --year <year>                     Jahr der Abfuhrtermine
      --start <HH:MM>                   Beginn der Termine (Standard: ${DEFAULT_START_TIME})
      --end <HH:MM>                     Ende der Termine (Standard: ${DEFAULT_END_TIME})
      --reminder <spec>                 Erinnerung: none, 30m, 2h, 1d oder evening@18:00
                                        (Standard: none)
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
      start: { type: 'string', default: DEFAULT_START_TIME },
      end: { type: 'string', default: DEFAULT_END_TIME },
      reminder: { type: 'string', default: 'none' },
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
  }, {
    startTime: values.start,
    endTime: values.end,
    reminder: parseReminder(values.reminder)
  })
  process.stdout.write(ics)
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
