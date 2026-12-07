import { describe, expect, it } from 'vitest'
import { validateBookingDatePatch, validateBookingInput, validatePropertyInput } from './propertyValidation.js'

const hostId = 'c7368379-911f-4d85-9ee3-a81d0263cf93'
const propertyId = 'c7368379-911f-4d85-9ee3-a81d0263cf94'
const supabaseUrl = 'https://shortlets.supabase.co'
const property = {
  title: 'The Sunday House',
  location: 'Lagos, Nigeria',
  price_per_night: 85000,
  image_url: `${supabaseUrl}/storage/v1/object/public/property-images/${hostId}/home.jpg`,
  is_listed: true,
}

describe('property API input', () => {
  it('accepts a complete property and normalizes required text', () => {
    expect(validatePropertyInput({ ...property, title: ' The Sunday House ' }, { hostId, supabaseUrl })).toEqual({
      value: { ...property, image_urls: [property.image_url], title: 'The Sunday House', bedrooms: 1, beds: 1, bathrooms: 1, max_guests: 2 },
    })
  })

  it('requires every field when creating and only changed fields when patching', () => {
    expect(validatePropertyInput({ title: property.title }, { hostId, supabaseUrl }).error).toMatch(/location is required/)
    expect(validatePropertyInput({ price_per_night: 90000 }, { hostId, supabaseUrl, partial: true })).toEqual({ value: { price_per_night: 90000 } })
    expect(validatePropertyInput({}, { hostId, supabaseUrl, partial: true }).error).toMatch(/at least one/)
    expect(validatePropertyInput({ title: property.title, location: property.location, price_per_night: property.price_per_night, is_listed: true }, { hostId, supabaseUrl }).error).toMatch(/At least one property image/)
  })

  it('rejects invalid prices, blank titles, and unsupported fields', () => {
    expect(validatePropertyInput({ ...property, price_per_night: 0 }, { hostId, supabaseUrl }).error).toMatch(/greater than zero/)
    expect(validatePropertyInput({ ...property, title: '  ' }, { hostId, supabaseUrl }).error).toMatch(/Title is required/)
    expect(validatePropertyInput({ ...property, host_id: hostId }, { hostId, supabaseUrl }).error).toMatch(/Unsupported/)
  })

  it("only accepts JPG or PNG images uploaded by the property's host to Supabase Storage", () => {
    expect(validatePropertyInput({ ...property, image_url: `https://example.com/${hostId}/house.jpg` }, { hostId, supabaseUrl }).error).toMatch(/own property-images folder/)
    expect(validatePropertyInput({ ...property, image_url: `${supabaseUrl}/storage/v1/object/public/property-images/${hostId}/house.gif` }, { hostId, supabaseUrl }).error).toMatch(/own property-images folder/)
    expect(validatePropertyInput({ ...property, image_url: `${supabaseUrl}/storage/v1/object/public/property-images/other-host/house.jpg` }, { hostId, supabaseUrl }).error).toMatch(/own property-images folder/)
  })

  it('accepts multiple owned images and an optional owned MP4 or WebM video', () => {
    const secondImage = `${supabaseUrl}/storage/v1/object/public/property-images/${hostId}/room.png`
    const video = `${supabaseUrl}/storage/v1/object/public/property-videos/${hostId}/tour.mp4`
    expect(validatePropertyInput({
      title: property.title,
      location: property.location,
      price_per_night: property.price_per_night,
      is_listed: property.is_listed,
      image_urls: [property.image_url, secondImage],
      video_url: video,
    }, { hostId, supabaseUrl })).toMatchObject({
      value: { image_url: property.image_url, image_urls: [property.image_url, secondImage], video_url: video },
    })
    expect(validatePropertyInput({ ...property, image_urls: [] }, { hostId, supabaseUrl }).error).toMatch(/between 1 and 50/)
    const moreThanTwentyImages = [property.image_url, ...Array.from({ length: 20 }, (_, index) =>
      `${supabaseUrl}/storage/v1/object/public/property-images/${hostId}/${index}.jpg`)]
    expect(validatePropertyInput({ ...property, image_urls: moreThanTwentyImages }, { hostId, supabaseUrl }).value.image_urls).toHaveLength(21)
    expect(validatePropertyInput({ ...property, image_urls: Array(51).fill(property.image_url) }, { hostId, supabaseUrl }).error).toMatch(/between 1 and 50/)
    expect(validatePropertyInput({ ...property, video_url: `https://example.com/${hostId}/tour.mp4` }, { hostId, supabaseUrl }).error).toMatch(/property-videos folder/)
    expect(validatePropertyInput({ ...property, video_url: `${supabaseUrl}/storage/v1/object/public/property-videos/${hostId}/tour.mov` }, { hostId, supabaseUrl }).error).toMatch(/property-videos folder/)
  })

  it('accepts and normalizes property detail lists and rejects invalid list entries', () => {
    const details = {
      apartment_features: ['  Balcony ', 'Air conditioning'],
      apartment_amenities: ['Wi-Fi'],
      property_amenities: ['Swimming pool'],
      property_rules: ['No smoking'],
    }
    expect(validatePropertyInput(details, { hostId, supabaseUrl, partial: true })).toEqual({
      value: {
        apartment_features: ['Balcony', 'Air conditioning'],
        apartment_amenities: ['Wi-Fi'],
        property_amenities: ['Swimming pool'],
        property_rules: ['No smoking'],
      },
    })
    expect(validatePropertyInput({ apartment_features: Array(21).fill('Balcony') }, { hostId, supabaseUrl, partial: true }).error).toMatch(/up to 20 items/)
    expect(validatePropertyInput({ property_rules: ['  '] }, { hostId, supabaseUrl, partial: true }).error).toMatch(/1 to 100 characters/)
    expect(validatePropertyInput({ property_amenities: ['x'.repeat(101)] }, { hostId, supabaseUrl, partial: true }).error).toMatch(/1 to 100 characters/)
  })

  it('validates bedroom, bed, bathroom, and guest capacity counts', () => {
    expect(validatePropertyInput({
      bedrooms: 3,
      beds: 4,
      bathrooms: 2,
      max_guests: 6,
    }, { hostId, supabaseUrl, partial: true })).toEqual({
      value: { bedrooms: 3, beds: 4, bathrooms: 2, max_guests: 6 },
    })
    expect(validatePropertyInput({ bedrooms: -1 }, { hostId, supabaseUrl, partial: true }).error).toMatch(/whole number/)
    expect(validatePropertyInput({ beds: 1.5 }, { hostId, supabaseUrl, partial: true }).error).toMatch(/whole number/)
    expect(validatePropertyInput({ max_guests: 0 }, { hostId, supabaseUrl, partial: true }).error).toMatch(/between 1 and 100/)
    expect(validatePropertyInput({ bathrooms: 101 }, { hostId, supabaseUrl, partial: true }).error).toMatch(/between 0 and 100/)
  })
})

describe('booking API input', () => {
  const booking = {
    property_id: propertyId,
    guest_name: ' Ada Guest ',
    check_in: '2028-04-04',
    check_out: '2028-04-07',
  }

  it('validates new booking dates, fields, and guest name', () => {
    expect(validateBookingInput(booking, '2028-04-01')).toEqual({
      value: { ...booking, guest_name: 'Ada Guest', adults: 1, children: 0, infants: 0, pets: 0 },
    })
    expect(validateBookingInput({ ...booking, check_in: '2028-04-09' }, '2028-04-01').error).toMatch(/after/)
    expect(validateBookingInput({ ...booking, check_in: '2028-03-31' }, '2028-04-01').error).toMatch(/past/)
    expect(validateBookingInput({ ...booking, check_in: '2028-02-30' }, '2028-02-01').error).toMatch(/valid/)
    expect(validateBookingInput({ ...booking, guest_id: hostId }, '2028-04-01').error).toMatch(/Unsupported/)
  })

  it('accepts guest counts and rejects invalid adult, child, infant, or pet counts', () => {
    expect(validateBookingInput({ ...booking, adults: 2, children: 3, infants: 1, pets: 2 }, '2028-04-01').value)
      .toMatchObject({ adults: 2, children: 3, infants: 1, pets: 2 })
    expect(validateBookingInput({ ...booking, adults: 2, children: 3 }, '2028-04-01').value)
      .toMatchObject({ adults: 2, children: 3, infants: 0, pets: 0 })
    expect(validateBookingInput({ ...booking, adults: 0 }, '2028-04-01').error).toMatch(/adults/)
    expect(validateBookingInput({ ...booking, children: -1 }, '2028-04-01').error).toMatch(/children/)
    expect(validateBookingInput({ ...booking, infants: 6 }, '2028-04-01').error).toMatch(/infants/)
    expect(validateBookingInput({ ...booking, pets: 1.5 }, '2028-04-01').error).toMatch(/pets/)
  })

  it('accepts date-only changes and refuses any attempt to change other booking data', () => {
    expect(validateBookingDatePatch({ check_in: '2028-04-10', check_out: '2028-04-12' }, '2028-04-01')).toEqual({
      value: { check_in: '2028-04-10', check_out: '2028-04-12' },
    })
    expect(validateBookingDatePatch({ check_in: '2028-04-10' }, '2028-04-01').error).toMatch(/both required/)
    expect(validateBookingDatePatch({ status: 'Cancelled' }, '2028-04-01').error).toMatch(/Only booking dates/)
  })
})
