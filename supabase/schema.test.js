import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const schema = readFileSync(fileURLToPath(new URL('./schema.sql', import.meta.url)), 'utf8')

describe('Supabase schema contract', () => {
  it('creates exactly the two project data tables with the required fields', () => {
    const tables = [...schema.matchAll(/create table if not exists public\.([a-z_]+)/g)].map(match => match[1])
    expect(tables).toEqual(['properties', 'bookings'])

    for (const column of ['id uuid', 'host_id uuid', 'title text', 'location text', 'price_per_night numeric', 'image_url text', 'image_urls text[]', 'video_url text', 'apartment_features text[]', 'apartment_amenities text[]', 'property_amenities text[]', 'property_rules text[]', 'bedrooms integer', 'beds integer', 'bathrooms integer', 'max_guests integer', 'is_listed boolean', 'created_at timestamptz']) {
      expect(schema).toContain(column)
    }
    for (const column of ['id uuid', 'property_id uuid', 'guest_id uuid', 'guest_name text', 'adults integer', 'children integer', 'infants integer', 'pets integer', 'check_in date', 'check_out date', 'total_price numeric', "status text not null default 'Pending'", "host_message text not null default ''", 'created_at timestamptz']) {
      expect(schema).toContain(column)
    }
  })

  it('enforces user ownership, owner decisions, and confirmed-booking conflict prevention', () => {
    expect(schema.indexOf('drop trigger if exists prepare_booking on public.bookings'))
      .toBeLessThan(schema.indexOf("update public.bookings set status = 'Confirmed'"))
    expect(schema).toContain("selected_role not in ('host', 'guest')")
    expect(schema).toContain("new.guest_id <> auth.uid()")
    expect(schema).toContain("public.shortlet_role()) = 'host'")
    expect(schema).toContain("public.shortlet_role()) = 'guest'")
    expect(schema).toContain("exclude using gist")
    expect(schema).toContain("daterange(check_in, check_out, '[)') with &&")
    expect(schema).toContain('public.check_property_availability')
    expect(schema).toContain('perform pg_advisory_xact_lock(hashtextextended(new.property_id::text, 0))')
    expect(schema).toContain("using errcode = '23P01', constraint = 'bookings_no_date_overlap'")
    expect(schema).toContain('(ignored_booking_id is null or b.id <> ignored_booking_id)')
    expect(schema).toContain('and p.is_listed = true')
    expect(schema).toContain("where (status = 'Confirmed')")
    expect(schema).toContain("and status = 'Pending'")
    expect(schema).toContain("status in ('Confirmed', 'Declined', 'Cancelled')")
    expect(schema).toContain('"Hosts can decide bookings for their properties"')
    expect(schema).toContain("old.status not in ('Pending', 'Confirmed')")
    expect(schema).toContain("new.host_message := 'The property owner cancelled this booking.'")
    expect(schema).toContain('new.host_message')
    expect(schema).toContain("status in ('Pending', 'Confirmed', 'Cancelled')")
    expect(schema).toContain("constraint = 'bookings_guest_capacity_valid'")
    expect(schema).toContain('new.adults + new.children > property_guest_limit')
    expect(schema).toContain('alter table public.bookings add column if not exists adults integer not null default 1')
    expect(schema).toContain('alter table public.bookings add column if not exists infants integer not null default 0')
  })

  it('restricts images to stored JPG/PNG objects and limits the bucket to 2 MB', () => {
    expect(schema).toContain("values ('property-images', 'property-images', true, 2097152, array['image/jpeg', 'image/png'])")
    expect(schema).toContain("o.metadata ->> 'mimetype' in ('image/jpeg', 'image/png')")
    expect(schema).toContain("properties_image_storage_valid")
    expect(schema).toContain("(storage.foldername(name))[1] = (select auth.uid())::text")
    expect(schema).toContain("values ('property-videos', 'property-videos', true, 52428800, array['video/mp4', 'video/webm'])")
    expect(schema).toContain("o.metadata ->> 'mimetype' in ('video/mp4', 'video/webm')")
    expect(schema).toContain("cardinality(new.image_urls) not between 1 and 50")
    expect(schema).toContain('"Hosts can upload their own property videos"')
    expect(schema).toContain('"Hosts can delete their own property videos"')
    expect(schema).toContain("constraint = 'properties_details_valid'")
    expect(schema).toContain('cardinality(new.property_rules) > 20')
    expect(schema).toContain("constraint = 'properties_capacity_valid'")
  })
})
