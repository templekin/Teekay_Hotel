import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  createClient: vi.fn(),
  getUser: vi.fn(),
  from: vi.fn(),
  rpc: vi.fn(),
  queryResult: { data: null, error: null },
  calls: [],
}))

vi.mock('@supabase/supabase-js', () => ({
  createClient: mocks.createClient,
}))

process.env.VITE_SUPABASE_URL = 'https://shortlets.supabase.co'
process.env.VITE_SUPABASE_ANON_KEY = 'test-anon-key'

class QueryStub {
  constructor(table) {
    this.table = table
  }

  add(method, ...values) {
    mocks.calls.push({ table: this.table, method, values })
    return this
  }

  select(...values) { return this.add('select', ...values) }
  insert(...values) { return this.add('insert', ...values) }
  update(...values) { return this.add('update', ...values) }
  delete(...values) { return this.add('delete', ...values) }
  eq(...values) { return this.add('eq', ...values) }
  in(...values) { return this.add('in', ...values) }
  order(...values) { return this.add('order', ...values) }
  ilike(...values) { return this.add('ilike', ...values) }
  lte(...values) { return this.add('lte', ...values) }
  single() { return Promise.resolve(mocks.queryResult) }
  maybeSingle() { return Promise.resolve(mocks.queryResult) }

  then(onFulfilled, onRejected) {
    return Promise.resolve(mocks.queryResult).then(onFulfilled, onRejected)
  }
}

const users = {
  'host-token': { id: 'c7368379-911f-4d85-9ee3-a81d0263cf93', app_metadata: { role: 'host' } },
  'guest-token': { id: 'c7368379-911f-4d85-9ee3-a81d0263cf94', app_metadata: { role: 'guest' } },
}

let server
let baseUrl

beforeAll(async () => {
  mocks.getUser.mockImplementation(async token => {
    const user = users[token]
    return user
      ? { data: { user }, error: null }
      : { data: { user: null }, error: { message: 'Invalid access token' } }
  })
  mocks.from.mockImplementation(table => new QueryStub(table))
  mocks.createClient.mockImplementation(() => ({
    auth: { getUser: mocks.getUser },
    from: mocks.from,
    rpc: mocks.rpc,
  }))

  const { app } = await import('./index.js')
  server = app.listen(0)
  await new Promise((resolve, reject) => {
    server.once('listening', resolve)
    server.once('error', reject)
  })
  baseUrl = `http://127.0.0.1:${server.address().port}`
})

afterAll(async () => {
  if (server) await new Promise(resolve => server.close(resolve))
})

beforeEach(() => {
  mocks.calls.length = 0
  mocks.queryResult = { data: null, error: null }
  mocks.getUser.mockClear()
  mocks.from.mockClear()
  mocks.rpc.mockReset()
})

afterEach(() => {
  vi.restoreAllMocks()
})

async function request(path, { method = 'GET', token, body } = {}) {
  const headers = {}
  if (token) headers.Authorization = `Bearer ${token}`
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  })
  return {
    status: response.status,
    body: response.status === 204 ? null : await response.json(),
  }
}

const propertyId = 'c7368379-911f-4d85-9ee3-a81d0263cf95'
const propertyImage = `https://shortlets.supabase.co/storage/v1/object/public/property-images/${users['host-token'].id}/stay.png`
const validProperty = {
  title: 'The Sunday House',
  location: 'Lagos',
  price_per_night: 85000,
  image_url: propertyImage,
  is_listed: true,
}
const validBooking = {
  property_id: propertyId,
  guest_name: 'Ada Guest',
  check_in: '2099-06-10',
  check_out: '2099-06-12',
}

describe('REST API authentication and roles', () => {
  it('reports the live API health and Supabase setup state', async () => {
    expect(await request('/api/health')).toEqual({
      status: 200,
      body: { ok: true, supabaseConfigured: true },
    })
  })

  it('requires an authenticated Supabase session for protected routes', async () => {
    expect(await request('/api/properties?mine=true')).toMatchObject({ status: 401 })
    expect(await request('/api/bookings')).toMatchObject({ status: 401 })
    expect(await request('/api/bookings', { token: 'invalid-token' })).toMatchObject({ status: 401 })
  })

  it('blocks guests from every host-only property write', async () => {
    const headers = { token: 'guest-token' }
    expect(await request('/api/properties', { ...headers, method: 'POST', body: validProperty })).toMatchObject({ status: 403 })
    expect(await request(`/api/properties/${propertyId}`, { ...headers, method: 'PATCH', body: { title: 'Changed' } })).toMatchObject({ status: 403 })
    expect(await request(`/api/properties/${propertyId}`, { ...headers, method: 'DELETE' })).toMatchObject({ status: 403 })
    expect(mocks.from).not.toHaveBeenCalled()
  })

  it('checks listed-property availability using validated dates', async () => {
    mocks.rpc.mockResolvedValue({ data: true, error: null })
    expect(await request(`/api/properties/${propertyId}/availability?check_in=2099-06-10&check_out=2099-06-12`)).toEqual({
      status: 200,
      body: { available: true },
    })
    expect(mocks.rpc).toHaveBeenCalledWith('check_property_availability', {
      target_property: propertyId,
      target_check_in: '2099-06-10',
      target_check_out: '2099-06-12',
    })

    mocks.rpc.mockResolvedValue({ data: false, error: null })
    expect(await request(`/api/properties/${propertyId}/availability?check_in=2099-06-10&check_out=2099-06-12`)).toMatchObject({
      status: 200,
      body: { available: false },
    })
  })

  it('rejects invalid availability date ranges before calling the database', async () => {
    expect(await request(`/api/properties/${propertyId}/availability?check_in=2099-06-12&check_out=2099-06-10`)).toMatchObject({
      status: 400,
    })
    expect(mocks.rpc).not.toHaveBeenCalled()
  })

  it('blocks hosts from creating or changing guest bookings', async () => {
    const headers = { token: 'host-token' }
    expect(await request('/api/bookings', { ...headers, method: 'POST', body: validBooking })).toMatchObject({ status: 403 })
    expect(await request(`/api/bookings/${propertyId}`, { ...headers, method: 'PATCH', body: { check_in: '2099-06-10', check_out: '2099-06-12' } })).toMatchObject({ status: 403 })
    expect(mocks.from).not.toHaveBeenCalled()
  })

  it('blocks guests from deciding booking requests', async () => {
    expect(await request(`/api/bookings/${propertyId}/decision`, {
      method: 'PATCH',
      token: 'guest-token',
      body: { status: 'Confirmed' },
    })).toMatchObject({ status: 403 })
    expect(mocks.from).not.toHaveBeenCalled()
  })

  it('lets hosts decide a pending booking and sends an optional in-app message', async () => {
    const decision = { status: 'Confirmed', host_message: 'Looking forward to hosting you.' }
    mocks.queryResult = { data: { id: propertyId, ...decision }, error: null }
    expect(await request(`/api/bookings/${propertyId}/decision`, {
      method: 'PATCH',
      token: 'host-token',
      body: decision,
    })).toMatchObject({ status: 200, body: decision })
    expect(mocks.calls.find(call => call.method === 'update')).toEqual({
      table: 'bookings',
      method: 'update',
      values: [decision],
    })
    expect(mocks.calls).toContainEqual({ table: 'bookings', method: 'eq', values: ['status', 'Pending'] })
  })

  it('rejects invalid booking decisions and messages', async () => {
    expect(await request(`/api/bookings/${propertyId}/decision`, {
      method: 'PATCH',
      token: 'host-token',
      body: { status: 'Active' },
    })).toMatchObject({ status: 400 })
    expect(await request(`/api/bookings/${propertyId}/decision`, {
      method: 'PATCH',
      token: 'host-token',
      body: { status: 'Declined', host_message: 'x'.repeat(501) },
    })).toMatchObject({ status: 400 })
  })

  it('reports a conflict when an owner tries to confirm dates already reserved', async () => {
    mocks.queryResult = { data: null, error: { code: '23P01', message: 'conflicting key value violates exclusion constraint' } }
    expect(await request(`/api/bookings/${propertyId}/decision`, {
      method: 'PATCH',
      token: 'host-token',
      body: { status: 'Confirmed' },
    })).toMatchObject({ status: 409, body: { error: expect.stringMatching(/already booked/) } })
  })
})

describe('property CRUD endpoints', () => {
  it('validates new property fields and does not trust a client-supplied host ID', async () => {
    const missingLocation = await request('/api/properties', {
      method: 'POST',
      token: 'host-token',
      body: { ...validProperty, location: '' },
    })
    expect(missingLocation).toMatchObject({ status: 400, body: { error: expect.stringMatching(/Location is required/) } })

    const spoofedOwner = await request('/api/properties', {
      method: 'POST',
      token: 'host-token',
      body: { ...validProperty, host_id: users['guest-token'].id },
    })
    expect(spoofedOwner).toMatchObject({ status: 400, body: { error: expect.stringMatching(/Unsupported/) } })
    expect(mocks.from).not.toHaveBeenCalled()
  })

  it('creates properties with the verified host ID, never a body-supplied owner', async () => {
    mocks.queryResult = { data: { id: propertyId, host_id: users['host-token'].id, ...validProperty }, error: null }
    expect(await request('/api/properties', { method: 'POST', token: 'host-token', body: validProperty })).toMatchObject({ status: 201 })
    expect(mocks.calls.find(call => call.method === 'insert')).toEqual({
      table: 'properties',
      method: 'insert',
      values: [{ ...validProperty, image_urls: [validProperty.image_url], bedrooms: 1, beds: 1, bathrooms: 1, max_guests: 2, host_id: users['host-token'].id }],
    })
  })

  it('creates a property with multiple photos and an optional video', async () => {
    const images = [
      validProperty.image_url,
      `https://shortlets.supabase.co/storage/v1/object/public/property-images/${users['host-token'].id}/room.png`,
    ]
    const video = `https://shortlets.supabase.co/storage/v1/object/public/property-videos/${users['host-token'].id}/tour.mp4`
    const input = { ...validProperty, image_urls: images, video_url: video }
    expect(await request('/api/properties', { method: 'POST', token: 'host-token', body: input })).toMatchObject({ status: 201 })
    expect(mocks.calls.find(call => call.method === 'insert')).toEqual({
      table: 'properties',
      method: 'insert',
      values: [{ ...input, bedrooms: 1, beds: 1, bathrooms: 1, max_guests: 2, host_id: users['host-token'].id }],
    })
  })

  it('creates a property with apartment and property details', async () => {
    const details = {
      apartment_features: ['Balcony', 'Air conditioning'],
      apartment_amenities: ['Wi-Fi'],
      property_amenities: ['Swimming pool'],
      property_rules: ['No smoking'],
      bedrooms: 3,
      beds: 4,
      bathrooms: 2,
      max_guests: 6,
    }
    expect(await request('/api/properties', { method: 'POST', token: 'host-token', body: { ...validProperty, ...details } })).toMatchObject({ status: 201 })
    expect(mocks.calls.find(call => call.method === 'insert')).toEqual({
      table: 'properties',
      method: 'insert',
      values: [{ ...validProperty, ...details, image_urls: [validProperty.image_url], host_id: users['host-token'].id }],
    })
  })

  it('returns only listings selected by supported browse filters', async () => {
    mocks.queryResult = { data: [], error: null }
    expect(await request('/api/properties?location=Lagos&max_price=90000')).toMatchObject({ status: 200, body: [] })
    expect(mocks.calls).toContainEqual({ table: 'properties', method: 'eq', values: ['is_listed', true] })
    expect(mocks.calls).toContainEqual({ table: 'properties', method: 'ilike', values: ['location', '%Lagos%'] })
    expect(mocks.calls).toContainEqual({ table: 'properties', method: 'lte', values: ['price_per_night', 90000] })
  })

  it('rejects deleting a listed property and requires a valid property ID', async () => {
    mocks.queryResult = { data: { id: propertyId, is_listed: true }, error: null }
    expect(await request(`/api/properties/${propertyId}`, { method: 'DELETE', token: 'host-token' })).toMatchObject({ status: 409 })
    expect(mocks.calls.some(call => call.method === 'delete')).toBe(false)
    expect(await request('/api/properties/not-a-uuid')).toMatchObject({ status: 400 })
  })

  it('deletes only an unlisted property owned by the authenticated host', async () => {
    mocks.queryResult = { data: { id: propertyId, is_listed: false }, error: null }
    expect(await request(`/api/properties/${propertyId}`, { method: 'DELETE', token: 'host-token' })).toMatchObject({ status: 204, body: null })
    expect(mocks.calls).toContainEqual({ table: 'properties', method: 'eq', values: ['host_id', users['host-token'].id] })
    expect(mocks.calls.find(call => call.method === 'delete')).toEqual({ table: 'properties', method: 'delete', values: [] })
  })
})

describe('booking CRUD endpoints', () => {
  it('validates booking dates and does not trust a client-supplied guest ID', async () => {
    const invalidDates = await request('/api/bookings', {
      method: 'POST',
      token: 'guest-token',
      body: { ...validBooking, check_out: validBooking.check_in },
    })
    expect(invalidDates).toMatchObject({ status: 400, body: { error: expect.stringMatching(/after check-in/) } })

    const spoofedOwner = await request('/api/bookings', {
      method: 'POST',
      token: 'guest-token',
      body: { ...validBooking, guest_id: users['host-token'].id },
    })
    expect(spoofedOwner).toMatchObject({ status: 400, body: { error: expect.stringMatching(/Unsupported/) } })
    expect(mocks.from).not.toHaveBeenCalled()
  })

  it('creates a booking for the verified guest only', async () => {
    mocks.queryResult = { data: { id: propertyId, guest_id: users['guest-token'].id, ...validBooking }, error: null }
    expect(await request('/api/bookings', { method: 'POST', token: 'guest-token', body: validBooking })).toMatchObject({ status: 201 })
    expect(mocks.calls.find(call => call.method === 'insert')).toEqual({
      table: 'bookings',
      method: 'insert',
      values: [{ ...validBooking, adults: 1, children: 0, infants: 0, pets: 0, guest_id: users['guest-token'].id }],
    })
  })

  it('creates a booking with the selected guest and pet counts', async () => {
    const guests = { adults: 2, children: 1, infants: 1, pets: 1 }
    expect(await request('/api/bookings', { method: 'POST', token: 'guest-token', body: { ...validBooking, ...guests } })).toMatchObject({ status: 201 })
    expect(mocks.calls.find(call => call.method === 'insert')).toEqual({
      table: 'bookings',
      method: 'insert',
      values: [{ ...validBooking, ...guests, guest_id: users['guest-token'].id }],
    })
  })

  it('returns a clear error when the database rejects a group over capacity', async () => {
    mocks.queryResult = {
      data: null,
      error: { code: '23514', constraint: 'bookings_guest_capacity_valid', message: 'guest limit exceeded' },
    }
    expect(await request('/api/bookings', {
      method: 'POST',
      token: 'guest-token',
      body: { ...validBooking, adults: 2, children: 2 },
    })).toMatchObject({
      status: 400,
      body: { error: expect.stringMatching(/larger than this property/) },
    })
  })

  it('turns the database overlap constraint into a useful HTTP 409', async () => {
    mocks.queryResult = { data: null, error: { code: '23P01', message: 'conflicting key value violates exclusion constraint' } }
    expect(await request('/api/bookings', { method: 'POST', token: 'guest-token', body: validBooking })).toMatchObject({
      status: 409,
      body: { error: expect.stringMatching(/already booked/) },
    })
  })

  it('patches booking dates only and uses the verified guest ID', async () => {
    mocks.queryResult = { data: { id: propertyId, guest_id: users['guest-token'].id }, error: null }
    const patch = { check_in: '2099-06-11', check_out: '2099-06-13' }
    expect(await request(`/api/bookings/${propertyId}`, { method: 'PATCH', token: 'guest-token', body: patch })).toMatchObject({ status: 200 })
    expect(mocks.calls.find(call => call.method === 'update')).toEqual({ table: 'bookings', method: 'update', values: [patch] })
    expect(mocks.calls).toContainEqual({ table: 'bookings', method: 'eq', values: ['guest_id', users['guest-token'].id] })
    expect(mocks.calls).toContainEqual({ table: 'bookings', method: 'in', values: ['status', ['Pending', 'Confirmed']] })
  })

  it('reads bookings according to the authenticated role and owner', async () => {
    mocks.queryResult = { data: [], error: null }
    expect(await request('/api/bookings', { token: 'guest-token' })).toMatchObject({ status: 200, body: [] })
    expect(mocks.calls).toContainEqual({ table: 'bookings', method: 'eq', values: ['guest_id', users['guest-token'].id] })

    mocks.calls.length = 0
    expect(await request('/api/bookings', { token: 'host-token' })).toMatchObject({ status: 200, body: [] })
    expect(mocks.calls).toContainEqual({ table: 'bookings', method: 'eq', values: ['property.host_id', users['host-token'].id] })
  })

  it('rechecks the no-overlap constraint when a guest changes booking dates', async () => {
    mocks.queryResult = { data: null, error: { code: '23P01', message: 'conflicting key value violates exclusion constraint' } }
    expect(await request(`/api/bookings/${propertyId}`, {
      method: 'PATCH',
      token: 'guest-token',
      body: { check_in: '2099-06-11', check_out: '2099-06-13' },
    })).toMatchObject({ status: 409, body: { error: expect.stringMatching(/already booked/) } })
    expect(mocks.calls).toContainEqual({ table: 'bookings', method: 'eq', values: ['guest_id', users['guest-token'].id] })
  })

  it('cancels a booking without deleting its record', async () => {
    mocks.queryResult = { data: { id: propertyId, status: 'Cancelled' }, error: null }
    expect(await request(`/api/bookings/${propertyId}`, { method: 'DELETE', token: 'guest-token' })).toMatchObject({ status: 200 })
    expect(mocks.calls.find(call => call.method === 'update')).toEqual({
      table: 'bookings',
      method: 'update',
      values: [{ status: 'Cancelled' }],
    })
    expect(mocks.calls).toContainEqual({ table: 'bookings', method: 'in', values: ['status', ['Pending', 'Confirmed']] })
    expect(mocks.calls).toContainEqual({ table: 'bookings', method: 'eq', values: ['guest_id', users['guest-token'].id] })
  })

  it('lets a host cancel pending or confirmed bookings for their own properties', async () => {
    mocks.queryResult = { data: { id: propertyId, status: 'Cancelled' }, error: null }
    expect(await request(`/api/bookings/${propertyId}`, { method: 'DELETE', token: 'host-token' })).toMatchObject({ status: 200 })
    expect(mocks.calls.find(call => call.method === 'update')).toEqual({
      table: 'bookings',
      method: 'update',
      values: [{ status: 'Cancelled' }],
    })
    expect(mocks.calls).toContainEqual({ table: 'bookings', method: 'in', values: ['status', ['Pending', 'Confirmed']] })
    expect(mocks.calls).not.toContainEqual({ table: 'bookings', method: 'eq', values: ['guest_id', users['host-token'].id] })
  })
})
