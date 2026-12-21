import { generateCalendar } from './src/awb.js'
import { binName } from './src/ics.js'

const $ = (id) => document.getElementById(id)
const form = $('form')
const status = $('status')
const resultSection = $('result-section')
const result = $('result')
const execButton = $('exec')

let filename = 'abfuhrkalender.ics'

$('year').value = new Date().getFullYear()

const reminderMode = $('reminder_mode')
const syncReminderFields = () => {
  $('reminder_before_amount').hidden = reminderMode.value !== 'before'
  $('reminder_before_unit').hidden = reminderMode.value !== 'before'
  $('reminder_evening').hidden = reminderMode.value !== 'evening-before'
}
reminderMode.addEventListener('change', syncReminderFields)
syncReminderFields()

const readReminder = () => {
  if (reminderMode.value === 'before') {
    return { type: 'before', amount: $('reminder_amount').value, unit: $('reminder_unit').value }
  }
  if (reminderMode.value === 'evening-before') return { type: 'evening-before', time: $('reminder_time').value }
  return null
}

const setStatus = (message, isError = false) => {
  status.textContent = message
  status.className = isError ? 'error' : ''
}

const KNOWN_TYPES = ['grey', 'green', 'blue', 'yellow', 'brown', 'wertstoff', 'xmastree']

const renderSummary = (events) => {
  const counts = new Map()
  events.forEach((event) => counts.set(event.type, (counts.get(event.type) || 0) + 1))
  const list = $('summary')
  list.replaceChildren(...[...counts].map(([type, count]) => {
    const item = document.createElement('li')
    if (KNOWN_TYPES.includes(type)) item.className = type
    item.textContent = `${binName(type)}: ${count}`
    return item
  }))
}

form.addEventListener('submit', async (event) => {
  event.preventDefault()
  resultSection.hidden = true
  if (!form.checkValidity()) {
    form.reportValidity()
    return
  }
  const input = {
    street: $('street_name').value,
    buildingNumber: $('building_number').value,
    buildingNumberAddition: $('building_number_addition').value,
    plz: $('plz').value,
    year: $('year').value
  }
  execButton.disabled = true
  setStatus('Termine werden bei der AWB Köln abgefragt …')
  try {
    const { ics, events, street } = await generateCalendar(input, {
      startTime: $('start_time').value,
      endTime: $('end_time').value,
      reminder: readReminder()
    })
    result.value = ics
    renderSummary(events)
    filename = `abfuhrkalender_${input.year.trim()}_${input.plz.trim()}_${street.building_number}.ics`
    resultSection.hidden = false
    setStatus(`${events.length} Termine für ${street.street_name} ${street.building_number}, ${street.zipcode} erstellt.`)
  } catch (error) {
    setStatus(error.message, true)
  } finally {
    execButton.disabled = false
  }
})

$('download').addEventListener('click', () => {
  const url = URL.createObjectURL(new Blob([result.value], { type: 'text/calendar;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
})

$('copy').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(result.value)
    setStatus('ICS-Inhalt in die Zwischenablage kopiert.')
  } catch {
    result.select()
    setStatus('Kopieren nicht möglich – Text ist markiert, bitte mit Strg/Cmd+C kopieren.', true)
  }
})
