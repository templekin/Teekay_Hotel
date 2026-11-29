# Teekay Shortlets

A shortlet marketplace built with React, TypeScript, Vite, and Supabase. Guests browse and book listed properties; hosts manage their own listings and see reservations. The project keeps application data to two Supabase tables: `properties` and `bookings`.

## Get started

1. Install Node.js 20 or newer.
2. Create a Supabase project.
3. Copy `.env.example` to `.env` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` using the project's public URL and anon/publishable key.
4. In the Supabase SQL Editor, run `supabase/schema.sql`.
5. In **Authentication → URL Configuration**, set the local URL to `http://localhost:5173` (and add your deployed URL when deploying). Configure email confirmation to match your needs.
6. Run `npm install`, then `npm run dev`.

`npm test` runs the automated booking-date, price, and upload-validation tests. `npm run build` performs the strict TypeScript check and creates the production site in `dist/`. Deploy `dist/` to a static host and configure its fallback to `index.html` for client-side routes.

## The five screens

| Screen | What you can do |
| --- | --- |
| Explore stays (`/`) | Browse listed properties, search location, filter maximum nightly price. |
| Stay details (`/properties/:id`) | Review a property, choose guest name and dates, see the live night count and total, and book. |
| Host dashboard (`/host`) | Create, edit, list/unlist, and delete your own unlisted properties. |
| Property editor (`/host/properties/new`, `/host/properties/:id/edit`) | Add or edit a property and upload its JPG/PNG image. |
| Account and bookings (`/account`) | Sign up or sign in as a host/guest; guests manage their bookings, and hosts view reservations. |

## Security and data rules

- Signup's host/guest selection is copied into server-managed Supabase `app_metadata` by the auth trigger. RLS policies enforce roles and ownership; a client cannot grant itself host permissions by editing user metadata.
- `properties` stores each host's listing. Public users can read listed stays; a host can only manage their own.
- `bookings` stores the property, guest, dates, status, and database-calculated total. Guests can only read or manage their own; hosts can read bookings for their own properties.
- PostgreSQL validates required property fields, positive nightly prices, booking dates, and names. A GiST exclusion constraint prevents overlapping active stays, including concurrent booking attempts. Booking totals are calculated by a database trigger rather than trusted from the browser.
- A host must unlist a property before deleting it. Cancelling a booking sets its status to `Cancelled` so the row is retained.
- The `property-images` Supabase Storage bucket accepts JPG/PNG up to 2 MB. Storage policies limit uploads and changes to a host's own folder.
- The Supabase anon/publishable key is intended for browser use. Never put a service-role key in the frontend.

## Acceptance checklist

- [ ] Sign up as a host, add a property with a valid image, edit it, unlist it, then delete it.
- [ ] Sign up as a guest, search by location and maximum price, and open a listed property.
- [ ] Book an available date range and check that the displayed total equals nightly price × nights (prices display in Nigerian naira).
- [ ] Attempt an overlapping booking for the same property; the database must refuse it.
- [ ] Change the guest booking dates to a free range; confirm the total is recalculated.
- [ ] Cancel the booking; confirm its status becomes `Cancelled` and its former dates can be booked again.
- [ ] Confirm a host sees reservations for their properties but cannot edit another host's property, and a guest cannot manage another guest's booking.
- [ ] Confirm past check-in dates, check-out dates on/before check-in, invalid prices, non-image files, and images larger than 2 MB are rejected with a clear message.
