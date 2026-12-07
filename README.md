# Teekay Shortlets

A shortlet marketplace built with React, TypeScript, Vite, and Supabase. Guests browse and book listed properties; hosts manage their own listings and see reservations. The project keeps application data to two Supabase tables: `properties` and `bookings`.

## Get started

1. Install Node.js 20 or newer.
2. Create a Supabase project.
3. Copy `.env.example` to `.env` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` using the project's public URL and anon/publishable key.
4. In the Supabase SQL Editor, run `supabase/schema.sql`. If upgrading an existing project, run the updated schema again to add the property media/details columns, booking guest counts, and video bucket.
5. In **Authentication → URL Configuration**, set the local URL to `http://localhost:5173` (and add your deployed URL when deploying). Configure email confirmation to match your needs.
6. Run `npm install`, then `npm run dev`. The web app opens at `http://localhost:5173`; its `/api` requests are forwarded to the local Express API on port `3001`.

For a production-style local run, use `npm run build` followed by `npm start`. The Express server serves `dist/` and the API from the same origin. On a server deployment, configure `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in the server environment and run `npm start`; do not deploy only the static `dist/` directory, because `/api` needs the Express server.

`npm test` runs automated API input-validation and booking-date/price/upload tests. `npm run build` performs the strict TypeScript check and creates the production site in `dist/`.

## The five screens

| Screen | What you can do |
| --- | --- |
| Explore stays (`/`) | Browse listed properties, search location, filter maximum nightly price. |
| Stay details (`/properties/:id`) | Review a property, choose guest name, dates, adults, children, infants, and pets; see the live night count and total; and book within the property's guest limit. |
| Host dashboard (`/host`) | Create, edit, list/unlist, and delete your own unlisted properties. |
| Property editor (`/host/properties/new`, `/host/properties/:id/edit`) | Set bedroom, bed, bathroom, and guest counts; add apartment features, apartment amenities, property amenities, and property rules; upload up to 50 JPG/PNG images and optionally add an MP4/WebM video. |
| Account and bookings (`/account`) | Sign up or sign in as a host/guest; guests manage their bookings, and hosts view reservations. |

## First time using the app?

**As a guest:** choose **Create account → Find a stay**, confirm your email if Supabase asks, and sign in. On the home page, search by city or neighbourhood and enter an optional nightly budget. Open a stay, enter the guest name, choose check-in and check-out, and review the live total before booking. Use **My bookings** to change dates or cancel.

**As a host:** choose **Create account → Share my place**, confirm your email if needed, and sign in. Choose **Add a stay**, fill in a clear title, location, and nightly price, set bedroom, bed, bathroom, and maximum guest counts with the +/− controls, add apartment features, apartment amenities, property amenities, and property rules, then upload up to 50 JPG or PNG photos (2 MB each) and optionally one MP4 or WebM video (up to 50 MB). Each details list supports up to 20 items, up to 100 characters each. Guests see the selected counts and details on the property page. From **Host dashboard**, edit a listing, unlist it so it is hidden from search, or delete it. Hosts can remove only their own unlisted properties and can view bookings for their own listings.

On a computer, use the calendar controls or enter dates in the date fields; on a phone, tap each field to open its date picker. The site works with keyboard navigation: use **Tab** to move between controls and **Enter** or **Space** to activate buttons. The home page's **Your first stay, made simple** guide and the host dashboard's expandable tips explain the main steps in the interface.

## Backend API

The Express API verifies each Supabase access token with Supabase Auth, checks the server-managed `app_metadata.role`, and sends the user's token with database requests. Supabase row-level security remains enabled, so the database also enforces ownership. The browser anon/publishable key is used only for Auth and the direct Storage upload; the server does not need or use a service-role key.

| Method and path | Access | Behavior |
| --- | --- | --- |
| `GET /api/properties?location=...&max_price=...` | Public | Browse listed stays; optional location and nightly-price filters. |
| `GET /api/properties?mine=true` | Host | Read only the signed-in host's listings. |
| `GET /api/properties/:id` | Public / permitted owner or guest | Read a listed property or a property visible under database policies. |
| `POST /api/properties` | Host | Create a listing owned by the signed-in host. Requires title, location, positive price, image URL in that host's Storage folder, and listing visibility. |
| `PATCH /api/properties/:id` | Owning host | Update supported listing fields; unknown fields and other hosts' rows are rejected. |
| `DELETE /api/properties/:id` | Owning host | Delete only an unlisted property. |
| `GET /api/bookings` | Guest / host | Read only the signed-in guest's bookings or the host's property bookings, according to role. |
| `POST /api/bookings` | Guest | Create a booking for the signed-in guest with adults, children, infants, and pet counts; dates and the property's maximum guest capacity are validated. |
| `PATCH /api/bookings/:id` | Owning guest | Change check-in/check-out only; server date checks and the database clash constraint run again. |
| `DELETE /api/bookings/:id` | Owning guest | Cancel an active booking (retained with `status = Cancelled`, freeing the dates). |

Protected endpoints require `Authorization: Bearer <supabase-access-token>`. The server sets `host_id` and `guest_id` from the verified account rather than accepting client-supplied ownership. Booking totals are calculated by the database. A simultaneous overlapping request receives HTTP `409`.

## Security and data rules

- Signup's host/guest selection is copied into server-managed Supabase `app_metadata` by the auth trigger. RLS policies enforce roles and ownership; a client cannot grant itself host permissions by editing user metadata.
- `properties` stores each host's listing. Public users can read listed stays; a host can only manage their own.
- `bookings` stores the property, guest, dates, status, and database-calculated total. Guests can only read or manage their own; hosts can read bookings for their own properties.
- PostgreSQL validates required property fields, positive nightly prices, uploaded Storage image ownership/type/size, booking dates, and guest names. A GiST exclusion constraint prevents overlapping active stays, including concurrent booking attempts. Booking totals are calculated by a database trigger rather than trusted from the browser.
- A host must unlist a property before deleting it. Cancelling a booking sets its status to `Cancelled` so the row is retained.
- The `property-images` bucket accepts up to 50 JPG/PNG photos per property (2 MB each), and `property-videos` accepts one MP4/WebM video (up to 50 MB). Storage policies limit uploads and changes to a host's own folder.
- The Supabase anon/publishable key is intended for browser use. Never put a service-role key in the frontend.

## Acceptance checklist

- [ ] Sign up as a host, add a property with a valid image, edit it, unlist it, then delete it.
- [ ] Add multiple photos and an optional video to a property; confirm the public property page displays the photo gallery and playable video.
- [ ] Add apartment features, apartment amenities, property amenities, and property rules; confirm each list appears on the public property page.
- [ ] Sign up as a guest, search by location and maximum price, and open a listed property.
- [ ] Book an available date range and check that the displayed total equals nightly price × nights (prices display in Nigerian naira).
- [ ] Select adults, children, infants, and pets when booking; confirm adults and children cannot exceed the property's guest limit and the guest booking summary shows the selected group.
- [ ] Attempt an overlapping booking for the same property; the database must refuse it.
- [ ] Change the guest booking dates to a free range; confirm the total is recalculated.
- [ ] Cancel the booking; confirm its status becomes `Cancelled` and its former dates can be booked again.
- [ ] Confirm a host sees reservations for their properties but cannot edit another host's property, and a guest cannot manage another guest's booking.
- [ ] Confirm past check-in dates, check-out dates on/before check-in, invalid prices, non-image files, and images larger than 2 MB are rejected with a clear message.
- [ ] Run `npm test` and verify `npm run build` completes successfully.
