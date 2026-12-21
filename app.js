import { generateCalendar } from './src/awb.js'

const $ = (id) => document.getElementById(id)
const form = $('form')
const status = $('status')
const resultSection = $('result-section')
const result = $('result')
const execButton = $('exec')

let filename = 'abfuhrkalender.ics'

$('year').value = new Date().getFullYear()

const setStatus = (message, isError = false) => {
  status.textContent = message
  status.className = isError ? 'error' : ''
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
    const { ics, events, street } = await generateCalendar(input)
    result.value = ics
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
