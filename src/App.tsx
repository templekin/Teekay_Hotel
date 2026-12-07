import { useEffect, useMemo, useState, type Dispatch, type FormEvent, type ReactNode, type SetStateAction } from 'react'
import { Link, Navigate, Route, Routes, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { AirVent, ArrowLeft, ArrowRight, ArrowUpRight, Baby, Bath, BedDouble, Building2, CalendarDays, Car, Check, ChevronDown, Cigarette, ClipboardList, Clock3, Coffee, CookingPot, Dumbbell, DoorOpen, Heart, Home, MapPin, Microwave, Minus, PawPrint, Pencil, Plus, Refrigerator, Search, ShieldCheck, SlidersHorizontal, Sparkles, Sun, TreePine, Tv, Upload, UserRound, Users, WashingMachine, Waves, Wifi, type LucideIcon, X } from 'lucide-react'
import { Layout } from './components/Layout'
import { BrandGlyph } from './components/BrandGlyph'
import { BrandLockup } from './components/BrandLockup'
import { useAuth } from './lib/auth'
import { cancelBooking, createBooking, getBookings, getProperty, hostProperties, listProperties, removeProperty, saveProperty, updateBookingDates, uploadPropertyImage, uploadPropertyVideo } from './lib/data'
import { formatPrice, getErrorMessage, type Booking, type Property, type UserRole } from './lib/types'
import { bookingTodayUtc, calculateTotal, formatBookingDate, nightsBetween, validateBookingDates, validatePropertyImage, validatePropertyVideo } from './lib/bookingRules'
import { supabase } from './lib/supabase'

function Notice({ children, kind = 'error', onClose }: { children: ReactNode; kind?: 'error' | 'success'; onClose?: () => void }) {
  return <div className={`notice notice-${kind}`} role={kind === 'error' ? 'alert' : 'status'}>{kind === 'success' ? <Check size={17} /> : <span className="notice-dot" />}<span>{children}</span>{onClose && <button className="notice-close" aria-label="Dismiss" onClick={onClose}><X size={15} /></button>}</div>
}

const DEFAULT_APARTMENT_FEATURES = ['Balcony', 'Private entrance', 'City view', 'Work desk', 'Air conditioning']
const DEFAULT_APARTMENT_AMENITIES = ['Wi-Fi', 'Kitchen', 'Washing machine', 'TV', 'Coffee maker']
const DEFAULT_PROPERTY_AMENITIES = ['Swimming pool', 'Free parking', 'Gym', '24-hour security', 'Garden']
const DEFAULT_PROPERTY_RULES = ['No smoking', 'No pets', 'Quiet hours', 'No parties', 'Check-in after 3 PM']

function detailItemIcon(name: string): LucideIcon {
  const value = name.toLowerCase()
  if (value.includes('wi-fi') || value.includes('wifi') || value.includes('internet')) return Wifi
  if (value.includes('tv') || value.includes('television')) return Tv
  if (value.includes('kitchen') || value.includes('cook')) return CookingPot
  if (value.includes('air condition') || value.includes('aircon')) return AirVent
  if (value.includes('wash') || value.includes('laundry')) return WashingMachine
  if (value.includes('coffee')) return Coffee
  if (value.includes('microwave')) return Microwave
  if (value.includes('refrigerat') || value.includes('fridge')) return Refrigerator
  if (value.includes('pool') || value.includes('beach') || value.includes('water')) return Waves
  if (value.includes('park') || value.includes('garage')) return Car
  if (value.includes('gym') || value.includes('fitness')) return Dumbbell
  if (value.includes('security') || value.includes('safe')) return ShieldCheck
  if (value.includes('garden') || value.includes('lawn')) return TreePine
  if (value.includes('pet') || value.includes('animal')) return PawPrint
  if (value.includes('smok')) return Cigarette
  if (value.includes('quiet') || value.includes('hour') || value.includes('check-in') || value.includes('check in')) return Clock3
  if (value.includes('party') || value.includes('guest') || value.includes('occupancy')) return Users
  if (value.includes('entrance') || value.includes('access')) return DoorOpen
  if (value.includes('balcony') || value.includes('view') || value.includes('sun')) return Sun
  if (value.includes('bed') || value.includes('sleep')) return BedDouble
  if (value.includes('building') || value.includes('elevator')) return Building2
  if (value.includes('home') || value.includes('apartment')) return Home
  if (value.includes('baby') || value.includes('child')) return Baby
  return Sparkles
}

function PropertyDetailEditor({
  title,
  values,
  setValues,
  options,
  setOptions,
}: {
  title: string
  values: string[]
  setValues: Dispatch<SetStateAction<string[]>>
  options: string[]
  setOptions: Dispatch<SetStateAction<string[]>>
}) {
  const [newOption, setNewOption] = useState('')
  const [editingOption, setEditingOption] = useState<string | null>(null)
  const [editingValue, setEditingValue] = useState('')
  const CategoryIcon = title === 'Apartment features' ? Building2
    : title === 'Apartment amenities' ? Sparkles
      : title === 'Property amenities' ? Home : ClipboardList

  function toggleOption(option: string) {
    setValues(current => current.includes(option)
      ? current.filter(value => value !== option)
      : current.length < 20 ? [...current, option] : current)
  }

  function addOption() {
    const option = newOption.trim()
    if (!option || option.length > 100 || options.some(value => value.toLowerCase() === option.toLowerCase())) return
    setOptions(current => [...current, option])
    setValues(current => current.length < 20 ? [...current, option] : current)
    setNewOption('')
  }

  function saveOption(original: string) {
    const replacement = editingValue.trim()
    if (!replacement || replacement.length > 100) return
    setOptions(current => current.map(option => option === original ? replacement : option))
    setValues(current => current.map(value => value === original ? replacement : value))
    setEditingOption(null)
  }

  function removeOption(option: string) {
    setOptions(current => current.filter(value => value !== option))
    setValues(current => current.filter(value => value !== option))
  }

  return <section className="detail-editor-section" aria-label={title}>
    <h3><CategoryIcon size={17} />{title}</h3>
    <div className="detail-option-list">{options.map(option => {
      const ItemIcon = detailItemIcon(option)
      const selected = values.includes(option)
      return <div className={`detail-option ${selected ? 'detail-option-selected' : ''}`} key={option}>
        {editingOption === option
          ? <><input aria-label={`Rename ${option}`} maxLength={100} value={editingValue} onChange={event => setEditingValue(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); saveOption(option) } }} /><button type="button" className="detail-option-action" onClick={() => saveOption(option)} aria-label={`Save ${option}`}><Check size={14} /></button><button type="button" className="detail-option-action" onClick={() => setEditingOption(null)} aria-label="Cancel rename"><X size={14} /></button></>
          : <><button type="button" className="detail-option-toggle" onClick={() => toggleOption(option)} aria-pressed={selected}><ItemIcon size={15} />{option}</button><button type="button" className="detail-option-action" onClick={() => { setEditingOption(option); setEditingValue(option) }} aria-label={`Edit ${option}`}><Pencil size={13} /></button><button type="button" className="detail-option-action" onClick={() => removeOption(option)} aria-label={`Remove ${option}`}><X size={13} /></button></>}
      </div>
    })}</div>
    <div className="detail-option-add"><input aria-label={`Add ${title.toLowerCase()}`} maxLength={100} value={newOption} onChange={event => setNewOption(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); addOption() } }} placeholder={`Add a ${title.toLowerCase().replace(/s$/, '')}`} /><button type="button" className="button button-outline button-small" onClick={addOption} disabled={!newOption.trim() || newOption.trim().length > 100}>Add</button></div>
    <small className="field-tip">Select any that apply. Add, rename, or remove options. Up to 20 selected.</small>
  </section>
}

function CapacityCounter({
  label,
  icon: Icon,
  value,
  setValue,
  min,
}: {
  label: string
  icon: LucideIcon
  value: number
  setValue: Dispatch<SetStateAction<number>>
  min: number
}) {
  return <div className="capacity-counter">
    <span className="capacity-label"><Icon size={18} />{label}</span>
    <div className="capacity-control">
      <button type="button" onClick={() => setValue(current => Math.max(min, current - 1))} disabled={value <= min} aria-label={`Decrease ${label.toLowerCase()}`}><Minus size={15} /></button>
      <output aria-live="polite" aria-label={`${label}: ${value}`}>{value}</output>
      <button type="button" onClick={() => setValue(current => Math.min(100, current + 1))} disabled={value >= 100} aria-label={`Increase ${label.toLowerCase()}`}><Plus size={15} /></button>
    </div>
  </div>
}

function BookingGuestCounter({
  label,
  description,
  icon: Icon,
  value,
  min,
  max,
  onChange,
}: {
  label: string
  description: string
  icon: LucideIcon
  value: number
  min: number
  max: number
  onChange: (value: number) => void
}) {
  return <div className="guest-counter">
    <span className="guest-counter-label"><Icon size={18} /><span><strong>{label}</strong><small>{description}</small></span></span>
    <div className="guest-counter-controls">
      <button type="button" aria-label={`Remove one ${label.toLowerCase()}`} disabled={value <= min} onClick={() => onChange(Math.max(min, value - 1))}><Minus size={14} /></button>
      <output aria-live="polite" aria-label={`${label}: ${value}`}>{value}</output>
      <button type="button" aria-label={`Add one ${label.toLowerCase()}`} disabled={value >= max} onClick={() => onChange(Math.min(max, value + 1))}><Plus size={14} /></button>
    </div>
  </div>
}

function Loading({ label = 'Just a moment…' }: { label?: string }) {
  return <div className="loading-state"><span className="spinner" /><span>{label}</span></div>
}

function RequireRole({ role, children }: { role: UserRole; children: React.ReactNode }) {
  const { user, role: currentRole, loading } = useAuth()
  if (loading) return <Loading />
  if (!user || currentRole !== role) return <Navigate to="/account" replace />
  return children
}

function CatalogPage() {
  const routeLocation = useLocation()
  const [params, setParams] = useSearchParams()
  const [location, setLocation] = useState(params.get('location') ?? '')
  const [priceInput, setPriceInput] = useState(params.get('max_price') ?? '')
  const [properties, setProperties] = useState<Property[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  async function load() {
    setLoading(true)
    setError('')
    try {
      const max = priceInput.trim() ? Number(priceInput) : null
      if (max !== null && (!Number.isFinite(max) || max <= 0)) throw new Error('Maximum price must be greater than zero.')
      setProperties(await listProperties(location, max))
    } catch (e) {
      setError(getErrorMessage(e))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void load() }, [])

  useEffect(() => {
    if (routeLocation.hash !== '#stays') return
    document.getElementById('stays')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [routeLocation.hash])

  function search(event: FormEvent) {
    event.preventDefault()
    const next = new URLSearchParams()
    if (location.trim()) next.set('location', location.trim())
    if (priceInput.trim()) next.set('max_price', priceInput.trim())
    setParams(next)
    void load()
  }

  return (
    <div className="page-wrap catalog-page">
      <section className="catalog-intro">
        <div>
          <div className="eyebrow"><BrandGlyph size={15} /> A better kind of getaway</div>
          <h1>Find your place<br />in the <span>world.</span></h1>
          <p>Considered short stays for wherever life takes you.</p>
        </div>
        <div className="intro-stamp"><span>GOOD PLACES<br />GOOD FEELINGS</span><Heart size={20} /></div>
      </section>
      <form className="search-panel" onSubmit={search}>
        <label className="search-field location-field"><MapPin size={19} /><span><span className="field-caption">WHERE TO?</span><input value={location} onChange={e => setLocation(e.target.value)} placeholder="Search a city or area" /></span></label>
        <span className="search-divider" />
        <label className="search-field price-field"><SlidersHorizontal size={18} /><span><span className="field-caption">MAXIMUM PRICE PER NIGHT (₦)</span><span className="price-input-wrap"><span>₦</span><input type="number" min="1" step="1" value={priceInput} onChange={e => setPriceInput(e.target.value)} placeholder="Any price" /></span></span></label>
        <button className="button button-dark search-button" type="submit"><Search size={17} /> Find a stay</button>
      </form>
      <section className="listing-section" id="stays">
        <div className="section-heading"><div><span className="eyebrow">YOUR NEXT CHAPTER</span><h2>Stays worth staying for</h2></div><span className="result-count">{properties.length} {properties.length === 1 ? 'stay' : 'stays'}</span></div>
        {error && <Notice>{error}</Notice>}
        {loading ? <Loading label="Finding lovely places…" /> : properties.length ? (
          <div className="property-grid">{properties.map(property => <PropertyCard key={property.id} property={property} />)}</div>
        ) : !error ? (
          <div className="empty-state"><div className="empty-icon"><Search size={23} /></div><h3>No stays found just yet</h3><p>Try a different location or increase your nightly budget.</p><button className="button button-quiet" onClick={() => { setLocation(''); setPriceInput(''); setParams({}); void listProperties('', null).then(setProperties).catch(e => setError(getErrorMessage(e))) }}>Clear filters <X size={15} /></button></div>
        ) : null}
      </section>
      <section className="journey-guide" aria-labelledby="journey-heading">
        <div className="journey-intro"><span className="eyebrow"><BrandGlyph size={14} /> YOUR FIRST STAY, MADE SIMPLE</span><h2 id="journey-heading">Three little steps.<br /><em>One lovely getaway.</em></h2><p>New around here? Your next good story starts with a place that feels right.</p></div>
        <div className="journey-steps">
          <article><span className="journey-step-number">01</span><div><h3>Find your somewhere</h3><p>Search a town or neighbourhood. Set a nightly budget to keep the good options in reach.</p></div></article>
          <article><span className="journey-step-number">02</span><div><h3>Pick your dates</h3><p>Open a stay, choose check-in and check-out, and see your nights and total before you book.</p></div></article>
          <article><span className="journey-step-number">03</span><div><h3>Come on in</h3><p>New here? Create an account and choose “Find a stay.” Book as a guest, then change dates or cancel from My bookings.</p></div></article>
        </div>
        <details className="journey-tip"><summary>Little tips to make searching easier</summary><p>On a phone, tap each date field to open your calendar. On a computer, you can type the dates or use the calendar button. If a date range is taken, try moving check-in or check-out by a night.</p></details>
      </section>
      <section className="host-cta"><div><span className="eyebrow">A PLACE OF YOUR OWN</span><h2>Have a lovely place to share?</h2><p>Welcome guests, make memories, and earn on your own terms.</p></div><Link className="button button-dark" to="/account?mode=signup&role=host">Become a host <ArrowUpRight size={17} /></Link></section>
    </div>
  )
}

function PropertyCard({ property, recommendation = false }: { property: Property; recommendation?: boolean }) {
  return <Link to={`/properties/${property.id}`} className={`property-card${recommendation ? ' property-card-recommendation' : ''}`}>
    <div className="property-photo">{property.image_url ? <img src={property.image_url} alt={property.title} /> : <div className="photo-placeholder"><span>tk</span></div>}<span className="photo-badge">A LITTLE GETAWAY</span><span className="photo-arrow"><ArrowUpRight size={17} /></span></div>
    <div className="property-card-info"><div><h3>{property.title}</h3><span><MapPin size={13} /> {property.location}</span></div>{recommendation ? <div className="recommendation-card-meta"><span><BedDouble size={13} /> {property.bedrooms ?? 1} {(property.bedrooms ?? 1) === 1 ? 'bedroom' : 'bedrooms'}</span><span><Users size={13} /> Up to {property.max_guests ?? 2}</span></div> : null}<p className="card-price"><strong>{formatPrice(property.price_per_night)}</strong><span> / night</span></p></div>
  </Link>
}

function PropertyPage() {
  const { id = '' } = useParams()
  const { user, role } = useAuth()
  const navigate = useNavigate()
  const [property, setProperty] = useState<Property | null>(null)
  const [similarProperties, setSimilarProperties] = useState<Property[]>([])
  const [similarLoading, setSimilarLoading] = useState(false)
  const [similarError, setSimilarError] = useState('')
  const [selectedImage, setSelectedImage] = useState(0)
  const [checkIn, setCheckIn] = useState('')
  const [checkOut, setCheckOut] = useState('')
  const [guestName, setGuestName] = useState(user?.user_metadata.full_name ?? '')
  const [adults, setAdults] = useState(1)
  const [children, setChildren] = useState(0)
  const [infants, setInfants] = useState(0)
  const [pets, setPets] = useState(0)
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)
  const [notice, setNotice] = useState<{ text: string; kind: 'success' | 'error' } | null>(null)
  const today = bookingTodayUtc()

  useEffect(() => {
    setLoading(true)
    setProperty(null)
    setSelectedImage(0)
    void getProperty(id).then(setProperty).catch(e => setNotice({ text: getErrorMessage(e), kind: 'error' })).finally(() => setLoading(false))
  }, [id])

  useEffect(() => {
    if (!property) return
    let active = true
    setSimilarLoading(true)
    setSimilarError('')
    void listProperties('', null).then(properties => {
      if (!active) return
      const currentLocation = property.location.trim().toLocaleLowerCase()
      const normalizedLocation = (location: string) => location.trim().toLocaleLowerCase()
      const locationMatches = (location: string) => {
        const candidateLocation = normalizedLocation(location)
        return candidateLocation === currentLocation ||
          candidateLocation.includes(currentLocation) ||
          currentLocation.includes(candidateLocation)
      }
      const ranked = properties
        .filter(candidate => candidate.id !== property.id)
        .sort((left, right) => {
          const score = (candidate: Property) => {
            const locationScore = locationMatches(candidate.location) ? 0 : 1.5
            const priceScore = Math.abs(candidate.price_per_night - property.price_per_night) / property.price_per_night
            const capacityScore = Math.abs((candidate.max_guests ?? 2) - (property.max_guests ?? 2)) * 0.04
            return locationScore + priceScore + capacityScore
          }
          return score(left) - score(right)
        })
      setSimilarProperties(ranked.slice(0, 6))
    }).catch(error => {
      if (active) setSimilarError(getErrorMessage(error))
    }).finally(() => {
      if (active) setSimilarLoading(false)
    })
    return () => { active = false }
  }, [property?.id])

  const nights = useMemo(() => {
    if (!checkIn || !checkOut) return 0
    return nightsBetween(checkIn, checkOut)
  }, [checkIn, checkOut])
  const dateError = checkIn && checkOut ? validateBookingDates(checkIn, checkOut, today) : null

  async function book(event: FormEvent) {
    event.preventDefault()
    if (!user) { navigate('/account'); return }
    if (role !== 'guest') { setNotice({ text: 'Host accounts cannot book stays. Sign in with a guest account to continue.', kind: 'error' }); return }
    if (!property || !guestName.trim() || dateError) {
      setNotice({ text: dateError ?? 'Enter the name for your booking.', kind: 'error' })
      return
    }
    if (adults + children > guestCapacity) {
      setNotice({ text: `This stay allows up to ${guestCapacity} guests. Infants under 2 are not included in the occupancy limit.`, kind: 'error' })
      return
    }
    setBusy(true)
    setNotice(null)
    try {
      await createBooking({
        property_id: property.id,
        guest_name: guestName.trim(),
        check_in: checkIn,
        check_out: checkOut,
        adults,
        children,
        infants,
        pets,
      })
      setNotice({ text: 'Your stay is booked! You can find it in your bookings.', kind: 'success' })
    } catch (e) { setNotice({ text: getErrorMessage(e), kind: 'error' }) }
    finally { setBusy(false) }
  }

  if (loading) return <div className="page-wrap"><Loading label="Opening this lovely place…" /></div>
  if (!property) return <div className="page-wrap"><Notice>{notice?.text ?? 'We couldn’t find this stay.'}</Notice><Link to="/" className="back-link"><ArrowLeft size={16} /> Back to stays</Link></div>
  const propertyImages = property.image_urls?.length ? property.image_urls : property.image_url ? [property.image_url] : []
  const guestCapacity = property.max_guests ?? 2
  return <div className="page-wrap detail-page">
    <Link to="/" className="back-link"><ArrowLeft size={16} /> All stays</Link>
    <div className="detail-layout">
      <section className="detail-main">
        <div className="detail-image">{propertyImages[selectedImage] ? <img src={propertyImages[selectedImage]} alt={`${property.title} photo ${selectedImage + 1}`} /> : <div className="photo-placeholder photo-placeholder-large"><span>tk</span></div>}<span className="detail-image-label"><BrandGlyph size={16} /> YOUR NEXT LITTLE ESCAPE</span></div>
        {propertyImages.length > 1 && <div className="property-gallery" aria-label="Property photos">{propertyImages.map((image, index) => <button key={image} type="button" className={`gallery-thumbnail ${index === selectedImage ? 'gallery-thumbnail-active' : ''}`} onClick={() => setSelectedImage(index)} aria-label={`Show property photo ${index + 1}`} aria-pressed={index === selectedImage}><img src={image} alt="" /></button>)}</div>}
        {property.video_url && <div className="property-video"><video controls preload="metadata" playsInline src={property.video_url}>Your browser does not support video playback.</video></div>}
        <div className="detail-title-row"><div><span className="eyebrow"><MapPin size={13} /> {property.location}</span><h1>{property.title}</h1></div><span className="detail-host-tag"><span className="host-avatar">t</span> A stay with character</span></div>
        <div className="detail-divider" />
        <div className="detail-description"><span className="detail-description-icon"><HouseIcon /></span><div><h2>A lovely place to call home</h2><p>Make yourself at home in this welcoming shortlet. Choose the dates that work for you, and let the good days begin.</p></div></div>
        <section className="property-capacity-summary" aria-label="Stay capacity">
          <div><BedDouble size={18} /><span><strong>{property.bedrooms ?? 1}</strong> {property.bedrooms === 1 ? 'bedroom' : 'bedrooms'}</span></div>
          <div><BedDouble size={18} /><span><strong>{property.beds ?? 1}</strong> {property.beds === 1 ? 'bed' : 'beds'}</span></div>
          <div><Bath size={18} /><span><strong>{property.bathrooms ?? 1}</strong> {property.bathrooms === 1 ? 'bathroom' : 'bathrooms'}</span></div>
          <div><Users size={18} /><span>Up to <strong>{property.max_guests ?? 2}</strong> guests</span></div>
        </section>
        <div className="property-details-grid">{([
          ['Apartment features', property.apartment_features],
          ['Apartment amenities', property.apartment_amenities],
          ['Property amenities', property.property_amenities],
          ['Property rules', property.property_rules],
        ] as const).filter(([, items]) => items?.length).map(([heading, items]) => <section className="property-detail-section" key={heading}><h2>{heading}</h2><ul>{items.map((item, index) => { const ItemIcon = detailItemIcon(item); return <li key={`${item}-${index}`}><ItemIcon size={14} />{item}</li> })}</ul></section>)}</div>
        <div className="detail-perks"><div><CalendarDays size={18} /><span>Flexible dates</span></div><div><Users size={18} /><span>Made for good company</span></div><div><Heart size={18} /><span>Thoughtfully hosted</span></div></div>
      </section>
      <aside className="booking-card"><div className="booking-price"><strong>{formatPrice(property.price_per_night)}</strong><span> / night</span></div><p className="booking-card-note">Your stay, tailored to your group.</p>
        {notice && <Notice kind={notice.kind} onClose={() => setNotice(null)}>{notice.text}</Notice>}
        <form className="booking-form" onSubmit={book}>
          <label className="form-field"><span>YOUR NAME</span><input required value={guestName} onChange={e => setGuestName(e.target.value)} placeholder="The name on your booking" maxLength={100} /></label>
          <section className="guest-selector" aria-label="Guests and pets">
            <div className="guest-selector-heading"><Users size={17} /><span><strong>Who’s coming?</strong><small>Choose your group size</small></span><span className="guest-total">{adults + children} guests</span></div>
            <BookingGuestCounter label="Adults" description="Ages 18+" icon={UserRound} value={adults} min={1} max={Math.max(1, guestCapacity - children)} onChange={setAdults} />
            <BookingGuestCounter label="Children" description="Ages 2–17" icon={Baby} value={children} min={0} max={Math.max(0, guestCapacity - adults)} onChange={setChildren} />
            <BookingGuestCounter label="Infants" description="Under 2 · don’t count toward occupancy" icon={Baby} value={infants} min={0} max={5} onChange={setInfants} />
            <BookingGuestCounter label="Pets" description="Please check the property rules" icon={PawPrint} value={pets} min={0} max={5} onChange={setPets} />
            <p className="guest-capacity-note"><Building2 size={13} /> Maximum {guestCapacity} guests, excluding infants under 2</p>
          </section>
          <div className="date-fields"><label className="form-field"><span>CHECK IN</span><input aria-label="Check-in date" type="date" min={today} required value={checkIn} onChange={e => { setCheckIn(e.target.value); if (checkOut && checkOut <= e.target.value) setCheckOut('') }} /></label><label className="form-field"><span>CHECK OUT</span><input aria-label="Check-out date" type="date" min={checkIn || today} required value={checkOut} onChange={e => setCheckOut(e.target.value)} /></label></div>
          {nights > 0 && !dateError && <div className="total-row" aria-live="polite"><span>{nights} {nights === 1 ? 'night' : 'nights'} · {formatPrice(property.price_per_night)} per night</span><strong>{formatPrice(calculateTotal(property.price_per_night, nights))}</strong></div>}
          {dateError && <p className="date-validation-hint" role="status">{dateError}</p>}
          <button className="button button-dark button-full" disabled={busy}>{busy ? 'Booking your stay…' : user ? 'Book this stay' : 'Sign in to book'} <ArrowRight size={17} /></button>
          <p className="no-charge-note"><Check size={13} /> Your booking appears in My bookings straight away</p>
        </form>
      </aside>
    </div>
    {(similarLoading || similarError || similarProperties.length > 0) && <section className="similar-stays-section" aria-labelledby="similar-stays-heading">
      <div className="similar-stays-heading"><div><span className="eyebrow"><Sparkles size={14} /> MORE PLACES TO DISCOVER</span><h2 id="similar-stays-heading">Similar stays</h2><p>Not quite the right fit? Find another place that feels like you.</p></div><span className="similar-stays-count">{similarProperties.length ? `${similarProperties.length} stays picked for you` : 'CURATED FOR YOUR NEXT STAY'}</span></div>
      {similarLoading ? <Loading label="Finding stays you might love…" /> : similarError ? <Notice>{similarError}</Notice> : <div className="similar-stays-grid">{similarProperties.map((similarProperty, index) => <div className="similar-stay-item" key={similarProperty.id}><span className="similar-stay-index">{String(index + 1).padStart(2, '0')}</span><PropertyCard property={similarProperty} recommendation /></div>)}</div>}
    </section>}
  </div>
}

function HouseIcon() { return <span className="house-glyph">⌂</span> }

function HostPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [properties, setProperties] = useState<Property[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  async function load() {
    if (!user) return
    setLoading(true)
    try { setProperties(await hostProperties()); setError('') }
    catch (e) { setError(getErrorMessage(e)) }
    finally { setLoading(false) }
  }
  useEffect(() => { void load() }, [user])

  async function deleteProperty(property: Property) {
    if (property.is_listed) { setError('Unlist this stay before deleting it.'); return }
    if (!window.confirm(`Permanently delete “${property.title}”?`)) return
    try { await removeProperty(property.id); await load() }
    catch (e) { setError(getErrorMessage(e)) }
  }

  return <div className="page-wrap dashboard-page">
    <div className="dashboard-hero"><div><span className="eyebrow">YOUR LITTLE CORNER OF TEEKAY</span><h1>Host dashboard</h1><p>Your places, your pace. You’ve got this.</p></div><Link to="/host/properties/new" className="button button-dark"><span className="plus-sign">+</span> Add a stay</Link></div>
    {error && <Notice>{error}</Notice>}
    <div className="dashboard-summary"><div className="summary-cell"><span className="summary-number">{properties.length}</span><span className="summary-caption">TOTAL STAYS</span></div><div className="summary-cell"><span className="summary-number">{properties.filter(p => p.is_listed).length}</span><span className="summary-caption">LIVE LISTINGS</span></div><div className="summary-cell"><span className="summary-number">{properties.filter(p => !p.is_listed).length}</span><span className="summary-caption">UNLISTED</span></div><div className="summary-art"><span>Make room<br />for the good<br /><em>stuff.</em></span><BrandGlyph size={26} /></div></div>
    <section className="dashboard-section" aria-labelledby="host-properties-heading"><div className="section-heading"><div><span className="eyebrow">YOUR COLLECTION</span><h2 id="host-properties-heading">Your stays</h2></div><span className="result-count">{properties.length} {properties.length === 1 ? 'property' : 'properties'}</span></div>
      {loading ? <Loading label="Loading your stays…" /> : properties.length ? <div className="host-table-wrap"><table className="host-table"><caption className="visually-hidden">Your property listings and management actions</caption><thead><tr><th scope="col">YOUR PROPERTY</th><th scope="col">LOCATION</th><th scope="col">PRICE PER NIGHT</th><th scope="col">LISTING</th><th scope="col"><span className="visually-hidden">Actions</span></th></tr></thead><tbody>{properties.map(property => <tr key={property.id}>
        <td><div className="host-table-property"><div className="host-property-image">{property.image_url ? <img src={property.image_url} alt="" /> : <div className="photo-placeholder"><span>tk</span></div>}</div><strong>{property.title}</strong></div></td>
        <td data-label="Location"><span className="muted-line"><MapPin size={14} /> {property.location}</span></td>
        <td data-label="Price per night" className="host-table-price">{formatPrice(property.price_per_night)}<span> / night</span></td>
        <td><span className={`status-pill ${property.is_listed ? 'status-live' : 'status-paused'}`}><span />{property.is_listed ? 'Live' : 'Unlisted'}</span></td>
        <td><div className="row-actions"><button className="button button-outline button-small" onClick={() => navigate(`/host/properties/${property.id}/edit`)}>Edit</button><button className="button button-quiet button-small" onClick={async () => { try { await saveProperty({ title: property.title, location: property.location, price_per_night: property.price_per_night, image_url: property.image_url, image_urls: property.image_urls, video_url: property.video_url, apartment_features: property.apartment_features, apartment_amenities: property.apartment_amenities, property_amenities: property.property_amenities, property_rules: property.property_rules, bedrooms: property.bedrooms ?? 1, beds: property.beds ?? 1, bathrooms: property.bathrooms ?? 1, max_guests: property.max_guests ?? 2, is_listed: !property.is_listed }, property.id); await load() } catch (e) { setError(getErrorMessage(e)) } }}>{property.is_listed ? 'Unlist' : 'List'}</button><button className="text-button delete-action" onClick={() => void deleteProperty(property)} disabled={property.is_listed} title={property.is_listed ? 'Unlist this property before deleting it.' : 'Delete this unlisted property.'}>Delete</button>{property.is_listed && <span className="delete-hint">Unlist to delete</span>}</div></td>
      </tr>)}</tbody></table></div> : <div className="empty-state dashboard-empty"><div className="empty-icon"><HouseIcon /></div><span className="eyebrow">A HOST'S FIRST LITTLE ADVENTURE</span><h3>Your next stay starts here</h3><p>Add a clear title, the neighbourhood, a nightly price, and one bright JPG or PNG photo (up to 2 MB). You can unlist a place anytime, then edit or delete it from this page.</p><Link to="/host/properties/new" className="button button-dark">Add your first stay <ArrowRight size={16} /></Link><details className="host-first-tip"><summary>Quick tips for adding a stay</summary><p>Use a computer's file picker or tap the photo area on your phone. Photos stay within your own secure host folder. Keep the title and neighbourhood clear so guests can find your place.</p></details></div>}
    </section>
  </div>
}

function PropertyFormPage() {
  const { id } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const editing = Boolean(id)
  const [title, setTitle] = useState('')
  const [location, setLocation] = useState('')
  const [price, setPrice] = useState('')
  const [imageUrls, setImageUrls] = useState<string[]>([])
  const [isListed, setIsListed] = useState(true)
  const [imageFiles, setImageFiles] = useState<File[]>([])
  const [videoUrl, setVideoUrl] = useState<string | null>(null)
  const [videoFile, setVideoFile] = useState<File | null>(null)
  const [apartmentFeatures, setApartmentFeatures] = useState<string[]>([])
  const [apartmentAmenities, setApartmentAmenities] = useState<string[]>([])
  const [propertyAmenities, setPropertyAmenities] = useState<string[]>([])
  const [propertyRules, setPropertyRules] = useState<string[]>([])
  const [bedrooms, setBedrooms] = useState(1)
  const [beds, setBeds] = useState(1)
  const [bathrooms, setBathrooms] = useState(1)
  const [maxGuests, setMaxGuests] = useState(2)
  const [apartmentFeatureOptions, setApartmentFeatureOptions] = useState(DEFAULT_APARTMENT_FEATURES)
  const [apartmentAmenityOptions, setApartmentAmenityOptions] = useState(DEFAULT_APARTMENT_AMENITIES)
  const [propertyAmenityOptions, setPropertyAmenityOptions] = useState(DEFAULT_PROPERTY_AMENITIES)
  const [propertyRuleOptions, setPropertyRuleOptions] = useState(DEFAULT_PROPERTY_RULES)
  const [loading, setLoading] = useState(editing)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const imageFilePreviewUrls = useMemo(() => imageFiles.map(file => URL.createObjectURL(file)), [imageFiles])
  const videoPreviewUrl = useMemo(() => videoFile ? URL.createObjectURL(videoFile) : videoUrl, [videoFile, videoUrl])

  useEffect(() => {
    if (!id) return
    void getProperty(id).then(property => {
      const currentImages = property.image_urls?.length ? property.image_urls : property.image_url ? [property.image_url] : []
      setTitle(property.title); setLocation(property.location); setPrice(String(property.price_per_night)); setImageUrls(currentImages); setVideoUrl(property.video_url); setIsListed(property.is_listed)
      setApartmentFeatures(property.apartment_features ?? []); setApartmentAmenities(property.apartment_amenities ?? []); setPropertyAmenities(property.property_amenities ?? []); setPropertyRules(property.property_rules ?? [])
      setBedrooms(property.bedrooms ?? 1); setBeds(property.beds ?? 1); setBathrooms(property.bathrooms ?? 1); setMaxGuests(property.max_guests ?? 2)
      setApartmentFeatureOptions(current => [...new Set([...current, ...(property.apartment_features ?? [])])])
      setApartmentAmenityOptions(current => [...new Set([...current, ...(property.apartment_amenities ?? [])])])
      setPropertyAmenityOptions(current => [...new Set([...current, ...(property.property_amenities ?? [])])])
      setPropertyRuleOptions(current => [...new Set([...current, ...(property.property_rules ?? [])])])
      if (property.host_id !== user?.id) setError('You can only edit your own stays.')
    }).catch(e => setError(getErrorMessage(e))).finally(() => setLoading(false))
  }, [id, user?.id])

  useEffect(() => {
    return () => imageFilePreviewUrls.forEach(URL.revokeObjectURL)
  }, [imageFilePreviewUrls])

  useEffect(() => {
    if (!videoFile || !videoPreviewUrl) return
    return () => URL.revokeObjectURL(videoPreviewUrl)
  }, [videoFile, videoPreviewUrl])

  async function submit(event: FormEvent) {
    event.preventDefault()
    setError('')
    const numericPrice = Number(price)
    if (!title.trim() || !location.trim()) { setError('Title and location are required.'); return }
    if (!Number.isFinite(numericPrice) || numericPrice <= 0) { setError('Nightly price must be greater than zero.'); return }
    if (imageUrls.length + imageFiles.length === 0) { setError('Add at least one JPG or PNG photo (up to 2 MB) for your stay.'); return }
    if (imageUrls.length + imageFiles.length > 50) { setError('Add no more than 50 property photos.'); return }
    for (const file of imageFiles) {
      const imageError = validatePropertyImage(file)
      if (imageError) { setError(imageError); return }
    }
    if (videoFile) {
      const videoError = validatePropertyVideo(videoFile)
      if (videoError) { setError(videoError); return }
    }
    setBusy(true)
    try {
      const uploadedImages = await Promise.all(imageFiles.map(file => uploadPropertyImage(file, user!.id)))
      const finalImages = [...imageUrls, ...uploadedImages]
      const uploadedVideo = videoFile ? await uploadPropertyVideo(videoFile, user!.id) : videoUrl
      await saveProperty({
        title: title.trim(),
        location: location.trim(),
        price_per_night: numericPrice,
        image_url: finalImages[0],
        image_urls: finalImages,
        video_url: uploadedVideo,
        apartment_features: apartmentFeatures,
        apartment_amenities: apartmentAmenities,
        property_amenities: propertyAmenities,
        property_rules: propertyRules,
        bedrooms,
        beds,
        bathrooms,
        max_guests: maxGuests,
        is_listed: isListed,
      }, id)
      navigate('/host')
    } catch (e) { setError(getErrorMessage(e)) }
    finally { setBusy(false) }
  }

  function chooseImages(files: FileList | File[] | undefined) {
    if (!files?.length) return
    const newFiles = Array.from(files)
    if (imageUrls.length + imageFiles.length + newFiles.length > 50) {
      setError('Add no more than 50 property photos.')
      return
    }
    for (const file of newFiles) {
      const imageError = validatePropertyImage(file)
      if (imageError) { setError(imageError); return }
    }
    setError('')
    setImageFiles(current => [...current, ...newFiles])
  }

  function chooseVideo(file: File | undefined) {
    if (!file) return
    const videoError = validatePropertyVideo(file)
    if (videoError) { setError(videoError); return }
    setError('')
    setVideoFile(file)
  }

  if (loading) return <div className="page-wrap"><Loading label="Opening your listing…" /></div>
  return <div className="page-wrap editor-page">
    <Link to="/host" className="back-link"><ArrowLeft size={16} /> Host dashboard</Link>
    <div className="editor-layout">
      <div className="editor-copy"><span className="eyebrow">THE DETAILS MAKE IT</span><h1>{editing ? <>Make it<br /><em>yours.</em></> : <>A little place<br />to call <em>yours.</em></>}</h1><p>Every lovely stay starts with a few good details. Tell guests what makes yours special.</p><div className="editor-story"><span className="eyebrow">FROM YOUR PLACE TO THEIR NEXT STORY</span><ol><li><span>01</span><div><strong>Give it a name</strong><small>Tell guests which stay they’ll remember.</small></div></li><li><span>02</span><div><strong>Set the scene</strong><small>Add your neighbourhood and nightly rate.</small></div></li><li><span>03</span><div><strong>Open the door</strong><small>Share a bright JPG or PNG up to 2 MB.</small></div></li></ol></div><div className="editor-tip"><BrandGlyph size={18} /><span>Guests can discover your story as soon as your listing is live.</span></div></div>
      <form className="editor-card" onSubmit={submit}>
        <div className="editor-card-heading"><span className="eyebrow">{editing ? 'TUNE YOUR LISTING' : 'YOUR NEW LISTING'}</span><h2>{editing ? 'Edit your stay' : 'Add a stay'}</h2><p>Fill in the essentials. You can update these anytime.</p></div>
        {error && <Notice>{error}</Notice>}
        <label className="form-field"><span>PROPERTY TITLE</span><input required maxLength={120} value={title} onChange={e => setTitle(e.target.value)} placeholder="e.g. The Sunday House" aria-describedby="property-title-tip" /><small id="property-title-tip" className="field-tip">Give guests a memorable name for your place.</small></label>
        <label className="form-field"><span>LOCATION</span><div className="input-with-icon"><MapPin size={16} /><input required maxLength={160} value={location} onChange={e => setLocation(e.target.value)} placeholder="City, neighbourhood or area" aria-describedby="property-location-tip" /></div><small id="property-location-tip" className="field-tip">A neighbourhood or city helps guests find your listing.</small></label>
        <label className="form-field"><span>PRICE PER NIGHT (₦)</span><div className="input-with-icon price-edit-icon"><span>₦</span><input type="number" min="1" step="0.01" required value={price} onChange={e => setPrice(e.target.value)} placeholder="0.00" /></div><small className="field-tip">Set your nightly rate. The guest's total is calculated from their dates.</small></label>
        <section className="capacity-editor" aria-label="Stay capacity">
          <div className="capacity-editor-heading"><Building2 size={17} /><strong>Stay capacity</strong><small>Tap + or − to set the details guests need.</small></div>
          <CapacityCounter label="Bedrooms" icon={BedDouble} value={bedrooms} setValue={setBedrooms} min={0} />
          <CapacityCounter label="Beds" icon={BedDouble} value={beds} setValue={setBeds} min={0} />
          <CapacityCounter label="Bathrooms" icon={Bath} value={bathrooms} setValue={setBathrooms} min={0} />
          <CapacityCounter label="Maximum guests" icon={Users} value={maxGuests} setValue={setMaxGuests} min={1} />
        </section>
        <PropertyDetailEditor title="Apartment features" values={apartmentFeatures} setValues={setApartmentFeatures} options={apartmentFeatureOptions} setOptions={setApartmentFeatureOptions} />
        <PropertyDetailEditor title="Apartment amenities" values={apartmentAmenities} setValues={setApartmentAmenities} options={apartmentAmenityOptions} setOptions={setApartmentAmenityOptions} />
        <PropertyDetailEditor title="Property amenities" values={propertyAmenities} setValues={setPropertyAmenities} options={propertyAmenityOptions} setOptions={setPropertyAmenityOptions} />
        <PropertyDetailEditor title="Property rules" values={propertyRules} setValues={setPropertyRules} options={propertyRuleOptions} setOptions={setPropertyRuleOptions} />
        <div className="media-field"><span className="form-field"><span>PROPERTY PHOTOS</span></span><div className="media-thumbnails">{imageUrls.map((url, index) => <div className="media-thumbnail" key={url}><img src={url} alt={`Property photo ${index + 1}`} /><button type="button" onClick={() => setImageUrls(current => current.filter((_, itemIndex) => itemIndex !== index))} aria-label={`Remove property photo ${index + 1}`}><X size={14} /></button></div>)}{imageFilePreviewUrls.map((url, index) => <div className="media-thumbnail" key={`${imageFiles[index].name}-${index}`}><img src={url} alt={`Selected property photo ${index + 1}`} /><button type="button" onClick={() => setImageFiles(current => current.filter((_, itemIndex) => itemIndex !== index))} aria-label={`Remove selected photo ${index + 1}`}><X size={14} /></button></div>)}</div><label className="upload-zone media-upload-zone" onDragOver={event => event.preventDefault()} onDrop={event => { event.preventDefault(); chooseImages(event.dataTransfer.files) }}><span className="upload-icon"><Upload size={19} /></span><strong>Add property photos</strong><span>Choose or drop up to 50 JPG/PNG images · 2 MB each</span><input type="file" accept="image/jpeg,image/png" multiple onChange={e => { chooseImages(e.target.files ?? undefined); e.currentTarget.value = '' }} /></label></div>
        <div className="media-field"><span className="field-caption">PROPERTY VIDEO (OPTIONAL)</span>{videoPreviewUrl && <video className="editor-video-preview" controls preload="metadata" playsInline src={videoPreviewUrl} />}<div className="video-actions"><label className="button button-outline button-small">{videoFile || videoUrl ? 'Change video' : 'Add a video'}<input type="file" accept="video/mp4,video/webm" onChange={e => { chooseVideo(e.target.files?.[0]); e.currentTarget.value = '' }} /></label>{(videoFile || videoUrl) && <button className="text-button delete-action" type="button" onClick={() => { setVideoFile(null); setVideoUrl(null) }}>Remove video</button>}</div><small className="field-tip">MP4 or WebM · up to 50 MB</small></div>
        <label className="checkbox-row"><input type="checkbox" checked={isListed} onChange={e => setIsListed(e.target.checked)} /><span><strong>Show this stay in search</strong><small>Guests can discover and book your listing.</small></span><ChevronDown size={16} /></label>
        <button className="button button-dark button-full" disabled={busy}>{busy ? 'Saving your stay…' : editing ? 'Save changes' : 'Publish your stay'} <ArrowRight size={17} /></button>
      </form>
    </div>
  </div>
}

function AccountPage() {
  const { user, role, configured } = useAuth()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [mode, setMode] = useState<'signin' | 'signup'>(searchParams.get('mode') === 'signup' ? 'signup' : 'signin')
  const [selectedRole, setSelectedRole] = useState<UserRole>(searchParams.get('role') === 'host' ? 'host' : 'guest')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [bookings, setBookings] = useState<Booking[]>([])
  const [loadingBookings, setLoadingBookings] = useState(false)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<{ text: string; kind: 'success' | 'error' } | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editCheckIn, setEditCheckIn] = useState('')
  const [editCheckOut, setEditCheckOut] = useState('')
  const today = bookingTodayUtc()

  async function loadBookings() {
    if (!user || !role) return
    setLoadingBookings(true)
    try { setBookings(await getBookings()) }
    catch (e) { setNotice({ text: getErrorMessage(e), kind: 'error' }) }
    finally { setLoadingBookings(false) }
  }

  useEffect(() => { void loadBookings() }, [user?.id, role])

  async function authenticate(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setNotice(null)
    try {
      if (mode === 'signup') {
        const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { full_name: name.trim(), role: selectedRole } } })
        if (error) throw error
        if (!data.session) setNotice({ text: 'Your account is ready. Check your email to confirm your address, then sign in.', kind: 'success' })
        else navigate(selectedRole === 'host' ? '/host' : '/account')
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) throw error
      }
    } catch (e) { setNotice({ text: getErrorMessage(e), kind: 'error' }) }
    finally { setBusy(false) }
  }

  async function changeDates(booking: Booking) {
    const dateError = validateBookingDates(editCheckIn, editCheckOut, today)
    if (!user || dateError) {
      setNotice({ text: dateError ?? 'Sign in again before changing your booking dates.', kind: 'error' })
      return
    }
    try { await updateBookingDates(booking.id, editCheckIn, editCheckOut); setEditingId(null); setNotice({ text: 'Your dates have been updated.', kind: 'success' }); await loadBookings() }
    catch (e) { setNotice({ text: getErrorMessage(e), kind: 'error' }) }
  }

  async function cancel(booking: Booking) {
    if (!user || !window.confirm(`Cancel your stay at ${booking.property?.title ?? 'this property'}?`)) return
    try { await cancelBooking(booking.id); setNotice({ text: 'Your booking has been cancelled.', kind: 'success' }); await loadBookings() }
    catch (e) { setNotice({ text: getErrorMessage(e), kind: 'error' }) }
  }

  if (user && role) return <div className="page-wrap bookings-page">
    <div className="dashboard-hero account-hero"><div><span className="eyebrow">{role === 'host' ? 'THE PEOPLE YOU WELCOME' : 'THE GOOD DAYS AHEAD'}</span><h1>{role === 'host' ? 'Guest bookings' : 'My bookings'}</h1><p>{role === 'host' ? 'See who’s coming to your stays.' : 'All your little getaways, in one place.'}</p></div><Link to={role === 'host' ? '/host' : '/'} className="button button-outline">{role === 'host' ? 'Your dashboard' : 'Find another stay'} <ArrowUpRight size={16} /></Link></div>
    {notice && <Notice kind={notice.kind} onClose={() => setNotice(null)}>{notice.text}</Notice>}
    {loadingBookings ? <Loading label="Gathering your bookings…" /> : bookings.length ? <div className="booking-list">{bookings.map(booking => <article className="booking-row" key={booking.id}>
      <div className="booking-property-thumb">{booking.property?.image_url ? <img src={booking.property.image_url} alt="" /> : <div className="photo-placeholder"><span>tk</span></div>}</div>
      <div className="booking-details"><span className={`status-pill ${booking.status === 'Active' ? 'status-live' : 'status-paused'}`}><span />{booking.status}</span><h3>{booking.property?.title ?? 'A lovely stay'}</h3><span className="muted-line"><MapPin size={13} /> {booking.property?.location}</span>{role === 'host' && <span className="guest-name"><Users size={13} /> Guest: {booking.guest_name}</span>}<span className="booking-guest-summary"><Users size={13} /> {booking.adults} {booking.adults === 1 ? 'adult' : 'adults'}{booking.children > 0 && ` · ${booking.children} ${booking.children === 1 ? 'child' : 'children'}`}{booking.infants > 0 && ` · ${booking.infants} ${booking.infants === 1 ? 'infant' : 'infants'}`}{booking.pets > 0 && ` · ${booking.pets} ${booking.pets === 1 ? 'pet' : 'pets'}`}</span></div>
      <div className="booking-dates"><span>CHECK IN <strong>{formatBookingDate(booking.check_in)}</strong></span><span>CHECK OUT <strong>{formatBookingDate(booking.check_out)}</strong></span></div>
      <div className="booking-total"><span>TOTAL</span><strong>{formatPrice(booking.total_price)}</strong></div>
      {role === 'guest' && booking.status === 'Active' && <div className="booking-actions">{editingId === booking.id ? <div className="inline-date-edit"><input aria-label="New check-in" type="date" min={today} value={editCheckIn} onChange={e => setEditCheckIn(e.target.value)} /><input aria-label="New check-out" type="date" min={editCheckIn || today} value={editCheckOut} onChange={e => setEditCheckOut(e.target.value)} /><button className="button button-dark button-small" onClick={() => void changeDates(booking)}>Save</button><button className="text-button" onClick={() => setEditingId(null)}>Cancel</button></div> : <><button className="button button-outline button-small" onClick={() => { setEditingId(booking.id); setEditCheckIn(booking.check_in); setEditCheckOut(booking.check_out) }}>Change dates</button><button className="text-button delete-action" onClick={() => void cancel(booking)}>Cancel booking</button></>}</div>}
    </article>)}    </div> : <div className="empty-state bookings-empty"><div className="empty-icon"><CalendarDays size={22} /></div><span className="eyebrow">{role === 'host' ? 'THE GUEST BOOK IS OPEN' : 'YOUR NEXT STORY STARTS HERE'}</span><h3>{role === 'host' ? 'No bookings just yet' : 'Your next getaway is waiting'}</h3><p>{role === 'host' ? 'Keep your places listed so guests can discover them. New reservations for your own properties will appear here.' : 'Search for a place, choose your dates, and see your full nightly total before you book. After booking, come back here to change dates or cancel.'}</p>{role === 'guest' && <><Link to="/#stays" className="button button-dark">Explore stays <ArrowRight size={16} /></Link><details className="host-first-tip"><summary>What happens after I book?</summary><p>Your reservation shows up here right away. Choose “Change dates” to pick a different available stay, or “Cancel booking” if your plans change. Overlapping dates are automatically refused.</p></details></>}</div>}
  </div>

  return <div className="page-wrap auth-page">
    <section className="auth-story"><div className="auth-story-mark"><BrandLockup inverse /></div><div className="auth-story-copy"><span className="eyebrow"><BrandGlyph size={15} /> GOOD TO HAVE YOU</span><h1>Come on in.<br /><em>Stay awhile.</em></h1><p>For finding a little place to land, or sharing one of your own.</p></div><div className="auth-story-bottom"><span>THOUGHTFUL STAYS, WHEREVER YOU’RE HEADED.</span><span><BrandGlyph size={24} inverse /></span></div></section>
    <section className="auth-main"><form className="auth-card" onSubmit={authenticate}>
      <div className="auth-tabs"><button type="button" className={mode === 'signin' ? 'is-selected' : ''} onClick={() => { setMode('signin'); setNotice(null) }}>Sign in</button><button type="button" className={mode === 'signup' ? 'is-selected' : ''} onClick={() => { setMode('signup'); setNotice(null) }}>Create account</button></div>
      <div className="auth-heading"><span className="eyebrow">{mode === 'signin' ? 'YOUR LITTLE CORNER OF THE WORLD' : 'LET THE GOOD DAYS BEGIN'}</span><h2>{mode === 'signin' ? 'Welcome back.' : 'Let’s get to know you.'}</h2><p>{mode === 'signin' ? 'Pick up right where you left off.' : 'A couple of details and you’re in.'}</p></div>
      {!configured && <Notice>Connect your Supabase project to enable accounts. Copy <code>.env.example</code> to <code>.env</code>, add your Supabase URL and anon key, then run <code>supabase/schema.sql</code> in the Supabase SQL Editor.</Notice>}
      {notice && <Notice kind={notice.kind} onClose={() => setNotice(null)}>{notice.text}</Notice>}
      {mode === 'signup' && <>
        <label className="form-field"><span>YOUR NAME</span><input required value={name} onChange={e => setName(e.target.value)} placeholder="What should we call you?" maxLength={100} /><small className="field-tip">First, choose whether you're here to find a stay or share your place.</small></label>
        <fieldset className="role-picker"><legend className="field-caption">I’M HERE TO…</legend><div><button type="button" className={selectedRole === 'guest' ? 'role-option selected' : 'role-option'} aria-pressed={selectedRole === 'guest'} onClick={() => setSelectedRole('guest')}><span className="role-option-icon">⌂</span><span><strong>Find a stay</strong><small>I'm a guest</small></span>{selectedRole === 'guest' && <Check size={16} />}</button><button type="button" className={selectedRole === 'host' ? 'role-option selected' : 'role-option'} aria-pressed={selectedRole === 'host'} onClick={() => setSelectedRole('host')}><span className="role-option-icon"><BrandGlyph size={19} /></span><span><strong>Share my place</strong><small>I'm a host</small></span>{selectedRole === 'host' && <Check size={16} />}</button></div></fieldset>
      </>}
      <label className="form-field"><span>EMAIL ADDRESS</span><input required type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" /></label>
      <label className="form-field"><span>PASSWORD</span><input required type="password" autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} minLength={8} value={password} onChange={e => setPassword(e.target.value)} placeholder={mode === 'signup' ? 'At least 8 characters' : 'Your password'} /></label>
      <button className="button button-dark button-full auth-submit" disabled={busy || !configured}>{busy ? 'One moment…' : mode === 'signin' ? 'Sign in' : 'Create my account'} <ArrowRight size={17} /></button>
      <p className="auth-smallprint">By continuing, you agree to keep things kind and make yourself at home.</p>
    </form></section>
  </div>
}

function NotFound() {
  return <div className="page-wrap empty-state"><span className="eyebrow">A LITTLE DETOUR</span><h2>We can’t find that place.</h2><p>It might have moved. Let’s find you somewhere lovely.</p><Link to="/#stays" className="button button-dark">Back to stays <ArrowRight size={16} /></Link></div>
}

export default function App() {
  return <Layout><Routes>
    <Route path="/" element={<CatalogPage />} />
    <Route path="/properties/:id" element={<PropertyPage />} />
    <Route path="/host" element={<RequireRole role="host"><HostPage /></RequireRole>} />
    <Route path="/host/properties/new" element={<RequireRole role="host"><PropertyFormPage /></RequireRole>} />
    <Route path="/host/properties/:id/edit" element={<RequireRole role="host"><PropertyFormPage /></RequireRole>} />
    <Route path="/account" element={<AccountPage />} />
    <Route path="*" element={<NotFound />} />
  </Routes></Layout>
}
