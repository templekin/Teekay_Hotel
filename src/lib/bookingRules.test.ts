import { describe, expect, it } from 'vitest'
import { bookingTodayUtc, calculateTotal, formatBookingDate, nightsBetween, validateBookingDates, validatePropertyImage, validatePropertyVideo } from './bookingRules'
import { getErrorMessage } from './types'

describe('booking date rules', () => {
  it('counts nights using calendar days, including leap day', () => {
    expect(nightsBetween('2028-02-28', '2028-03-01')).toBe(2)
    expect(nightsBetween('2027-12-31', '2028-01-01')).toBe(1)
  })

  it('returns zero for invalid, reversed, or same-day stays', () => {
    expect(nightsBetween('2028-02-30', '2028-03-01')).toBe(0)
    expect(nightsBetween('2028-03-02', '2028-03-01')).toBe(0)
    expect(nightsBetween('2028-03-01', '2028-03-01')).toBe(0)
    expect(nightsBetween('not-a-date', '2028-03-02')).toBe(0)
  })

  it('rejects invalid and past dates but accepts a same-day arrival', () => {
    expect(validateBookingDates('2028-02-30', '2028-03-02', '2028-02-01')).toMatch(/valid/)
    expect(validateBookingDates('2028-01-31', '2028-02-02', '2028-02-01')).toMatch(/past/)
    expect(validateBookingDates('2028-02-01', '2028-02-01', '2028-02-01')).toMatch(/after/)
    expect(validateBookingDates('2028-02-01', '2028-02-02', '2028-02-01')).toBeNull()
  })

  it('uses the same UTC date as the API and database', () => {
    expect(bookingTodayUtc(new Date('2028-02-29T23:15:00.000Z'))).toBe('2028-02-29')
  })

  it('formats booking dates clearly and safely across timezones', () => {
    expect(formatBookingDate('2028-02-29')).toBe('29 Feb 2028')
    expect(formatBookingDate('not-a-date')).toBe('not-a-date')
  })
})

describe('booking totals and property image rules', () => {
  it('calculates a rounded price for the stay and rejects invalid totals', () => {
    expect(calculateTotal(1250.25, 3)).toBe(3750.75)
    expect(calculateTotal(0, 3)).toBe(0)
    expect(calculateTotal(100, 0)).toBe(0)
    expect(calculateTotal(100, 1.5)).toBe(0)
  })

  it('allows JPG and PNG up to 2 MB, and rejects other or oversized files', () => {
    expect(validatePropertyImage({ type: 'image/jpeg', size: 2 * 1024 * 1024 })).toBeNull()
    expect(validatePropertyImage({ type: 'image/png', size: 1024 })).toBeNull()
    expect(validatePropertyImage({ type: 'image/svg+xml', size: 1024 })).toMatch(/JPG or PNG/)
    expect(validatePropertyImage({ type: 'image/png', size: 2 * 1024 * 1024 + 1 })).toMatch(/2 MB/)
  })

  it('allows MP4 and WebM videos up to 50 MB', () => {
    expect(validatePropertyVideo({ type: 'video/mp4', size: 50 * 1024 * 1024 })).toBeNull()
    expect(validatePropertyVideo({ type: 'video/webm', size: 1024 })).toBeNull()
    expect(validatePropertyVideo({ type: 'video/quicktime', size: 1024 })).toMatch(/MP4 or WebM/)
    expect(validatePropertyVideo({ type: 'video/mp4', size: 50 * 1024 * 1024 + 1 })).toMatch(/50 MB/)
  })
})

describe('database error messages', () => {
  it('turns known database constraints into actionable messages', () => {
    expect(getErrorMessage(new Error('conflicting key value violates exclusion constraint "bookings_no_date_overlap"'))).toMatch(/already booked/)
    expect(getErrorMessage({ message: 'check constraint failed', constraint: 'properties_price_positive' })).toMatch(/greater than zero/)
    expect(getErrorMessage(new Error('new row violates row-level security policy'))).toMatch(/permission/)
  })
})
