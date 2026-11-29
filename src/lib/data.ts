import { supabase } from './supabase'
import type { Booking, Property, PropertyInput } from './types'

export async function listProperties(location: string, maxPrice: number | null) {
  let query = supabase.from('properties').select('*').eq('is_listed', true).order('created_at', { ascending: false })
  if (location.trim()) query = query.ilike('location', `%${location.trim()}%`)
  if (maxPrice !== null) query = query.lte('price_per_night', maxPrice)
  const { data, error } = await query
  if (error) throw error
  return data as Property[]
}

export async function getProperty(id: string) {
  const { data, error } = await supabase.from('properties').select('*').eq('id', id).single()
  if (error) throw error
  return data as Property
}

export async function hostProperties(hostId: string) {
  const { data, error } = await supabase.from('properties').select('*').eq('host_id', hostId).order('created_at', { ascending: false })
  if (error) throw error
  return data as Property[]
}

export async function saveProperty(input: PropertyInput, hostId: string, id?: string) {
  const query = id
    ? supabase.from('properties').update(input).eq('id', id).eq('host_id', hostId).select().single()
    : supabase.from('properties').insert({ ...input, host_id: hostId }).select().single()
  const { data, error } = await query
  if (error) throw error
  return data as Property
}

export async function removeProperty(id: string, hostId: string) {
  const { error } = await supabase.from('properties').delete().eq('id', id).eq('host_id', hostId)
  if (error) throw error
}

export async function uploadPropertyImage(file: File, hostId: string) {
  if (!['image/jpeg', 'image/png'].includes(file.type)) throw new Error('Choose a JPG or PNG image.')
  if (file.size > 2 * 1024 * 1024) throw new Error('Images must be 2 MB or smaller.')
  const extension = file.type === 'image/png' ? 'png' : 'jpg'
  const path = `${hostId}/${crypto.randomUUID()}.${extension}`
  const { error } = await supabase.storage.from('property-images').upload(path, file, { contentType: file.type, upsert: false })
  if (error) throw error
  const { data } = supabase.storage.from('property-images').getPublicUrl(path)
  return data.publicUrl
}

export async function createBooking(input: Pick<Booking, 'property_id' | 'guest_id' | 'guest_name' | 'check_in' | 'check_out'>) {
  const { data, error } = await supabase.from('bookings').insert(input).select().single()
  if (error) throw error
  return data as Booking
}

export async function updateBookingDates(id: string, guestId: string, checkIn: string, checkOut: string) {
  const { data, error } = await supabase.from('bookings').update({ check_in: checkIn, check_out: checkOut }).eq('id', id).eq('guest_id', guestId).select().single()
  if (error) throw error
  return data as Booking
}

export async function cancelBooking(id: string, guestId: string) {
  const { error } = await supabase.from('bookings').update({ status: 'Cancelled' }).eq('id', id).eq('guest_id', guestId)
  if (error) throw error
}

export async function guestBookings(guestId: string) {
  const { data, error } = await supabase.from('bookings').select('*, property:properties!inner(id,title,location,image_url,price_per_night,host_id)').eq('guest_id', guestId).order('created_at', { ascending: false })
  if (error) throw error
  return data as Booking[]
}

export async function hostBookings(hostId: string) {
  const { data, error } = await supabase.from('bookings').select('*, property:properties!inner(id,title,location,image_url,price_per_night,host_id)').eq('property.host_id', hostId).order('created_at', { ascending: false })
  if (error) throw error
  return data as Booking[]
}
