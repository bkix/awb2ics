const BIN_NAMES = {
  grey: 'Graue Tonne',
  green: 'Grüne Tonne',
  blue: 'Blaue Tonne',
  yellow: 'Gelbe Tonne',
  brown: 'Braune Tonne',
  wertstoff: 'Wertstoff Tonne',
  xmastree: 'Tannenbaum'
}

export const DEFAULT_START_TIME = '06:00'
export const DEFAULT_END_TIME = '07:00'

export const binName = (type) => BIN_NAMES[type] || String(type)

const VTIMEZONE_BERLIN = [
  'BEGIN:VTIMEZONE',
  'TZID:Europe/Berlin',
  'BEGIN:DAYLIGHT',
  'TZOFFSETFROM:+0100',
  'TZOFFSETTO:+0200',
  'TZNAME:CEST',
  'DTSTART:19700329T020000',
  'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU',
  'END:DAYLIGHT',
  'BEGIN:STANDARD',
  'TZOFFSETFROM:+0200',
  'TZOFFSETTO:+0100',
  'TZNAME:CET',
  'DTSTART:19701025T030000',
  'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU',
  'END:STANDARD',
  'END:VTIMEZONE'
]

const pad = (n, width = 2) => String(n).padStart(width, '0')

// RFC 5545 TEXT escaping
export const escapeText = (value) =>
  String(value)
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n')

// Fold lines longer than 75 octets (RFC 5545 3.1) without splitting multi-byte characters
export const foldLine = (line) => {
  const encoder = new TextEncoder()
  if (encoder.encode(line).length <= 75) return line
  const parts = []
  let current = ''
  let currentBytes = 0
  let limit = 75
  for (const char of line) {
    const bytes = encoder.encode(char).length
    if (currentBytes + bytes > limit) {
      parts.push(current)
      current = ''
      currentBytes = 0
      limit = 74
    }
    current += char
    currentBytes += bytes
  }
  parts.push(current)
  return parts.join('\r\n ')
}

export const parseTime = (value) => {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(String(value))
  if (!match) throw new Error(`Ungültige Uhrzeit: ${value} (HH:MM erwartet)`)
  return { hours: Number(match[1]), minutes: Number(match[2]) }
}

const REMINDER_UNITS = { minutes: 'M', hours: 'H', days: 'D' }
const MAX_REMINDER_MINUTES = 28 * 24 * 60

// Accepts null, { type: 'before', amount, unit } or { type: 'evening-before', time: 'HH:MM' }
export const normalizeReminder = (reminder) => {
  if (!reminder || reminder.type === 'none') return null
  if (reminder.type === 'evening-before') {
    return { type: 'evening-before', time: reminder.time, ...parseTime(reminder.time) }
  }
  if (reminder.type === 'before') {
    const amount = Number(reminder.amount)
    if (!Number.isInteger(amount) || amount < 1) throw new Error('Ungültige Erinnerung')
    if (!REMINDER_UNITS[reminder.unit]) throw new Error('Ungültige Einheit für die Erinnerung')
    const minutes = amount * { minutes: 1, hours: 60, days: 1440 }[reminder.unit]
    if (minutes > MAX_REMINDER_MINUTES) throw new Error('Die Erinnerung darf höchstens 28 Tage vorher liegen')
    return { type: 'before', amount, unit: reminder.unit }
  }
  throw new Error('Ungültige Erinnerung')
}

// Parses CLI style specs: "none", "30m", "2h", "1d" or "evening@18:00"
export const parseReminder = (spec) => {
  const text = String(spec).trim().toLowerCase()
  if (text === '' || text === 'none') return null
  const evening = /^evening@(\d{2}:\d{2})$/.exec(text)
  if (evening) return normalizeReminder({ type: 'evening-before', time: evening[1] })
  const before = /^(\d{1,4})([mhd])$/.exec(text)
  if (before) {
    const unit = { m: 'minutes', h: 'hours', d: 'days' }[before[2]]
    return normalizeReminder({ type: 'before', amount: Number(before[1]), unit })
  }
  throw new Error(`Ungültige Erinnerung: ${spec} (z.B. none, 30m, 2h, 1d, evening@18:00)`)
}

// RFC 5545 TRIGGER value, relative to the event start
const reminderTrigger = (reminder, start) => {
  if (reminder.type === 'evening-before') {
    const offset = 24 * 60 + start.hours * 60 + start.minutes - (reminder.hours * 60 + reminder.minutes)
    return `-PT${offset}M`
  }
  return reminder.unit === 'days' ? `-P${reminder.amount}D` : `-PT${reminder.amount}${REMINDER_UNITS[reminder.unit]}`
}

const formatLocal = ({ year, month, day }, { hours, minutes }) =>
  `${pad(year, 4)}${pad(month)}${pad(day)}T${pad(hours)}${pad(minutes)}00`

const formatUtcStamp = (date) =>
  `${pad(date.getUTCFullYear(), 4)}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}` +
  `T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`

const isValidEvent = (event) =>
  event &&
  Number.isInteger(event.year) &&
  Number.isInteger(event.month) &&
  Number.isInteger(event.day) &&
  event.month >= 1 && event.month <= 12 &&
  event.day >= 1 && event.day <= 31

// Builds an iCalendar document; times are Europe/Berlin local times so they stay correct across DST
export const buildIcs = (events, options = {}) => {
  const {
    startTime = DEFAULT_START_TIME,
    endTime = DEFAULT_END_TIME,
    calendarName = 'Abfuhrkalender AWB Köln',
    uidSeed = 'awb',
    reminder = null,
    now = new Date()
  } = options
  const start = parseTime(startTime)
  const end = parseTime(endTime)
  if (end.hours * 60 + end.minutes <= start.hours * 60 + start.minutes) {
    throw new Error('Das Ende muss nach dem Beginn liegen')
  }
  const alarm = normalizeReminder(reminder)
  const stamp = formatUtcStamp(now)
  const safeSeed = String(uidSeed).replace(/[^A-Za-z0-9-]/g, '')

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//awb2ics//Abfuhrkalender AWB Koeln//DE',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeText(calendarName)}`,
    'X-WR-TIMEZONE:Europe/Berlin',
    ...VTIMEZONE_BERLIN
  ]

  events.filter(isValidEvent).forEach((event) => {
    const type = String(event.type).replace(/[^A-Za-z0-9]/g, '')
    lines.push(
      'BEGIN:VEVENT',
      `UID:${formatLocal(event, { hours: 0, minutes: 0 }).slice(0, 8)}-${type}-${safeSeed}@awb2ics`,
      `DTSTAMP:${stamp}`,
      `SUMMARY:${escapeText(binName(event.type))}`,
      `DTSTART;TZID=Europe/Berlin:${formatLocal(event, start)}`,
      `DTEND;TZID=Europe/Berlin:${formatLocal(event, end)}`,
      'TRANSP:TRANSPARENT'
    )
    if (alarm) {
      lines.push(
        'BEGIN:VALARM',
        'ACTION:DISPLAY',
        `DESCRIPTION:${escapeText(binName(event.type))}`,
        `TRIGGER:${reminderTrigger(alarm, start)}`,
        'END:VALARM'
      )
    }
    lines.push('END:VEVENT')
  })

  lines.push('END:VCALENDAR')
  return lines.map(foldLine).join('\r\n') + '\r\n'
}
