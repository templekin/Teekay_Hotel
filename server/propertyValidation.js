import { validateBookingDates } from './validation.js'

const IMAGE_BUCKET = 'property-images'
const VIDEO_BUCKET = 'property-videos'
const MAX_PROPERTY_IMAGES = 50
const PROPERTY_DETAIL_FIELDS = [
  'apartment_features',
  'apartment_amenities',
  'property_amenities',
  'property_rules',
]
const PROPERTY_CAPACITY_DEFAULTS = {
  bedrooms: 1,
  beds: 1,
  bathrooms: 1,
  max_guests: 2,
}
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const PROPERTY_FIELDS = new Set(['title', 'location', 'price_per_night', 'image_url', 'image_urls', 'video_url', 'is_listed', ...PROPERTY_DETAIL_FIELDS, ...Object.keys(PROPERTY_CAPACITY_DEFAULTS)])
const BOOKING_GUEST_FIELDS = ['adults', 'children', 'infants', 'pets']
const BOOKING_CREATE_FIELDS = new Set(['property_id', 'guest_name', 'check_in', 'check_out', ...BOOKING_GUEST_FIELDS])
const BOOKING_DATE_FIELDS = new Set(['check_in', 'check_out'])
const BOOKING_DECISION_STATUSES = new Set(['Confirmed', 'Declined'])

export function isUuid(value) {
  return typeof value === 'string' && UUID_PATTERN.test(value)
}

export function validatePropertyInput(input, { hostId, supabaseUrl, partial = false }) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return { error: 'Send property details as a JSON object.' }
  const keys = Object.keys(input)
  const unsupported = keys.find(key => !PROPERTY_FIELDS.has(key))
  if (unsupported) return { error: `Unsupported property field: ${unsupported}.` }
  if (partial && keys.length === 0) return { error: 'Include at least one property detail to update.' }

  const requiredFields = partial ? keys : ['title', 'location', 'price_per_night', 'is_listed']
  for (const field of requiredFields) {
    if (!(field in input)) return { error: `${field.replaceAll('_', ' ')} is required.` }
  }
  if (!partial && !('image_url' in input) && !('image_urls' in input)) return { error: 'At least one property image is required.' }

  const result = {}
  for (const [field, defaultValue] of Object.entries(PROPERTY_CAPACITY_DEFAULTS)) {
    if (!(field in input)) {
      if (!partial) result[field] = defaultValue
      continue
    }
    const min = field === 'max_guests' ? 1 : 0
    if (!Number.isInteger(input[field]) || input[field] < min || input[field] > 100) {
      return { error: `${field.replaceAll('_', ' ')} must be a whole number between ${min} and 100.` }
    }
    result[field] = input[field]
  }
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
  if ('image_url' in input || 'image_urls' in input) {
    const imageUrls = input.image_urls ?? [input.image_url]
    if (!Array.isArray(imageUrls) || imageUrls.length < 1 || imageUrls.length > MAX_PROPERTY_IMAGES ||
      imageUrls.some(imageUrl => typeof imageUrl !== 'string')) {
      return { error: `Add between 1 and ${MAX_PROPERTY_IMAGES} JPG or PNG property images.` }
    }
    try {
      const projectUrl = new URL(supabaseUrl)
      const imagePath = `/storage/v1/object/public/${IMAGE_BUCKET}/${hostId}/`
      for (const value of imageUrls) {
        const imageUrl = new URL(value)
        if (imageUrl.origin !== projectUrl.origin || !imageUrl.pathname.startsWith(imagePath) ||
          !/\.(?:jpe?g|png)$/i.test(imageUrl.pathname)) {
          return { error: 'Choose JPG or PNG images uploaded to your own property-images folder.' }
        }
      }
    } catch {
      return { error: 'Upload JPG or PNG property images before saving.' }
    }
    if (input.image_url !== undefined && input.image_url !== imageUrls[0]) {
      return { error: 'The primary property image must be the first image in the gallery.' }
    }
    result.image_urls = imageUrls
    result.image_url = imageUrls[0]
  }
  if ('video_url' in input) {
    if (input.video_url === null) {
      result.video_url = null
    } else if (typeof input.video_url !== 'string') {
      return { error: 'Upload an MP4 or WebM property video before saving.' }
    } else {
      try {
        const videoUrl = new URL(input.video_url)
        const projectUrl = new URL(supabaseUrl)
        const videoPath = `/storage/v1/object/public/${VIDEO_BUCKET}/${hostId}/`
        if (videoUrl.origin !== projectUrl.origin || !videoUrl.pathname.startsWith(videoPath) ||
          !/\.(?:mp4|webm)$/i.test(videoUrl.pathname)) {
          return { error: 'Choose an MP4 or WebM video uploaded to your own property-videos folder.' }
        }
      } catch {
        return { error: 'Upload an MP4 or WebM property video before saving.' }
      }
      result.video_url = input.video_url
    }
  }
  for (const field of PROPERTY_DETAIL_FIELDS) {
    if (!(field in input)) continue
    const values = input[field]
    if (!Array.isArray(values) || values.length > 20 ||
      values.some(value => typeof value !== 'string' || value.trim().length < 1 || value.trim().length > 100)) {
      return { error: `${field.replaceAll('_', ' ')} must contain up to 20 items, each 1 to 100 characters.` }
    }
    result[field] = values.map(value => value.trim())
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
  for (const field of ['property_id', 'guest_name', 'check_in', 'check_out']) {
    if (!(field in input)) return { error: `${field.replaceAll('_', ' ')} is required.` }
  }
  if (!isUuid(input.property_id)) return { error: 'Choose a valid property to book.' }
  if (typeof input.guest_name !== 'string' || input.guest_name.trim().length < 1 || input.guest_name.trim().length > 100) {
    return { error: 'Guest name is required and must be 100 characters or fewer.' }
  }
  const dateError = validateBookingDates(input.check_in, input.check_out, today)
  if (dateError) return { error: dateError }
  const guests = {
    adults: input.adults ?? 1,
    children: input.children ?? 0,
    infants: input.infants ?? 0,
    pets: input.pets ?? 0,
  }
  for (const [field, count] of Object.entries(guests)) {
    const min = field === 'adults' ? 1 : 0
    const max = field === 'adults' || field === 'children' ? 100 : 5
    if (!Number.isInteger(count) || count < min || count > max) {
      return { error: `${field} must be a whole number between ${min} and ${max}.` }
    }
  }
  return {
    value: {
      property_id: input.property_id,
      guest_name: input.guest_name.trim(),
      check_in: input.check_in,
      check_out: input.check_out,
      ...guests,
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

export function validateBookingAvailabilityQuery(input, today) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return { error: 'Include booking dates to check availability.' }
  if (typeof input.check_in !== 'string' || typeof input.check_out !== 'string') {
    return { error: 'Check-in and check-out dates are both required.' }
  }
  const dateError = validateBookingDates(input.check_in, input.check_out, today)
  if (dateError) return { error: dateError }
  return { value: { check_in: input.check_in, check_out: input.check_out } }
}

export function validateBookingDecision(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return { error: 'Send a booking decision as a JSON object.' }
  const unsupported = Object.keys(input).find(key => !['status', 'host_message'].includes(key))
  if (unsupported) return { error: `Unsupported booking decision field: ${unsupported}.` }
  if (!BOOKING_DECISION_STATUSES.has(input.status)) return { error: 'Choose Confirmed or Declined for this booking request.' }
  const hostMessage = input.host_message ?? ''
  if (typeof hostMessage !== 'string' || hostMessage.trim().length > 500) {
    return { error: 'Your message must be 500 characters or fewer.' }
  }
  return { value: { status: input.status, host_message: hostMessage.trim() } }
}
