import { supabase } from './supabase'
import { validatePropertyImage, validatePropertyVideo } from './bookingRules'
import type { Booking, Property, PropertyInput } from './types'

async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const { data: { session }, error: sessionError } = await supabase.auth.getSession()
  if (sessionError) throw sessionError

  const headers = new Headers(init.headers)
  if (init.body) headers.set('Content-Type', 'application/json')
  if (session?.access_token) headers.set('Authorization', `Bearer ${session.access_token}`)

  const response = await fetch(`/api${path}`, { ...init, headers })
  if (response.status === 204) return undefined as T

  const payload = await response.json() as { error?: string } & T
  if (!response.ok) throw new Error(payload.error ?? `Request failed (${response.status}).`)
  return payload
}

export async function listProperties(location: string, maxPrice: number | null) {
  const params = new URLSearchParams()
  if (location.trim()) params.set('location', location.trim())
  if (maxPrice !== null) params.set('max_price', String(maxPrice))
  const query = params.size ? `?${params}` : ''
  return apiRequest<Property[]>(`/properties${query}`)
}

export async function getProperty(id: string) {
  return apiRequest<Property>(`/properties/${encodeURIComponent(id)}`)
}

export async function checkPropertyAvailability(id: string, checkIn: string, checkOut: string) {
  const params = new URLSearchParams({ check_in: checkIn, check_out: checkOut })
  return apiRequest<{ available: boolean }>(`/properties/${encodeURIComponent(id)}/availability?${params}`)
}

export async function hostProperties() {
  return apiRequest<Property[]>('/properties?mine=true')
}

export async function saveProperty(input: PropertyInput, id?: string) {
  return id
    ? apiRequest<Property>(`/properties/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(input) })
    : apiRequest<Property>('/properties', { method: 'POST', body: JSON.stringify(input) })
}

export async function removeProperty(id: string) {
  await apiRequest<void>(`/properties/${encodeURIComponent(id)}`, { method: 'DELETE' })
}

export async function uploadPropertyImage(file: File, hostId: string) {
  const validationError = validatePropertyImage(file)
  if (validationError) throw new Error(validationError)
  const extension = file.type === 'image/png' ? 'png' : 'jpg'
  const path = `${hostId}/${crypto.randomUUID()}.${extension}`
  const { error } = await supabase.storage.from('property-images').upload(path, file, { contentType: file.type, upsert: false })
  if (error) throw error
  const { data } = supabase.storage.from('property-images').getPublicUrl(path)
  return data.publicUrl
}

export async function uploadPropertyVideo(file: File, hostId: string) {
  const validationError = validatePropertyVideo(file)
  if (validationError) throw new Error(validationError)
  const extension = file.type === 'video/webm' ? 'webm' : 'mp4'
  const path = `${hostId}/${crypto.randomUUID()}.${extension}`
  const { error } = await supabase.storage.from('property-videos').upload(path, file, { contentType: file.type, upsert: false })
  if (error) throw error
  const { data } = supabase.storage.from('property-videos').getPublicUrl(path)
  return data.publicUrl
}

export async function createBooking(input: Pick<Booking, 'property_id' | 'guest_name' | 'check_in' | 'check_out' | 'adults' | 'children' | 'infants' | 'pets'>) {
  return apiRequest<Booking>('/bookings', { method: 'POST', body: JSON.stringify(input) })
}

export async function updateBookingDates(id: string, checkIn: string, checkOut: string) {
  return apiRequest<Booking>(`/bookings/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify({ check_in: checkIn, check_out: checkOut }),
  })
}

export async function cancelBooking(id: string) {
  return apiRequest<Booking>(`/bookings/${encodeURIComponent(id)}`, { method: 'DELETE' })
}

export async function decideBooking(id: string, status: 'Confirmed' | 'Declined', host_message: string) {
  return apiRequest<Booking>(`/bookings/${encodeURIComponent(id)}/decision`, {
    method: 'PATCH',
    body: JSON.stringify({ status, host_message }),
  })
}

export async function getBookings() {
  return apiRequest<Booking[]>('/bookings')
}
