export type UserRole = 'host' | 'guest'
export type BookingStatus = 'Pending' | 'Confirmed' | 'Declined' | 'Cancelled'

export interface Property {
  id: string
  host_id: string
  title: string
  location: string
  price_per_night: number
  image_url: string | null
  image_urls: string[]
  video_url: string | null
  apartment_features: string[]
  apartment_amenities: string[]
  property_amenities: string[]
  property_rules: string[]
  bedrooms: number
  beds: number
  bathrooms: number
  max_guests: number
  is_listed: boolean
  created_at: string
}

export interface Booking {
  id: string
  property_id: string
  guest_id: string
  guest_name: string
  adults: number
  children: number
  infants: number
  pets: number
  check_in: string
  check_out: string
  total_price: number
  status: BookingStatus
  host_message: string
  created_at: string
  property?: Pick<Property, 'id' | 'title' | 'location' | 'image_url' | 'price_per_night' | 'host_id'>
}

export interface PropertyInput {
  title: string
  location: string
  price_per_night: number
  image_url: string | null
  image_urls: string[]
  video_url: string | null
  apartment_features: string[]
  apartment_amenities: string[]
  property_amenities: string[]
  property_rules: string[]
  bedrooms: number
  beds: number
  bathrooms: number
  max_guests: number
  is_listed: boolean
}

export function formatPrice(amount: number): string {
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    maximumFractionDigits: 2,
  }).format(amount)
}

export function getErrorMessage(error: unknown): string {
  const message = error instanceof Error
    ? error.message
    : typeof error === 'object' && error !== null && 'message' in error && typeof error.message === 'string'
      ? error.message
      : ''
  const constraint = typeof error === 'object' && error !== null && 'constraint' in error && typeof error.constraint === 'string'
    ? error.constraint
    : ''
  const details = `${message} ${constraint}`

  if (details.includes('bookings_no_date_overlap')) return 'Those dates are already booked. Please choose another stay.'
  if (details.includes('bookings_dates_valid')) return 'Check-out must be after check-in, and check-in cannot be in the past.'
  if (details.includes('bookings_guest_capacity_valid')) return 'The selected group is larger than this property’s guest limit.'
  if (details.includes('bookings_guest_counts_valid')) return 'Enter valid guest and pet counts.'
  if (details.includes('properties_price_positive')) return 'Please enter a nightly price greater than zero.'
  if (details.includes('properties_title_valid')) return 'Property title is required and must be 120 characters or fewer.'
  if (details.includes('properties_location_valid')) return 'Property location is required and must be 160 characters or fewer.'
  if (details.includes('properties_image_storage_valid')) return 'Upload 1 to 50 JPG or PNG images up to 2 MB each before saving the property.'
  if (details.includes('properties_video_storage_valid')) return 'Upload an MP4 or WebM video up to 50 MB before saving the property.'
  if (details.includes('properties_details_valid')) return 'Property detail lists can have up to 20 items, each 1 to 100 characters.'
  if (details.includes('bookings_guest_name_valid')) return 'Guest name is required and must be 100 characters or fewer.'
  if (details.includes('row-level security')) return 'You do not have permission to make that change.'
  return message || 'Something went wrong. Please try again.'
}
