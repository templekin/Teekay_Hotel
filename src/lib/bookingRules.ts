const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/
const MAX_IMAGE_SIZE = 2 * 1024 * 1024
const MAX_VIDEO_SIZE = 50 * 1024 * 1024
const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png'])
const ALLOWED_VIDEO_TYPES = new Set(['video/mp4', 'video/webm'])

function parseDate(value: string): number | null {
  const match = DATE_PATTERN.exec(value)
  if (!match) return null

  const [, yearText, monthText, dayText] = match
  const year = Number(yearText)
  const month = Number(monthText)
  const day = Number(dayText)
  const timestamp = Date.UTC(year, month - 1, day)
  const date = new Date(timestamp)

  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    return null
  }
  return timestamp
}

export function bookingTodayUtc(date = new Date()): string {
  return date.toISOString().slice(0, 10)
}

export function nightsBetween(checkIn: string, checkOut: string): number {
  const start = parseDate(checkIn)
  const end = parseDate(checkOut)
  if (start === null || end === null || end <= start) return 0
  return (end - start) / 86_400_000
}

export function formatBookingDate(value: string): string {
  const timestamp = parseDate(value)
  if (timestamp === null) return value
  return new Intl.DateTimeFormat('en-NG', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(timestamp)
}

export function validateBookingDates(checkIn: string, checkOut: string, today = bookingTodayUtc()): string | null {
  if (parseDate(checkIn) === null || parseDate(checkOut) === null) {
    return 'Enter valid check-in and check-out dates.'
  }
  if (checkIn < today) return 'Check-in cannot be in the past.'
  if (checkOut <= checkIn) return 'Check-out must be after check-in.'
  return null
}

export function validatePropertyImage(file: Pick<File, 'type' | 'size'>): string | null {
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) return 'Choose a JPG or PNG image.'
  if (file.size > MAX_IMAGE_SIZE) return 'Images must be 2 MB or smaller.'
  return null
}

export function validatePropertyVideo(file: Pick<File, 'type' | 'size'>): string | null {
  if (!ALLOWED_VIDEO_TYPES.has(file.type)) return 'Choose an MP4 or WebM video.'
  if (file.size > MAX_VIDEO_SIZE) return 'Videos must be 50 MB or smaller.'
  return null
}

export function calculateTotal(pricePerNight: number, nights: number): number {
  if (!Number.isFinite(pricePerNight) || pricePerNight <= 0 || !Number.isInteger(nights) || nights < 1) return 0
  return Math.round((pricePerNight * nights + Number.EPSILON) * 100) / 100
}
