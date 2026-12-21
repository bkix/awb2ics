import { buildIcs } from './ics.js'

const API_BASE = 'https://www.awbkoeln.de/api'
const REQUEST_TIMEOUT_MS = 15000
const MAX_RESPONSE_CHARS = 5 * 1024 * 1024

export const validateInput = ({ street, buildingNumber, buildingNumberAddition = '', plz, year }) => {
  const text = (value) => String(value == null ? '' : value).trim()
  if (!text(street) || text(street).length > 100) throw new Error('Ungültiger Straßenname')
  if (!/^\d{1,5}$/.test(text(buildingNumber))) throw new Error('Ungültige Hausnummer')
  if (text(buildingNumberAddition) && !/^[A-Za-z0-9 -]{1,10}$/.test(text(buildingNumberAddition))) {
    throw new Error('Ungültiger Hausnummernzusatz')
  }
  if (!/^\d{5}$/.test(text(plz))) throw new Error('Ungültige Postleitzahl (5 Ziffern erwartet)')
  const y = Number(text(year))
  if (!Number.isInteger(y) || y < 2000 || y > 2100) throw new Error('Ungültiges Jahr (2000-2100 erwartet)')
  return {
    street: text(street),
    buildingNumber: text(buildingNumber),
    buildingNumberAddition: text(buildingNumberAddition),
    plz: text(plz),
    year: y
  }
}

const getJson = async (endpoint, params, fetchImpl) => {
  const url = `${API_BASE}/${endpoint}?${new URLSearchParams({ ...params, form: 'json' })}`
  let response
  try {
    response = await fetchImpl(url, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) })
  } catch (error) {
    if (error && error.name === 'TimeoutError') throw new Error('Zeitüberschreitung bei der Anfrage an die AWB Köln')
    throw new Error(`AWB Köln nicht erreichbar: ${error && error.message}`)
  }
  if (response.status !== 200) throw new Error(`Anfrage fehlgeschlagen (Status ${response.status})`)
  const contentType = response.headers.get('content-type') || ''
  if (!/^application\/json/.test(contentType)) {
    throw new Error(`Unerwarteter Content-Type: ${contentType || 'keiner'}`)
  }
  const raw = await response.text()
  if (raw.length > MAX_RESPONSE_CHARS) throw new Error('Antwort der AWB Köln ist zu groß')
  try {
    return JSON.parse(raw)
  } catch {
    throw new Error('Ungültige Antwort der AWB Köln')
  }
}

export const findStreet = async (input, fetchImpl = globalThis.fetch) => {
  const { street, buildingNumber, buildingNumberAddition, plz } = validateInput(input)
  const result = await getJson('streets', {
    street_name: street,
    building_number: buildingNumber,
    building_number_addition: buildingNumberAddition
  }, fetchImpl)
  const items = result && Array.isArray(result.data) ? result.data : []
  const match = items.find((item) => String(item.zipcode) === plz)
  if (!match) throw new Error('Keine passende Adresse bei der AWB Köln gefunden')
  return match
}

export const fetchEvents = async (streetMatch, input, fetchImpl = globalThis.fetch) => {
  const { year, buildingNumberAddition } = validateInput(input)
  const result = await getJson('calendar', {
    building_number: streetMatch.building_number,
    street_code: streetMatch.street_code,
    start_year: year,
    end_year: year,
    start_month: 1,
    end_month: 12,
    building_number_addition: buildingNumberAddition
  }, fetchImpl)
  if (!result || !Array.isArray(result.data)) throw new Error('Ungültige Antwort der AWB Köln')
  return result.data
}

// Resolves to { ics, events, street }
export const generateCalendar = async (input, options = {}, fetchImpl = globalThis.fetch) => {
  const street = await findStreet(input, fetchImpl)
  const events = await fetchEvents(street, input, fetchImpl)
  const ics = buildIcs(events, { ...options, uidSeed: `${street.street_code}-${street.building_number}` })
  return { ics, events, street }
}
