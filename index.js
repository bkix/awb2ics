import { generateCalendar } from './src/awb.js'

export { generateCalendar, findStreet, fetchEvents, validateInput } from './src/awb.js'
export { buildIcs } from './src/ics.js'

// Callback API kept for backwards compatibility: (street, number, year, plz, addition, cb)
export default function awb2ics (street, buildingNumber, year, plz, buildingNumberAddition, cb) {
  if (!cb && typeof buildingNumberAddition === 'function') {
    cb = buildingNumberAddition
    buildingNumberAddition = ''
  }
  generateCalendar({ street, buildingNumber, year, plz, buildingNumberAddition })
    .then(({ ics }) => cb(null, ics), (error) => cb(error, null))
}
