-- Teekay Shortlets
-- Run once in the Supabase SQL Editor. Application data lives in exactly two tables.

create extension if not exists btree_gist with schema extensions;

create table if not exists public.properties (
  id uuid primary key default gen_random_uuid(),
  host_id uuid not null references auth.users(id) on delete cascade,
  title text not null constraint properties_title_valid check (char_length(btrim(title)) between 1 and 120),
  location text not null constraint properties_location_valid check (char_length(btrim(location)) between 1 and 160),
  price_per_night numeric(12, 2) not null constraint properties_price_positive check (price_per_night > 0),
  image_url text not null,
  image_urls text[] not null default '{}',
  video_url text,
  apartment_features text[] not null default '{}',
  apartment_amenities text[] not null default '{}',
  property_amenities text[] not null default '{}',
  property_rules text[] not null default '{}',
  bedrooms integer not null default 1,
  beds integer not null default 1,
  bathrooms integer not null default 1,
  max_guests integer not null default 2,
  is_listed boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.properties add column if not exists image_urls text[] not null default '{}';
alter table public.properties add column if not exists video_url text;
alter table public.properties add column if not exists apartment_features text[] not null default '{}';
alter table public.properties add column if not exists apartment_amenities text[] not null default '{}';
alter table public.properties add column if not exists property_amenities text[] not null default '{}';
alter table public.properties add column if not exists property_rules text[] not null default '{}';
alter table public.properties add column if not exists bedrooms integer not null default 1;
alter table public.properties add column if not exists beds integer not null default 1;
alter table public.properties add column if not exists bathrooms integer not null default 1;
alter table public.properties add column if not exists max_guests integer not null default 2;
update public.properties set image_urls = array[image_url] where cardinality(image_urls) = 0;

create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  guest_id uuid not null references auth.users(id) on delete cascade,
  guest_name text not null constraint bookings_guest_name_valid check (char_length(btrim(guest_name)) between 1 and 100),
  adults integer not null default 1,
  children integer not null default 0,
  infants integer not null default 0,
  pets integer not null default 0,
  check_in date not null,
  check_out date not null,
  total_price numeric(14, 2) not null default 0,
  status text not null default 'Pending',
  host_message text not null default '',
  created_at timestamptz not null default now(),
  constraint bookings_dates_valid check (check_out > check_in)
);

alter table public.bookings add column if not exists adults integer not null default 1;
alter table public.bookings add column if not exists children integer not null default 0;
alter table public.bookings add column if not exists infants integer not null default 0;
alter table public.bookings add column if not exists pets integer not null default 0;
alter table public.bookings add column if not exists host_message text not null default '';

-- Existing booking triggers enforce request-time permissions and reject this schema migration.
drop trigger if exists prepare_booking on public.bookings;
alter table public.bookings drop constraint if exists bookings_status_check;
alter table public.bookings drop constraint if exists bookings_status_valid;
update public.bookings set status = 'Confirmed' where status = 'Active';
alter table public.bookings alter column status set default 'Pending';
alter table public.bookings
  add constraint bookings_status_valid check (status in ('Pending', 'Confirmed', 'Declined', 'Cancelled'));
alter table public.bookings drop constraint if exists bookings_no_date_overlap;
alter table public.bookings
  add constraint bookings_no_date_overlap
  exclude using gist (
    property_id with =,
    daterange(check_in, check_out, '[)') with &&
  ) where (status = 'Confirmed');

create index if not exists properties_host_id_idx on public.properties(host_id);
create index if not exists properties_browse_idx on public.properties(is_listed, price_per_night);
create index if not exists bookings_guest_id_idx on public.bookings(guest_id);
create index if not exists bookings_property_id_idx on public.bookings(property_id);

drop function if exists public.check_property_availability(uuid, date, date, uuid);
drop function if exists public.check_property_availability(uuid, date, date);
create or replace function public.check_property_availability(
  target_property uuid,
  target_check_in date,
  target_check_out date
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.properties p
    where p.id = target_property
      and p.is_listed = true
      and target_check_in >= current_date
      and target_check_out > target_check_in
      and not exists (
        select 1
        from public.bookings b
        where b.property_id = target_property
          and b.status = 'Confirmed'
          and daterange(b.check_in, b.check_out, '[)')
            && daterange(target_check_in, target_check_out, '[)')
      )
  );
$$;

revoke all on function public.check_property_availability(uuid, date, date) from public;
grant execute on function public.check_property_availability(uuid, date, date) to anon, authenticated;

create or replace function public.validate_property_media()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  image_path text;
  video_path text;
  media_exists boolean;
  image_url_to_check text;
  detail_values text[];
  detail_value text;
begin
  if new.bedrooms not between 0 and 100
    or new.beds not between 0 and 100
    or new.bathrooms not between 0 and 100
    or new.max_guests not between 1 and 100 then
    raise exception 'Bedroom, bed, bathroom, and guest counts must be whole numbers within the allowed range.'
      using errcode = '23514', constraint = 'properties_capacity_valid';
  end if;

  if cardinality(new.image_urls) not between 1 and 50
    or new.image_url is distinct from new.image_urls[1] then
    raise exception 'Add between 1 and 50 property photos and use the first as the primary image.'
      using errcode = '23514', constraint = 'properties_image_storage_valid';
  end if;

  foreach image_url_to_check in array new.image_urls loop
    image_path := regexp_replace(
      image_url_to_check,
      '^https?://[^/]+/storage/v1/object/public/property-images/',
      ''
    );
    if image_path = image_url_to_check
      or image_path !~ (
        '^' || new.host_id::text || '/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}[.](jpg|png)$'
      ) then
      raise exception 'Choose JPG or PNG images uploaded to your own property-images folder.'
        using errcode = '23514', constraint = 'properties_image_storage_valid';
    end if;

    select exists (
      select 1
      from storage.objects o
      where o.bucket_id = 'property-images'
        and o.name = image_path
        and o.metadata ->> 'mimetype' in ('image/jpeg', 'image/png')
        and case
          when o.metadata ->> 'size' ~ '^[0-9]+$'
            then (o.metadata ->> 'size')::bigint <= 2097152
          else false
        end
    ) into media_exists;

    if not media_exists then
      raise exception 'Upload JPG or PNG images up to 2 MB before saving the property.'
        using errcode = '23514', constraint = 'properties_image_storage_valid';
    end if;
  end loop;

  if new.video_url is not null then
    video_path := regexp_replace(
      new.video_url,
      '^https?://[^/]+/storage/v1/object/public/property-videos/',
      ''
    );
    if video_path = new.video_url
      or video_path !~ (
        '^' || new.host_id::text || '/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}[.](mp4|webm)$'
      ) then
      raise exception 'Choose an MP4 or WebM video uploaded to your own property-videos folder.'
        using errcode = '23514', constraint = 'properties_video_storage_valid';
    end if;

    select exists (
      select 1
      from storage.objects o
      where o.bucket_id = 'property-videos'
        and o.name = video_path
        and o.metadata ->> 'mimetype' in ('video/mp4', 'video/webm')
        and case
          when o.metadata ->> 'size' ~ '^[0-9]+$'
            then (o.metadata ->> 'size')::bigint <= 52428800
          else false
        end
    ) into media_exists;

    if not media_exists then
      raise exception 'Upload an MP4 or WebM video up to 50 MB before saving the property.'
        using errcode = '23514', constraint = 'properties_video_storage_valid';
    end if;
  end if;

  if cardinality(new.apartment_features) > 20
    or cardinality(new.apartment_amenities) > 20
    or cardinality(new.property_amenities) > 20
    or cardinality(new.property_rules) > 20 then
    raise exception 'Each property details list can contain up to 20 items.'
      using errcode = '23514', constraint = 'properties_details_valid';
  end if;
  detail_values := new.apartment_features || new.apartment_amenities
    || new.property_amenities || new.property_rules;
  foreach detail_value in array detail_values loop
    if detail_value is null or char_length(btrim(detail_value)) not between 1 and 100 then
      raise exception 'Property detail items must contain 1 to 100 characters.'
        using errcode = '23514', constraint = 'properties_details_valid';
    end if;
  end loop;

  return new;
end;
$$;

drop trigger if exists validate_property_image on public.properties;
drop trigger if exists validate_property_media on public.properties;
create trigger validate_property_media
  before insert or update of image_url, image_urls, video_url, apartment_features, apartment_amenities, property_amenities, property_rules, bedrooms, beds, bathrooms, max_guests, host_id on public.properties
  for each row execute function public.validate_property_media();

-- The role is copied into server-managed app_metadata during signup. Clients cannot
-- alter app_metadata, so an account cannot promote itself by editing user_metadata.
create or replace function public.set_shortlet_account_role()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  selected_role text := new.raw_user_meta_data ->> 'role';
begin
  if selected_role is null or selected_role not in ('host', 'guest') then
    raise exception 'Choose either the host or guest role.';
  end if;

  new.raw_app_meta_data := coalesce(new.raw_app_meta_data, '{}'::jsonb)
    || jsonb_build_object('role', selected_role);
  return new;
end;
$$;

drop trigger if exists set_shortlet_account_role on auth.users;
create trigger set_shortlet_account_role
  before insert on auth.users
  for each row execute function public.set_shortlet_account_role();

create or replace function public.shortlet_role()
returns text
language sql
stable
set search_path = ''
as $$
  select coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '');
$$;

create or replace function public.guest_has_property_booking(target_property uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.bookings b
    where b.property_id = target_property
      and b.guest_id = (select auth.uid())
  );
$$;

revoke all on function public.guest_has_property_booking(uuid) from public;
grant execute on function public.guest_has_property_booking(uuid) to anon, authenticated;

create or replace function public.prepare_booking()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  nightly_rate numeric(12, 2);
  property_guest_limit integer;
  host_decision boolean := false;
  check_availability boolean := false;
  ignored_booking_id uuid;
begin
  if tg_op = 'INSERT' then
    if auth.uid() is null or new.guest_id <> auth.uid()
      or public.shortlet_role() <> 'guest' then
      raise exception 'Only a guest can create their own booking.';
    end if;
    if new.status <> 'Pending' or new.host_message <> '' then
      raise exception 'New bookings must be pending owner review.';
    end if;
  else
    if auth.uid() is null then
      raise exception 'Sign in to update this booking.';
    end if;
    if public.shortlet_role() = 'host'
      and exists (
        select 1 from public.properties p
        where p.id = old.property_id and p.host_id = auth.uid()
      ) then
      if new.status = 'Cancelled' then
        if old.status not in ('Pending', 'Confirmed')
          or new.guest_id <> old.guest_id
          or new.property_id <> old.property_id
          or new.guest_name <> old.guest_name
          or new.adults <> old.adults
          or new.children <> old.children
          or new.infants <> old.infants
          or new.pets <> old.pets
          or new.check_in <> old.check_in
          or new.check_out <> old.check_out
          or new.total_price <> old.total_price
          or new.created_at <> old.created_at then
          raise exception 'Hosts can only cancel pending or confirmed bookings for their own properties.';
        end if;
        if char_length(btrim(new.host_message)) > 500 then
          raise exception 'Owner messages must be 500 characters or fewer.';
        end if;
        if btrim(new.host_message) = '' then
          new.host_message := 'The property owner cancelled this booking.';
        else
          new.host_message := btrim(new.host_message);
        end if;
        new.total_price := old.total_price;
        return new;
      end if;
      if old.status <> 'Pending' or new.status not in ('Confirmed', 'Declined')
        or new.guest_id <> old.guest_id
        or new.property_id <> old.property_id
        or new.guest_name <> old.guest_name
        or new.adults <> old.adults
        or new.children <> old.children
        or new.infants <> old.infants
        or new.pets <> old.pets
        or new.check_in <> old.check_in
        or new.check_out <> old.check_out
        or new.total_price <> old.total_price
        or new.created_at <> old.created_at then
        raise exception 'Hosts can only decide pending requests for their own properties.';
      end if;
      host_decision := true;
      check_availability := new.status = 'Confirmed';
      if char_length(btrim(new.host_message)) > 500 then
        raise exception 'Owner messages must be 500 characters or fewer.';
      end if;
      if btrim(new.host_message) = '' then
        new.host_message := case new.status
          when 'Confirmed' then 'Your booking request has been confirmed by the property owner.'
          else 'The property owner could not accept this booking request.'
        end;
      else
        new.host_message := btrim(new.host_message);
      end if;
      if new.status = 'Declined' then
        new.total_price := old.total_price;
        return new;
      end if;
    elsif old.guest_id = auth.uid() and public.shortlet_role() = 'guest' then
      if old.status not in ('Pending', 'Confirmed')
        or new.guest_id <> old.guest_id
        or new.property_id <> old.property_id
        or new.guest_name <> old.guest_name
        or new.adults <> old.adults
        or new.children <> old.children
        or new.infants <> old.infants
        or new.pets <> old.pets
        or new.host_message <> old.host_message
        or new.created_at <> old.created_at then
        raise exception 'This booking cannot be changed.';
      end if;
      if new.status not in (old.status, 'Cancelled') then
        raise exception 'Guests cannot confirm or decline their own requests.';
      end if;
      check_availability := new.check_in is distinct from old.check_in
        or new.check_out is distinct from old.check_out;
      if new.status = 'Cancelled'
        and (new.check_in <> old.check_in or new.check_out <> old.check_out) then
        raise exception 'Cancel the booking separately from changing its dates.';
      end if;
    else
      raise exception 'Only the guest or property owner can update this booking.';
    end if;
  end if;

  if tg_op = 'UPDATE' and new.status = 'Cancelled' then
    new.total_price := old.total_price;
    return new;
  end if;

  if new.check_in < current_date or new.check_out <= new.check_in then
    raise exception 'Check-in cannot be in the past and check-out must follow check-in.'
      using errcode = '23514', constraint = 'bookings_dates_valid';
  end if;
  if tg_op = 'INSERT' then
    check_availability := true;
  end if;
  if check_availability then
    if tg_op = 'UPDATE' then
      ignored_booking_id := old.id;
    end if;
    perform pg_advisory_xact_lock(hashtextextended(new.property_id::text, 0));
    if exists (
      select 1
      from public.bookings b
      where b.property_id = new.property_id
        and b.status = 'Confirmed'
        and (ignored_booking_id is null or b.id <> ignored_booking_id)
        and daterange(b.check_in, b.check_out, '[)')
          && daterange(new.check_in, new.check_out, '[)')
    ) then
      raise exception 'Those dates are already booked or unavailable. Please choose another stay.'
        using errcode = '23P01', constraint = 'bookings_no_date_overlap';
    end if;
  end if;
  if char_length(btrim(new.guest_name)) not between 1 and 100 then
    raise exception 'Guest name is required and must be 100 characters or fewer.';
  end if;
  if new.adults < 1 or new.adults > 100
    or new.children < 0 or new.children > 100
    or new.infants < 0 or new.infants > 5
    or new.pets < 0 or new.pets > 5 then
    raise exception 'Enter valid guest and pet counts.'
      using errcode = '23514', constraint = 'bookings_guest_counts_valid';
  end if;

  select p.price_per_night, p.max_guests into nightly_rate, property_guest_limit
  from public.properties p
  where p.id = new.property_id
    and (tg_op = 'UPDATE' or p.is_listed = true);
  if nightly_rate is null then
    raise exception 'This property is not available for booking.' using errcode = 'P0002';
  end if;
  if new.adults + new.children > property_guest_limit then
    raise exception 'This stay allows up to the listed maximum number of guests.'
      using errcode = '23514', constraint = 'bookings_guest_capacity_valid';
  end if;

  new.guest_name := btrim(new.guest_name);
  if host_decision then
    new.total_price := old.total_price;
  else
    new.total_price := nightly_rate * (new.check_out - new.check_in);
  end if;
  return new;
end;
$$;

drop trigger if exists prepare_booking on public.bookings;
create trigger prepare_booking
  before insert or update on public.bookings
  for each row execute function public.prepare_booking();

alter table public.properties enable row level security;
alter table public.bookings enable row level security;

drop policy if exists "Anyone can browse listed properties" on public.properties;
create policy "Anyone can browse listed properties"
  on public.properties for select
  using (
    is_listed = true
    or host_id = (select auth.uid())
    or (
      (select public.shortlet_role()) = 'guest'
      and (select public.guest_has_property_booking(id))
    )
  );

drop policy if exists "Hosts can create their own properties" on public.properties;
create policy "Hosts can create their own properties"
  on public.properties for insert to authenticated
  with check (
    host_id = (select auth.uid())
    and (select public.shortlet_role()) = 'host'
  );

drop policy if exists "Hosts can update their own properties" on public.properties;
create policy "Hosts can update their own properties"
  on public.properties for update to authenticated
  using (host_id = (select auth.uid()) and (select public.shortlet_role()) = 'host')
  with check (host_id = (select auth.uid()) and (select public.shortlet_role()) = 'host');

drop policy if exists "Hosts can delete unlisted properties" on public.properties;
create policy "Hosts can delete unlisted properties"
  on public.properties for delete to authenticated
  using (
    host_id = (select auth.uid())
    and (select public.shortlet_role()) = 'host'
    and is_listed = false
  );

drop policy if exists "Guests and hosts can read related bookings" on public.bookings;
create policy "Guests and hosts can read related bookings"
  on public.bookings for select to authenticated
  using (
    guest_id = (select auth.uid())
    or (
      (select public.shortlet_role()) = 'host'
      and exists (
        select 1 from public.properties p
        where p.id = property_id and p.host_id = (select auth.uid())
      )
    )
  );

drop policy if exists "Guests can create their own bookings" on public.bookings;
create policy "Guests can create their own bookings"
  on public.bookings for insert to authenticated
  with check (
    guest_id = (select auth.uid())
    and status = 'Pending'
    and (select public.shortlet_role()) = 'guest'
  );

drop policy if exists "Guests can update their own bookings" on public.bookings;
create policy "Guests can update their own bookings"
  on public.bookings for update to authenticated
  using (
    guest_id = (select auth.uid())
    and status in ('Pending', 'Confirmed')
    and (select public.shortlet_role()) = 'guest'
  )
  with check (
    guest_id = (select auth.uid())
    and status in ('Pending', 'Confirmed', 'Cancelled')
    and (select public.shortlet_role()) = 'guest'
  );

drop policy if exists "Hosts can decide bookings for their properties" on public.bookings;
create policy "Hosts can decide bookings for their properties"
  on public.bookings for update to authenticated
  using (
    status in ('Pending', 'Confirmed')
    and (select public.shortlet_role()) = 'host'
    and exists (
      select 1 from public.properties p
      where p.id = property_id and p.host_id = (select auth.uid())
    )
  )
  with check (
    status in ('Confirmed', 'Declined', 'Cancelled')
    and (select public.shortlet_role()) = 'host'
    and exists (
      select 1 from public.properties p
      where p.id = property_id and p.host_id = (select auth.uid())
    )
  );

grant select on public.properties to anon, authenticated;
grant insert, update, delete on public.properties to authenticated;
grant select, insert, update on public.bookings to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('property-images', 'property-images', true, 2097152, array['image/jpeg', 'image/png'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('property-videos', 'property-videos', true, 52428800, array['video/mp4', 'video/webm'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Anyone can view property images" on storage.objects;
create policy "Anyone can view property images"
  on storage.objects for select
  using (bucket_id = 'property-images');

drop policy if exists "Hosts can upload their own property images" on storage.objects;
create policy "Hosts can upload their own property images"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'property-images'
    and (select public.shortlet_role()) = 'host'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Hosts can change their own property images" on storage.objects;
create policy "Hosts can change their own property images"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'property-images'
    and (select public.shortlet_role()) = 'host'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'property-images'
    and (select public.shortlet_role()) = 'host'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Hosts can delete their own property images" on storage.objects;
create policy "Hosts can delete their own property images"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'property-images'
    and (select public.shortlet_role()) = 'host'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Anyone can view property videos" on storage.objects;
create policy "Anyone can view property videos"
  on storage.objects for select
  using (bucket_id = 'property-videos');

drop policy if exists "Hosts can upload their own property videos" on storage.objects;
create policy "Hosts can upload their own property videos"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'property-videos'
    and (select public.shortlet_role()) = 'host'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Hosts can change their own property videos" on storage.objects;
create policy "Hosts can change their own property videos"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'property-videos'
    and (select public.shortlet_role()) = 'host'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'property-videos'
    and (select public.shortlet_role()) = 'host'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Hosts can delete their own property videos" on storage.objects;
create policy "Hosts can delete their own property videos"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'property-videos'
    and (select public.shortlet_role()) = 'host'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
