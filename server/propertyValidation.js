import { validateBookingDates } from './validation.js'

const IMAGE_BUCKET = 'property-images'
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const PROPERTY_FIELDS = new Set(['title', 'location', 'price_per_night', 'image_url', 'is_listed'])
const BOOKING_CREATE_FIELDS = new Set(['property_id', 'guest_name', 'check_in', 'check_out'])
const BOOKING_DATE_FIELDS = new Set(['check_in', 'check_out'])

export function isUuid(value) {
  return typeof value === 'string' && UUID_PATTERN.test(value)
}

export function validatePropertyInput(input, { hostId, supabaseUrl, partial = false }) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return { error: 'Send property details as a JSON object.' }
  const keys = Object.keys(input)
  const unsupported = keys.find(key => !PROPERTY_FIELDS.has(key))
  if (unsupported) return { error: `Unsupported property field: ${unsupported}.` }
  if (partial && keys.length === 0) return { error: 'Include at least one property detail to update.' }

  const requiredFields = partial ? keys : [...PROPERTY_FIELDS]
  for (const field of requiredFields) {
    if (!(field in input)) return { error: `${field.replaceAll('_', ' ')} is required.` }
  }

  const result = {}
  if ('title' in input) {
    if (typeof input.title !== 'string' || input.title.trim().length < 1 || input.title.trim().length > 120) {
      return { error: 'Title is required and must be 120 characters or fewer.' }
    }
    result.title = input.title.trim()
  }
  if ('location' in input) {
    if (typeof input.location !== 'string' || input.location.trim().length < 1 || input.location.trim().length > 160) {
      return { error: 'Location is required and must be 160 characters or fewer.' }
    }
    result.location = input.location.trim()
  }
  if ('price_per_night' in input) {
    if (typeof input.price_per_night !== 'number' || !Number.isFinite(input.price_per_night) || input.price_per_night <= 0) {
      return { error: 'Price per night must be a number greater than zero.' }
    }
    result.price_per_night = input.price_per_night
  }
  if ('image_url' in input) {
    if (typeof input.image_url !== 'string') return { error: 'Upload a JPG or PNG property image before saving.' }
    try {
      const imageUrl = new URL(input.image_url)
      const projectUrl = new URL(supabaseUrl)
      const imagePath = `/storage/v1/object/public/${IMAGE_BUCKET}/${hostId}/`
      if (imageUrl.origin !== projectUrl.origin || !imageUrl.pathname.startsWith(imagePath) ||
        !/\.(?:jpe?g|png)$/i.test(imageUrl.pathname)) {
        return { error: 'Choose a JPG or PNG image uploaded to your own property-images folder.' }
      }
    } catch {
      return { error: 'Upload a JPG or PNG property image before saving.' }
    }
    result.image_url = input.image_url
  }
  if ('is_listed' in input) {
    if (typeof input.is_listed !== 'boolean') return { error: 'Listing visibility must be on or off.' }
    result.is_listed = input.is_listed
  }

  return { value: result }
}

export function validateBookingInput(input, today) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return { error: 'Send booking details as a JSON object.' }
  const unsupported = Object.keys(input).find(key => !BOOKING_CREATE_FIELDS.has(key))
  if (unsupported) return { error: `Unsupported booking field: ${unsupported}.` }
  for (const field of BOOKING_CREATE_FIELDS) {
    if (!(field in input)) return { error: `${field.replaceAll('_', ' ')} is required.` }
  }
  if (!isUuid(input.property_id)) return { error: 'Choose a valid property to book.' }
  if (typeof input.guest_name !== 'string' || input.guest_name.trim().length < 1 || input.guest_name.trim().length > 100) {
    return { error: 'Guest name is required and must be 100 characters or fewer.' }
  }
  const dateError = validateBookingDates(input.check_in, input.check_out, today)
  if (dateError) return { error: dateError }
  return {
    value: {
      property_id: input.property_id,
      guest_name: input.guest_name.trim(),
      check_in: input.check_in,
      check_out: input.check_out,
    },
  }
}

export function validateBookingDatePatch(input, today) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return { error: 'Send booking dates as a JSON object.' }
  const unsupported = Object.keys(input).find(key => !BOOKING_DATE_FIELDS.has(key))
  if (unsupported) return { error: `Only booking dates can be changed.` }
  if (!('check_in' in input) || !('check_out' in input)) return { error: 'Check-in and check-out dates are both required.' }
  const dateError = validateBookingDates(input.check_in, input.check_out, today)
  if (dateError) return { error: dateError }
  return { value: { check_in: input.check_in, check_out: input.check_out } }
}
