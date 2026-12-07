import 'dotenv/config'
import { existsSync } from 'node:fs'
import { createServer } from 'node:http'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import express from 'express'
import { createClient } from '@supabase/supabase-js'
import {
  isUuid,
  validateBookingAvailabilityQuery,
  validateBookingDatePatch,
  validateBookingDecision,
  validateBookingInput,
  validatePropertyInput,
} from './propertyValidation.js'

export const app = express()
const port = Number(process.env.API_PORT ?? 3001)
const supabaseUrl = process.env.VITE_SUPABASE_URL
const supabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY
const configured = Boolean(supabaseUrl && supabaseAnonKey)
const root = fileURLToPath(new URL('../', import.meta.url))
const dist = join(root, 'dist')

app.disable('x-powered-by')
app.use(express.json({ limit: '32kb', strict: true }))

function databaseClient(accessToken) {
  return createClient(supabaseUrl, supabaseAnonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: accessToken
      ? { headers: { Authorization: `Bearer ${accessToken}` } }
      : undefined,
  })
}

function apiError(res, error) {
  const message = error?.message ?? 'The request could not be completed.'
  const constraint = error?.constraint ?? ''
  const details = `${message} ${constraint}`
  if (details.includes('bookings_no_date_overlap') || error?.code === '23P01') {
    return res.status(409).json({ error: 'Those dates are already booked. Please choose another stay.' })
  }
  if (details.includes('bookings_dates_valid')) {
    return res.status(400).json({ error: 'Check-in cannot be in the past and check-out must be after check-in.' })
  }
  if (details.includes('bookings_guest_capacity_valid')) {
    return res.status(400).json({ error: 'The selected group is larger than this property’s guest limit.' })
  }
  if (details.includes('bookings_guest_counts_valid')) {
    return res.status(400).json({ error: 'Enter valid guest and pet counts.' })
  }
  if (details.includes('properties_image_storage_valid')) {
    return res.status(400).json({ error: 'Upload a JPG or PNG image up to 2 MB to your property-images folder before saving.' })
  }
  if (details.includes('properties_title_valid')) {
    return res.status(400).json({ error: 'Property title is required and must be 120 characters or fewer.' })
  }
  if (details.includes('properties_location_valid')) {
    return res.status(400).json({ error: 'Property location is required and must be 160 characters or fewer.' })
  }
  if (details.includes('properties_price_positive')) {
    return res.status(400).json({ error: 'Price per night must be greater than zero.' })
  }
  if (details.includes('bookings_guest_name_valid')) {
    return res.status(400).json({ error: 'Guest name is required and must be 100 characters or fewer.' })
  }
  if (message.includes('This property is not available for booking')) {
    return res.status(409).json({ error: 'This property is no longer available for booking.' })
  }
  if (error?.code === 'P0001' && /Only|cannot be changed/i.test(message)) {
    return res.status(403).json({ error: 'You do not have permission to make that change.' })
  }
  if (error?.code === '42501' || /row-level security/i.test(message)) {
    return res.status(403).json({ error: 'You do not have permission to make that change.' })
  }
  if (error?.code === '23503') return res.status(400).json({ error: 'The selected property is no longer available.' })
  if (error?.code === '23514' || error?.code === '23502' || error?.code === '22P02' || error?.code === '22003') {
    return res.status(400).json({ error: 'Some of the provided details are invalid. Please check and try again.' })
  }
  console.error('Shortlet API database request failed:', { code: error?.code, message })
  return res.status(500).json({ error: 'The request could not be completed. Please try again.' })
}

function requireSupabase(_req, res, next) {
  if (!configured) {
    return res.status(503).json({ error: 'Supabase is not configured. Add the project URL and anon key to .env.' })
  }
  next()
}

async function authenticate(req, res, next) {
  const authorization = req.get('authorization') ?? ''
  const match = /^Bearer\s+(\S+)$/i.exec(authorization)
  if (!match) return res.status(401).json({ error: 'Sign in to continue.' })
  try {
    const verifier = databaseClient()
    const { data, error } = await verifier.auth.getUser(match[1])
    if (error || !data.user) return res.status(401).json({ error: 'Your session has expired. Please sign in again.' })
    req.user = data.user
    req.db = databaseClient(match[1])
    next()
  } catch (error) {
    console.error('Unable to verify the Supabase session:', error)
    return res.status(503).json({ error: 'Unable to verify your sign-in right now. Please try again.' })
  }
}

function authenticateOptional(req, res, next) {
  if (!req.get('authorization')) {
    req.db = databaseClient()
    return next()
  }
  return authenticate(req, res, next)
}

function requireRole(role) {
  return (req, res, next) => {
    if (req.user?.app_metadata?.role !== role) {
      return res.status(403).json({ error: `Only ${role}s can use this endpoint.` })
    }
    next()
  }
}

function validateId(req, res, next) {
  if (!isUuid(req.params.id)) return res.status(400).json({ error: 'A valid resource ID is required.' })
  next()
}

function todayUtc() {
  return new Date().toISOString().slice(0, 10)
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, supabaseConfigured: configured })
})

app.get('/api/properties', requireSupabase, authenticateOptional, async (req, res) => {
  let query
  if (req.query.mine === 'true') {
    if (!req.user) return res.status(401).json({ error: 'Sign in to view your properties.' })
    if (req.user.app_metadata?.role !== 'host') return res.status(403).json({ error: 'Only hosts can view their properties.' })
    query = req.db.from('properties').select('*').eq('host_id', req.user.id)
  } else {
    const location = typeof req.query.location === 'string' ? req.query.location.trim() : ''
    if (location.length > 160) return res.status(400).json({ error: 'Location search must be 160 characters or fewer.' })
    const rawMaxPrice = req.query.max_price
    const maxPrice = rawMaxPrice === undefined ? null : Number(rawMaxPrice)
    if (rawMaxPrice !== undefined && (!Number.isFinite(maxPrice) || maxPrice <= 0)) {
      return res.status(400).json({ error: 'Maximum price must be greater than zero.' })
    }
    query = req.db.from('properties').select('*').eq('is_listed', true)
    if (location) query = query.ilike('location', `%${location.replace(/[\\%_]/g, '\\$&')}%`)
    if (maxPrice !== null) query = query.lte('price_per_night', maxPrice)
  }

  const { data, error } = await query.order('created_at', { ascending: false })
  if (error) return apiError(res, error)
  return res.json(data)
})

app.post('/api/properties', requireSupabase, authenticate, requireRole('host'), async (req, res) => {
  const result = validatePropertyInput(req.body, { hostId: req.user.id, supabaseUrl })
  if (result.error) return res.status(400).json({ error: result.error })
  const { data, error } = await req.db.from('properties')
    .insert({ ...result.value, host_id: req.user.id })
    .select('*')
    .single()
  if (error) return apiError(res, error)
  return res.status(201).json(data)
})

app.get('/api/properties/:id', requireSupabase, authenticateOptional, validateId, async (req, res) => {
  const { data, error } = await req.db.from('properties')
    .select('*')
    .eq('id', req.params.id)
    .maybeSingle()
  if (error) return apiError(res, error)
  if (!data) return res.status(404).json({ error: 'This property could not be found.' })
  return res.json(data)
})

app.get('/api/properties/:id/availability', requireSupabase, authenticateOptional, validateId, async (req, res) => {
  const result = validateBookingAvailabilityQuery(req.query, todayUtc())
  if (result.error) return res.status(400).json({ error: result.error })
  const { data, error } = await req.db.rpc('check_property_availability', {
    target_property: req.params.id,
    target_check_in: result.value.check_in,
    target_check_out: result.value.check_out,
  })
  if (error) return apiError(res, error)
  return res.json({ available: data === true })
})

app.patch('/api/properties/:id', requireSupabase, authenticate, requireRole('host'), validateId, async (req, res) => {
  const result = validatePropertyInput(req.body, {
    hostId: req.user.id,
    supabaseUrl,
    partial: true,
  })
  if (result.error) return res.status(400).json({ error: result.error })
  const { data, error } = await req.db.from('properties')
    .update(result.value)
    .eq('id', req.params.id)
    .eq('host_id', req.user.id)
    .select('*')
    .maybeSingle()
  if (error) return apiError(res, error)
  if (!data) return res.status(404).json({ error: 'Your property could not be found.' })
  return res.json(data)
})

app.delete('/api/properties/:id', requireSupabase, authenticate, requireRole('host'), validateId, async (req, res) => {
  const { data: property, error: lookupError } = await req.db.from('properties')
    .select('id,is_listed')
    .eq('id', req.params.id)
    .eq('host_id', req.user.id)
    .maybeSingle()
  if (lookupError) return apiError(res, lookupError)
  if (!property) return res.status(404).json({ error: 'Your property could not be found.' })
  if (property.is_listed) return res.status(409).json({ error: 'Unlist this property before deleting it.' })

  const { data: deleted, error } = await req.db.from('properties').delete()
    .eq('id', property.id)
    .eq('host_id', req.user.id)
    .select('id')
    .maybeSingle()
  if (error) return apiError(res, error)
  if (!deleted) return res.status(409).json({ error: 'Unlist this property before deleting it.' })
  return res.status(204).end()
})

app.get('/api/bookings', requireSupabase, authenticate, async (req, res) => {
  const role = req.user.app_metadata?.role
  if (role !== 'guest' && role !== 'host') return res.status(403).json({ error: 'Your account does not have a supported role.' })
  let query = req.db.from('bookings')
    .select('*, property:properties!inner(id,title,location,image_url,price_per_night,host_id)')
  query = role === 'guest'
    ? query.eq('guest_id', req.user.id)
    : query.eq('property.host_id', req.user.id)
  const { data, error } = await query.order('created_at', { ascending: false })
  if (error) return apiError(res, error)
  return res.json(data)
})

app.post('/api/bookings', requireSupabase, authenticate, requireRole('guest'), async (req, res) => {
  const result = validateBookingInput(req.body, todayUtc())
  if (result.error) return res.status(400).json({ error: result.error })
  const { data, error } = await req.db.from('bookings')
    .insert({ ...result.value, guest_id: req.user.id })
    .select('*')
    .single()
  if (error) return apiError(res, error)
  return res.status(201).json(data)
})

app.patch('/api/bookings/:id/decision', requireSupabase, authenticate, requireRole('host'), validateId, async (req, res) => {
  const result = validateBookingDecision(req.body)
  if (result.error) return res.status(400).json({ error: result.error })
  const { data, error } = await req.db.from('bookings')
    .update(result.value)
    .eq('id', req.params.id)
    .eq('status', 'Pending')
    .select('*')
    .maybeSingle()
  if (error) return apiError(res, error)
  if (!data) return res.status(404).json({ error: 'This pending booking request could not be found for your property.' })
  return res.json(data)
})

app.patch('/api/bookings/:id', requireSupabase, authenticate, requireRole('guest'), validateId, async (req, res) => {
  const result = validateBookingDatePatch(req.body, todayUtc())
  if (result.error) return res.status(400).json({ error: result.error })
  const { data, error } = await req.db.from('bookings')
    .update(result.value)
    .eq('id', req.params.id)
    .eq('guest_id', req.user.id)
    .in('status', ['Pending', 'Confirmed'])
    .select('*')
    .maybeSingle()
  if (error) return apiError(res, error)
  if (!data) return res.status(404).json({ error: 'Your pending or confirmed booking could not be found.' })
  return res.json(data)
})

app.delete('/api/bookings/:id', requireSupabase, authenticate, validateId, async (req, res) => {
  const role = req.user.app_metadata?.role
  if (role !== 'guest' && role !== 'host') return res.status(403).json({ error: 'Your account does not have a supported role.' })
  let query = req.db.from('bookings')
    .update({ status: 'Cancelled' })
    .eq('id', req.params.id)
    .in('status', ['Pending', 'Confirmed'])
  if (role === 'guest') query = query.eq('guest_id', req.user.id)
  const { data, error } = await query.select('*').maybeSingle()
  if (error) return apiError(res, error)
  if (!data) return res.status(404).json({ error: 'Your pending or confirmed booking could not be found for cancellation.' })
  return res.json(data)
})

app.use('/api', (_req, res) => res.status(404).json({ error: 'API endpoint not found.' }))

app.use((error, _req, res, next) => {
  if (res.headersSent) return next(error)
  if (error instanceof SyntaxError && 'body' in error) {
    return res.status(400).json({ error: 'Request body must contain valid JSON.' })
  }
  if (error?.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Request body is too large.' })
  }
  console.error('Shortlet API request failed:', error)
  return res.status(500).json({ error: 'The request could not be completed. Please try again.' })
})

if (existsSync(join(dist, 'index.html'))) {
  app.use(express.static(dist, { index: false }))
  app.get(/.*/, (_req, res) => res.sendFile(join(dist, 'index.html')))
}

const server = createServer(app)

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  server.listen(port, () => {
    console.log(`Teekay API listening on http://localhost:${port}`)
    if (!configured) console.warn('Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env.')
  })

  function shutdown() {
    server.close(() => process.exit(0))
  }

  process.on('SIGINT', shutdown)
  process.on('SIGTERM', shutdown)
}
