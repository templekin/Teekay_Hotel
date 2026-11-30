const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/

function isValidDate(value) {
  if (typeof value !== 'string') return false
  const match = DATE_PATTERN.exec(value)
  if (!match) return false
  const [, yearText, monthText, dayText] = match
  const date = new Date(Date.UTC(Number(yearText), Number(monthText) - 1, Number(dayText)))
  return date.getUTCFullYear() === Number(yearText) &&
    date.getUTCMonth() === Number(monthText) - 1 &&
    date.getUTCDate() === Number(dayText)
}

export function validateBookingDates(checkIn, checkOut, today = new Date().toISOString().slice(0, 10)) {
  if (!isValidDate(checkIn) || !isValidDate(checkOut)) return 'Enter valid check-in and check-out dates.'
  if (checkIn < today) return 'Check-in cannot be in the past.'
  if (checkOut <= checkIn) return 'Check-out must be after check-in.'
  return null
}
