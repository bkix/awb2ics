import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildIcs, foldLine, escapeText } from '../src/ics.js'
import { generateCalendar, validateInput } from '../src/awb.js'

const NOW = new Date('2026-01-01T00:00:00Z')

test('buildIcs writes Europe/Berlin local times and CRLF line endings', () => {
  const ics = buildIcs([{ day: 3, month: 2, year: 2026, type: 'grey' }], { now: NOW, uidSeed: '3176-1' })
  assert.match(ics, /DTSTART;TZID=Europe\/Berlin:20260203T060000\r\n/)
  assert.match(ics, /DTEND;TZID=Europe\/Berlin:20260203T070000\r\n/)
  assert.match(ics, /SUMMARY:Graue Tonne\r\n/)
  assert.match(ics, /UID:20260203-grey-3176-1@awb2ics\r\n/)
  assert.ok(ics.endsWith('END:VCALENDAR\r\n'))
  assert.ok(!/[^\r]\n/.test(ics), 'bare LF found')
})

test('buildIcs is deterministic and skips malformed events', () => {
  const events = [{ day: 3, month: 2, year: 2026, type: 'blue' }, { day: 'x', month: 2, year: 2026, type: 'blue' }]
  const a = buildIcs(events, { now: NOW })
  assert.equal(a, buildIcs(events, { now: NOW }))
  assert.equal(a.match(/BEGIN:VEVENT/g).length, 1)
})

test('buildIcs rejects bad or reversed times', () => {
  assert.throws(() => buildIcs([], { startTime: '25:00' }), /Uhrzeit/)
  assert.throws(() => buildIcs([], { startTime: '08:00', endTime: '07:00' }), /Ende/)
})

test('escapeText and foldLine follow RFC 5545', () => {
  assert.equal(escapeText('a,b;c\\d\ne'), 'a\\,b\\;c\\\\d\\ne')
  const folded = foldLine('SUMMARY:' + 'ü'.repeat(100))
  folded.split('\r\n').forEach((part) => assert.ok(Buffer.byteLength(part) <= 75))
  assert.equal(folded.replace(/\r\n /g, ''), 'SUMMARY:' + 'ü'.repeat(100))
})

test('validateInput rejects bad values', () => {
  const ok = { street: 'Venloer Str', buildingNumber: '1', plz: '50672', year: '2026' }
  assert.equal(validateInput(ok).year, 2026)
  assert.throws(() => validateInput({ ...ok, plz: '5067' }), /Postleitzahl/)
  assert.throws(() => validateInput({ ...ok, year: '1999' }), /Jahr/)
  assert.throws(() => validateInput({ ...ok, buildingNumber: '1&x=2' }), /Hausnummer/)
  assert.throws(() => validateInput({ ...ok, street: '' }), /Stra/)
})

const jsonResponse = (body, status = 200, type = 'application/json') =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': type } })

test('generateCalendar encodes parameters and builds a calendar', async () => {
  const urls = []
  const fetchMock = async (url) => {
    urls.push(url)
    if (url.includes('/streets')) {
      return jsonResponse({ data: [{ zipcode: '99999', street_code: '1', building_number: '1' }, { zipcode: '50672', street_code: '3176', building_number: '1' }] })
    }
    return jsonResponse({ data: [{ day: 3, month: 2, year: 2026, type: 'grey' }] })
  }
  const { ics, events } = await generateCalendar(
    { street: 'Venloer Str&x=1', buildingNumber: '1', plz: '50672', year: '2026' }, { now: NOW }, fetchMock)
  assert.equal(events.length, 1)
  assert.match(ics, /UID:20260203-grey-3176-1@awb2ics/)
  assert.ok(urls[0].includes('street_name=Venloer+Str%26x%3D1'))
  assert.ok(urls[1].includes('street_code=3176'))
})

test('generateCalendar reports unknown address and API errors', async () => {
  const input = { street: 'X', buildingNumber: '1', plz: '50672', year: '2026' }
  await assert.rejects(generateCalendar(input, {}, async () => jsonResponse({ data: [] })), /Keine passende Adresse/)
  await assert.rejects(generateCalendar(input, {}, async () => jsonResponse({}, 500)), /Status 500/)
  await assert.rejects(generateCalendar(input, {}, async () => jsonResponse({}, 200, 'text/html')), /Content-Type/)
  await assert.rejects(generateCalendar(input, {}, async () => { throw new TypeError('offline') }), /nicht erreichbar/)
})
