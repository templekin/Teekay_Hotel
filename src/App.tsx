import { useEffect, useMemo, useRef, useState, type Dispatch, type FormEvent, type ReactNode, type SetStateAction, type TouchEvent as ReactTouchEvent } from 'react'
import { Link, Navigate, Route, Routes, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { AirVent, AlertTriangle, ArrowLeft, ArrowRight, ArrowUpRight, Baby, Bath, BedDouble, Building2, CalendarDays, Car, Check, ChevronDown, Cigarette, ClipboardList, Clock3, Coffee, CookingPot, Dumbbell, DoorOpen, Eye, EyeOff, Heart, Home, MapPin, Microwave, Minus, Pause, PawPrint, Pencil, Play, Plus, Refrigerator, Search, ShieldCheck, SlidersHorizontal, Sun, TreePine, Tv, Upload, UserRound, Users, WashingMachine, Waves, Wifi, type LucideIcon, X } from 'lucide-react'
import { Layout } from './components/Layout'
import { BrandGlyph } from './components/BrandGlyph'
import { BrandLockup } from './components/BrandLockup'
import { useAuth } from './lib/auth'
import { cancelBooking, checkPropertyAvailability, createBooking, decideBooking, getBookings, getProperty, hostProperties, listProperties, removeProperty, saveProperty, updateBookingDates, uploadPropertyImage, uploadPropertyVideo } from './lib/data'
import { formatPrice, getErrorMessage, type Booking, type Property, type UserRole } from './lib/types'
import { bookingTodayUtc, calculateTotal, formatBookingDate, nightsBetween, validateBookingDates, validatePropertyImage, validatePropertyVideo } from './lib/bookingRules'
import { supabase } from './lib/supabase'

function Notice({ children, kind = 'error', onClose }: { children: ReactNode; kind?: 'error' | 'success'; onClose?: () => void }) {
  return <div className={`notice notice-${kind}`} role={kind === 'error' ? 'alert' : 'status'}>{kind === 'success' ? <Check size={17} /> : <span className="notice-dot" />}<span>{children}</span>{onClose && <button className="notice-close" aria-label="Dismiss" onClick={onClose}><X size={15} /></button>}</div>
}

function ConfirmationDialog({ title, message, confirmLabel, cancelLabel = 'Go back', busy = false, onCancel, onConfirm }: { title: string; message: string; confirmLabel: string; cancelLabel?: string; busy?: boolean; onCancel: () => void; onConfirm: () => void }) {
  useEffect(() => {
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape' && !busy) onCancel()
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [busy, onCancel])

  return <div className="app-dialog-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget && !busy) onCancel() }}>
    <section className="app-confirm-dialog" role="alertdialog" aria-modal="true" aria-labelledby="app-confirm-title" aria-describedby="app-confirm-message">
      <span className="app-confirm-icon"><AlertTriangle size={20} /></span>
      <h2 id="app-confirm-title">{title}</h2>
      <p id="app-confirm-message">{message}</p>
      <div className="app-confirm-actions"><button type="button" className="button button-outline" onClick={onCancel} disabled={busy} autoFocus>{cancelLabel}</button><button type="button" className="button button-danger" onClick={onConfirm} disabled={busy}>{busy ? 'Please wait…' : confirmLabel}</button></div>
    </section>
  </div>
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
  return Home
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
    : title === 'Apartment amenities' ? Wifi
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
          <article><span className="journey-step-number">03</span><div><h3>Come on in</h3><p>New here? Create an account and choose “Find a stay.” Send a booking request, then follow the owner’s decision in My bookings.</p></div></article>
        </div>
        <details className="journey-tip"><summary>Little tips to make searching easier</summary><p>On a phone, tap each date field to open your calendar. On a computer, you can type the dates or use the calendar button. If a date range is taken, try moving check-in or check-out by a night.</p></details>
      </section>
      <section className="host-cta"><div><span className="eyebrow">A PLACE OF YOUR OWN</span><h2>Have a lovely place to share?</h2><p>Welcome guests, make memories, and earn on your own terms.</p></div><Link className="button button-dark" to="/account?mode=signup&role=host">Become a host <ArrowUpRight size={17} /></Link></section>
    </div>
  )
}

function BookingPage() {
  const [params, setParams] = useSearchParams()
  const [destination, setDestination] = useState(params.get('destination') ?? '')
  const [checkIn, setCheckIn] = useState(params.get('check_in') ?? '')
  const [checkOut, setCheckOut] = useState(params.get('check_out') ?? '')
  const [adults, setAdults] = useState(Math.max(1, Number(params.get('adults')) || 1))
  const [children, setChildren] = useState(Math.max(0, Number(params.get('children')) || 0))
  const [budget, setBudget] = useState(params.get('max_price') ?? '')
  const [properties, setProperties] = useState<Property[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const today = bookingTodayUtc()

  async function searchStays(values: { destination: string; checkIn: string; checkOut: string; adults: number; children: number; budget: string }, updateUrl: boolean) {
    setLoading(true)
    setError('')
    try {
      if (!Number.isInteger(values.adults) || values.adults < 1 || !Number.isInteger(values.children) || values.children < 0 || values.adults + values.children > 20) {
        throw new Error('Choose a valid group size of up to 20 guests.')
      }
      if (values.checkIn || values.checkOut) {
        if (!values.checkIn || !values.checkOut) throw new Error('Choose both check-in and check-out dates.')
        const dateError = validateBookingDates(values.checkIn, values.checkOut, today)
        if (dateError) throw new Error(dateError)
      }
      const maxPrice = values.budget.trim() ? Number(values.budget) : null
      if (maxPrice !== null && (!Number.isFinite(maxPrice) || maxPrice <= 0)) throw new Error('Maximum nightly budget must be greater than zero.')
      const results = await listProperties(values.destination.trim(), maxPrice)
      setProperties(results.filter(property => (property.max_guests ?? 2) >= values.adults + values.children))
      if (updateUrl) {
        const next = new URLSearchParams()
        if (values.destination.trim()) next.set('destination', values.destination.trim())
        if (values.checkIn) next.set('check_in', values.checkIn)
        if (values.checkOut) next.set('check_out', values.checkOut)
        next.set('adults', String(values.adults))
        if (values.children) next.set('children', String(values.children))
        if (values.budget.trim()) next.set('max_price', values.budget.trim())
        setParams(next)
      }
    } catch (reason) {
      setError(getErrorMessage(reason))
      setProperties([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void searchStays({ destination, checkIn, checkOut, adults, children, budget }, false)
  }, [])

  function search(event: FormEvent) {
    event.preventDefault()
    void searchStays({ destination, checkIn, checkOut, adults, children, budget }, true)
  }

  const bookingQuery = params.toString()
  return <div className="page-wrap booking-page">
    <section className="booking-hero">
      <div className="booking-hero-orbit booking-hero-orbit-one" />
      <div className="booking-hero-orbit booking-hero-orbit-two" />
      <div className="booking-hero-copy"><span className="eyebrow"><MapPin size={14} /> YOUR NEXT STAY, IN SYNC</span><h1>Find a stay<br />that <em>fits.</em></h1><p>Thoughtful places. Your dates. A better way to get there.</p><div className="booking-hero-proof"><span><Check size={14} /> Carefully listed stays</span><span><ShieldCheck size={14} /> Secure booking</span></div></div>
      <div className="booking-hero-art" aria-hidden="true"><div className="booking-art-window"><span /><span /><span /><div className="booking-art-sun" /><div className="booking-art-horizon" /></div><div className="booking-art-caption"><span>YOUR SPACE TO RESET</span><strong>Somewhere<br />good starts here.</strong></div><div className="booking-art-chip"><BedDouble size={14} /> STAY A LITTLE DIFFERENT</div></div>
    </section>
    <section className="booking-search-shell" aria-label="Search for a stay">
      <div className="booking-search-heading"><div><span className="eyebrow">MAKE IT YOURS</span><h2>Where are you headed?</h2></div><span className="booking-search-step"><span>01</span> PLAN YOUR STAY</span></div>
      <form className="booking-search-form" onSubmit={search}>
        <label className="booking-search-field booking-destination-field"><MapPin size={19} /><span><span className="field-caption">DESTINATION</span><input value={destination} onChange={event => setDestination(event.target.value)} placeholder="City, neighbourhood, or area" /></span></label>
        <label className="booking-search-field"><CalendarDays size={18} /><span><span className="field-caption">CHECK IN</span><input aria-label="Booking search check-in date" type="date" min={today} value={checkIn} onChange={event => { setCheckIn(event.target.value); if (checkOut && checkOut <= event.target.value) setCheckOut('') }} /></span></label>
        <label className="booking-search-field"><CalendarDays size={18} /><span><span className="field-caption">CHECK OUT</span><input aria-label="Booking search check-out date" type="date" min={checkIn || today} value={checkOut} onChange={event => setCheckOut(event.target.value)} /></span></label>
        <label className="booking-search-field"><Users size={18} /><span><span className="field-caption">ADULTS</span><input aria-label="Number of adults" type="number" min="1" max="20" value={adults} onChange={event => setAdults(Number(event.target.value))} /></span></label>
        <label className="booking-search-field"><Baby size={18} /><span><span className="field-caption">CHILDREN</span><input aria-label="Number of children" type="number" min="0" max="19" value={children} onChange={event => setChildren(Number(event.target.value))} /></span></label>
        <label className="booking-search-field booking-budget-field"><SlidersHorizontal size={18} /><span><span className="field-caption">MAX PER NIGHT</span><span className="booking-budget-input"><span>₦</span><input aria-label="Maximum price per night" type="number" min="1" step="1" value={budget} onChange={event => setBudget(event.target.value)} placeholder="Any budget" /></span></span></label>
        <button className="button button-dark booking-submit" type="submit"><Search size={17} /> Find my stay <ArrowRight size={16} /></button>
      </form>
      <p className="booking-search-note"><ShieldCheck size={14} /> Your dates are carried into booking. Availability is confirmed when you place your reservation.</p>
    </section>
    <section className="booking-results" aria-labelledby="booking-results-heading">
      <div className="booking-results-heading"><div><span className="eyebrow">THE GOOD PLACES</span><h2 id="booking-results-heading">{destination.trim() ? `Stays around ${destination.trim()}` : 'Explore all stays'}</h2><p>Spaces picked for the way you want to travel.</p></div><span className="booking-results-count">{properties.length} {properties.length === 1 ? 'stay' : 'stays'} for {adults + children}</span></div>
      {error && <Notice>{error}</Notice>}
      {loading ? <Loading label="Finding your next stay…" /> : properties.length ? <div className="property-grid booking-property-grid">{properties.map(property => <PropertyCard key={property.id} property={property} to={`/properties/${property.id}${bookingQuery ? `?${bookingQuery}` : ''}`} bookingAction />)}</div> : !error ? <div className="empty-state booking-empty"><div className="empty-icon"><Search size={23} /></div><h3>No matching stays just yet</h3><p>Try a nearby area, adjust your budget, or choose a smaller group.</p><button className="button button-quiet" onClick={() => { setDestination(''); setCheckIn(''); setCheckOut(''); setAdults(1); setChildren(0); setBudget(''); void searchStays({ destination: '', checkIn: '', checkOut: '', adults: 1, children: 0, budget: '' }, true) }}>Reset search <X size={15} /></button></div> : null}
    </section>
  </div>
}

function PropertyCard({ property, recommendation = false, bookingAction = false, to }: { property: Property; recommendation?: boolean; bookingAction?: boolean; to?: string }) {
  return <Link to={to ?? `/properties/${property.id}`} className={`property-card${recommendation ? ' property-card-recommendation' : ''}${bookingAction ? ' property-card-booking' : ''}`}>
    <div className="property-photo">{property.image_url ? <img src={property.image_url} alt={property.title} /> : <div className="photo-placeholder"><span>tk</span></div>}<span className="photo-badge">A LITTLE GETAWAY</span><span className="photo-arrow"><ArrowUpRight size={17} /></span></div>
    <div className="property-card-info"><div><h3>{property.title}</h3><span><MapPin size={13} /> {property.location}</span></div>{(recommendation || bookingAction) ? <div className="recommendation-card-meta"><span><BedDouble size={13} /> {property.bedrooms ?? 1} {(property.bedrooms ?? 1) === 1 ? 'bedroom' : 'bedrooms'}</span><span><Users size={13} /> Up to {property.max_guests ?? 2}</span></div> : null}<p className="card-price"><strong>{formatPrice(property.price_per_night)}</strong><span> / night</span></p>{bookingAction && <span className="card-booking-action">Explore stay <ArrowRight size={14} /></span>}</div>
  </Link>
}

function PropertyPage() {
  const { id = '' } = useParams()
  const [bookingParams] = useSearchParams()
  const { user, role } = useAuth()
  const [property, setProperty] = useState<Property | null>(null)
  const [similarProperties, setSimilarProperties] = useState<Property[]>([])
  const [similarLoading, setSimilarLoading] = useState(false)
  const [similarError, setSimilarError] = useState('')
  const [selectedImage, setSelectedImage] = useState(0)
  const [galleryOpen, setGalleryOpen] = useState(false)
  const [carouselPaused, setCarouselPaused] = useState(false)
  const [carouselEngaged, setCarouselEngaged] = useState(false)
  const [reducedMotion, setReducedMotion] = useState(false)
  const touchStartX = useRef<number | null>(null)
  const [checkIn, setCheckIn] = useState(bookingParams.get('check_in') ?? '')
  const [checkOut, setCheckOut] = useState(bookingParams.get('check_out') ?? '')
  const [guestName, setGuestName] = useState(user?.user_metadata.full_name ?? '')
  const [adults, setAdults] = useState(Math.max(1, Number(bookingParams.get('adults')) || 1))
  const [children, setChildren] = useState(Math.max(0, Number(bookingParams.get('children')) || 0))
  const [infants, setInfants] = useState(0)
  const [pets, setPets] = useState(0)
  const [busy, setBusy] = useState(false)
  const [availability, setAvailability] = useState<'idle' | 'checking' | 'available' | 'unavailable' | 'error'>('idle')
  const [availabilityError, setAvailabilityError] = useState('')
  const [availabilityRetry, setAvailabilityRetry] = useState(0)
  const [bookingReviewOpen, setBookingReviewOpen] = useState(false)
  const [bookingReviewError, setBookingReviewError] = useState('')
  const [loading, setLoading] = useState(true)
  const [notice, setNotice] = useState<{ text: string; kind: 'success' | 'error' } | null>(null)
  const today = bookingTodayUtc()
  const propertyImages = property?.image_urls?.length ? property.image_urls : property?.image_url ? [property.image_url] : []

  useEffect(() => {
    setLoading(true)
    setProperty(null)
    setSelectedImage(0)
    setGalleryOpen(false)
    setCheckIn(bookingParams.get('check_in') ?? '')
    setCheckOut(bookingParams.get('check_out') ?? '')
    setAdults(Math.max(1, Number(bookingParams.get('adults')) || 1))
    setChildren(Math.max(0, Number(bookingParams.get('children')) || 0))
    void getProperty(id).then(setProperty).catch(e => setNotice({ text: getErrorMessage(e), kind: 'error' })).finally(() => setLoading(false))
  }, [id, bookingParams])

  useEffect(() => {
    let active = true
    if (!property || !checkIn || !checkOut || validateBookingDates(checkIn, checkOut, today)) {
      setAvailability('idle')
      setAvailabilityError('')
      return () => { active = false }
    }

    setAvailability('checking')
    setAvailabilityError('')
    const timer = window.setTimeout(() => {
      void checkPropertyAvailability(property.id, checkIn, checkOut)
        .then(result => { if (active) setAvailability(result.available ? 'available' : 'unavailable') })
        .catch(error => {
          if (!active) return
          setAvailability('error')
          setAvailabilityError(getErrorMessage(error))
        })
    }, 250)
    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [availabilityRetry, checkIn, checkOut, property?.id, today])

  useEffect(() => {
    if (!galleryOpen) return
    function handleGalleryKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setGalleryOpen(false)
      if (event.key === 'ArrowLeft') setSelectedImage(current => (current - 1 + propertyImages.length) % propertyImages.length)
      if (event.key === 'ArrowRight') setSelectedImage(current => (current + 1) % propertyImages.length)
    }
    window.addEventListener('keydown', handleGalleryKey)
    return () => window.removeEventListener('keydown', handleGalleryKey)
  }, [galleryOpen, property?.id, propertyImages.length])

  useEffect(() => {
    if (!bookingReviewOpen || busy) return
    function closeReviewOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') setBookingReviewOpen(false)
    }
    window.addEventListener('keydown', closeReviewOnEscape)
    return () => window.removeEventListener('keydown', closeReviewOnEscape)
  }, [bookingReviewOpen, busy])

  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)')
    const updatePreference = () => setReducedMotion(preference.matches)
    updatePreference()
    preference.addEventListener('change', updatePreference)
    return () => preference.removeEventListener('change', updatePreference)
  }, [])

  useEffect(() => {
    if (propertyImages.length < 2 || galleryOpen || carouselPaused || carouselEngaged || reducedMotion) return
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        setSelectedImage(current => (current + 1) % propertyImages.length)
      }
    }, 5000)
    return () => window.clearInterval(timer)
  }, [carouselEngaged, carouselPaused, galleryOpen, property?.id, propertyImages.length, reducedMotion])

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
    setNotice(null)
    setBookingReviewError('')
    if (!user) {
      setNotice({ text: 'Sign in with a guest account to book this stay. We’ll return you here with your selected dates and guest counts.', kind: 'error' })
      return
    }
    if (role !== 'guest') { setNotice({ text: 'Host accounts cannot book stays. Sign in with a guest account to continue.', kind: 'error' }); return }
    if (!guestName.trim()) { setNotice({ text: 'Enter the name for your booking.', kind: 'error' }); return }
    if (!checkIn || !checkOut) { setNotice({ text: 'Choose both your check-in and check-out dates to continue.', kind: 'error' }); return }
    if (dateError) { setNotice({ text: dateError, kind: 'error' }); return }
    if (availability !== 'available') {
      setNotice({ text: availability === 'unavailable' ? 'Those dates are already booked. Please choose another stay.' : 'We’re still checking these dates. Please wait a moment and try again.', kind: 'error' })
      return
    }
    if (!property) { setNotice({ text: 'This stay is no longer available. Refresh the page and try again.', kind: 'error' }); return }
    if (adults + children > guestCapacity) {
      setNotice({ text: `This stay allows up to ${guestCapacity} guests. Infants under 2 are not included in the occupancy limit.`, kind: 'error' })
      return
    }
    setBookingReviewOpen(true)
  }

  async function confirmBooking() {
    if (!property || !user || busy) return
    setBusy(true)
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
      setBookingReviewOpen(false)
      setNotice({ text: 'Your booking request has been sent to the property owner. It will be confirmed only after they accept it.', kind: 'success' })
    } catch (e) {
      const message = getErrorMessage(e)
      if (message.includes('already booked')) setAvailability('unavailable')
      setBookingReviewError(message)
    }
    finally { setBusy(false) }
  }

  if (loading) return <div className="page-wrap"><Loading label="Opening this lovely place…" /></div>
  if (!property) return <div className="page-wrap"><Notice>{notice?.text ?? 'We couldn’t find this stay.'}</Notice><Link to="/" className="back-link"><ArrowLeft size={16} /> Back to stays</Link></div>
  const guestCapacity = property.max_guests ?? 2
  const galleryPreviewIndices = Array.from(
    { length: Math.min(4, Math.max(0, propertyImages.length - 1)) },
    (_, index) => (selectedImage + index + 1) % propertyImages.length,
  )

  function moveGallery(direction: -1 | 1) {
    setSelectedImage(current => (current + direction + propertyImages.length) % propertyImages.length)
  }

  function finishGallerySwipe(event: ReactTouchEvent<HTMLButtonElement>) {
    if (touchStartX.current === null) return
    const touch = event.changedTouches[0]
    const startX = touchStartX.current
    touchStartX.current = null
    if (!touch) return
    const distance = touch.clientX - startX
    if (Math.abs(distance) > 45) moveGallery(distance < 0 ? 1 : -1)
  }

  return <div className="page-wrap detail-page">
    <div className="detail-breadcrumbs"><Link to="/">Explore stays</Link><span>/</span><span>{property.location}</span></div>
    <section className={`property-gallery-hero property-gallery-count-${Math.min(5, Math.max(1, propertyImages.length))}`} aria-label={`${property.title} photos`} onMouseEnter={() => setCarouselEngaged(true)} onMouseLeave={() => setCarouselEngaged(false)} onFocusCapture={() => setCarouselEngaged(true)} onBlurCapture={event => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setCarouselEngaged(false) }}>
      {propertyImages.length ? <>
        <button type="button" className="property-gallery-main" onClick={() => setGalleryOpen(true)} onTouchStart={event => { touchStartX.current = event.touches[0]?.clientX ?? null }} onTouchEnd={finishGallerySwipe} aria-label={`Open photo gallery, photo ${selectedImage + 1} of ${propertyImages.length}`}>
          <img key={selectedImage} src={propertyImages[selectedImage]} alt={`${property.title} — photo ${selectedImage + 1}`} />
          <span className="gallery-photo-caption"><Building2 size={14} /> A CLOSER LOOK</span>
        </button>
        {galleryPreviewIndices.length > 0 && <div className="property-gallery-side">{galleryPreviewIndices.map(index => <button key={`${propertyImages[index]}-${index}`} type="button" onClick={() => setSelectedImage(index)} aria-label={`Show photo ${index + 1} of ${propertyImages.length}`}><img src={propertyImages[index]} alt={`${property.title} photo ${index + 1}`} /></button>)}</div>}
        {propertyImages.length > 1 && <div className="gallery-carousel-controls" aria-label="Photo carousel controls">
          <button type="button" onClick={() => moveGallery(-1)} aria-label="Show previous property photo"><ArrowLeft size={16} /></button>
          <span aria-live="polite">{String(selectedImage + 1).padStart(2, '0')} <span>/</span> {String(propertyImages.length).padStart(2, '0')}</span>
          <button type="button" onClick={() => moveGallery(1)} aria-label="Show next property photo"><ArrowRight size={16} /></button>
          {!reducedMotion && <button type="button" className="gallery-autoplay-toggle" onClick={() => setCarouselPaused(paused => !paused)} aria-label={carouselPaused ? 'Resume automatic photo rotation' : 'Pause automatic photo rotation'} aria-pressed={carouselPaused}>{carouselPaused ? <Play size={13} /> : <Pause size={13} />}</button>}
        </div>}
        <button type="button" className="gallery-view-all" onClick={() => setGalleryOpen(true)}><Building2 size={15} /> View all {propertyImages.length} {propertyImages.length === 1 ? 'photo' : 'photos'}</button>
      </> : <div className="property-gallery-empty"><div className="photo-placeholder photo-placeholder-large"><span>tk</span></div><span>Photos coming soon</span></div>}
    </section>
    <div className="detail-layout">
      <section className="detail-main">
        <div className="detail-title-row"><div><span className="eyebrow"><MapPin size={13} /> {property.location}</span><h1>{property.title}</h1><p className="detail-subtitle">A considered stay, ready for your next chapter.</p></div><span className="detail-host-tag"><span className="host-avatar">t</span> Thoughtfully hosted</span></div>
        {property.video_url && <div className="property-video"><video controls preload="metadata" playsInline src={property.video_url}>Your browser does not support video playback.</video></div>}
        <div className="detail-divider" />
        <div className="detail-description"><div><span className="eyebrow">ABOUT THIS STAY</span><h2>Room to settle in.</h2><p>Make yourself at home in this welcoming shortlet. Choose the dates that work for you, and let the good days begin.</p></div></div>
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
        ] as const).filter(([, items]) => items?.length).map(([heading, items]) => <section className="property-detail-section" key={heading}><h2><span>{heading === 'Apartment features' ? <Building2 size={17} /> : heading === 'Apartment amenities' ? <Wifi size={17} /> : heading === 'Property amenities' ? <Home size={17} /> : <ClipboardList size={17} />}</span>{heading}</h2><ul>{items.map((item, index) => { const ItemIcon = detailItemIcon(item); return <li key={`${item}-${index}`}><ItemIcon size={15} />{item}</li> })}</ul></section>)}</div>
        <div className="detail-perks"><div><CalendarDays size={18} /><span>Flexible dates</span></div><div><Users size={18} /><span>Made for good company</span></div><div><ShieldCheck size={18} /><span>Secure booking</span></div></div>
      </section>
      <aside className="booking-card"><div className="booking-card-topline"><span className="eyebrow">MAKE THIS YOURS</span><span className="booking-live-dot">READY TO BOOK</span></div><div className="booking-price"><strong>{formatPrice(property.price_per_night)}</strong><span> / night</span></div><p className="booking-card-note">A lovely stay, at a clear nightly rate.</p>
        {notice && <Notice kind={notice.kind} onClose={() => setNotice(null)}>{notice.text}</Notice>}
        {!user && notice?.kind === 'error' && <Link className="booking-view-link" to={`/account?returnTo=${encodeURIComponent(`/properties/${encodeURIComponent(id)}?${new URLSearchParams({ check_in: checkIn, check_out: checkOut, adults: String(adults), children: String(children) })}`)}`}>Sign in to continue <ArrowRight size={14} /></Link>}
        {notice?.kind === 'success' && <Link className="booking-view-link" to="/account">View your booking <ArrowRight size={14} /></Link>}
        <form className="booking-form" noValidate onSubmit={book}>
          <label className="form-field"><span>YOUR NAME</span><input value={guestName} onChange={e => setGuestName(e.target.value)} placeholder="The name on your booking" maxLength={100} /></label>
          <section className="guest-selector" aria-label="Guests and pets">
            <div className="guest-selector-heading"><Users size={17} /><span><strong>Who’s coming?</strong><small>Choose your group size</small></span><span className="guest-total">{adults + children} guests</span></div>
            <BookingGuestCounter label="Adults" description="Ages 18+" icon={UserRound} value={adults} min={1} max={Math.max(1, guestCapacity - children)} onChange={setAdults} />
            <BookingGuestCounter label="Children" description="Ages 2–17" icon={Baby} value={children} min={0} max={Math.max(0, guestCapacity - adults)} onChange={setChildren} />
            <BookingGuestCounter label="Infants" description="Under 2 · don’t count toward occupancy" icon={Baby} value={infants} min={0} max={5} onChange={setInfants} />
            <BookingGuestCounter label="Pets" description="Please check the property rules" icon={PawPrint} value={pets} min={0} max={5} onChange={setPets} />
            <p className="guest-capacity-note"><Building2 size={13} /> Maximum {guestCapacity} guests, excluding infants under 2</p>
          </section>
          <div className="date-fields"><label className="form-field"><span>CHECK IN</span><input aria-label="Check-in date" type="date" min={today} value={checkIn} onChange={e => { setCheckIn(e.target.value); if (checkOut && checkOut <= e.target.value) setCheckOut('') }} /></label><label className="form-field"><span>CHECK OUT</span><input aria-label="Check-out date" type="date" min={checkIn || today} value={checkOut} onChange={e => setCheckOut(e.target.value)} /></label></div>
          {checkIn && checkOut && !dateError && availability !== 'idle' && <div className={`availability-message availability-${availability}`} role="status"><span>{availability === 'checking' ? 'Checking these dates…' : availability === 'available' ? 'No confirmed booking overlaps these dates. The owner must still confirm your request.' : availability === 'unavailable' ? 'These dates are already booked. Choose different dates.' : availabilityError || 'Availability could not be checked. Please try again.'}</span>{availability === 'error' && <button type="button" onClick={() => setAvailabilityRetry(value => value + 1)}>Check again</button>}</div>}
          {nights > 0 && !dateError && <div className="total-row" aria-live="polite"><span>{nights} {nights === 1 ? 'night' : 'nights'} · {formatPrice(property.price_per_night)} per night</span><strong>{formatPrice(calculateTotal(property.price_per_night, nights))}</strong></div>}
          {dateError && <p className="date-validation-hint" role="status">{dateError}</p>}
          <button className="button button-dark button-full" disabled={busy || (Boolean(checkIn && checkOut) && !dateError && availability !== 'available')}>{user ? 'Review your booking' : 'Continue to book'} <ArrowRight size={17} /></button>
          {!user && <p className="booking-signin-prompt">You’ll be asked to sign in as a guest before placing your booking.</p>}
          <p className="no-charge-note"><ShieldCheck size={13} /> Review dates and total before sending your request</p>
        </form>
      </aside>
    </div>
    {bookingReviewOpen && <div className="booking-review-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget && !busy) setBookingReviewOpen(false) }}>
      <section className="booking-review-dialog" role="dialog" aria-modal="true" aria-labelledby="booking-review-title">
        <div className="booking-review-heading"><span className="eyebrow"><CalendarDays size={14} /> FINAL REVIEW</span><button type="button" className="booking-review-close" onClick={() => setBookingReviewOpen(false)} disabled={busy} aria-label="Close booking review"><X size={18} /></button></div>
        <h2 id="booking-review-title">Review your stay</h2>
        {bookingReviewError && <Notice>{bookingReviewError}</Notice>}
        <p className="booking-review-property">{property.title}<span><MapPin size={13} /> {property.location}</span></p>
        <div className="booking-review-summary"><div><span>CHECK IN</span><strong>{formatBookingDate(checkIn)}</strong></div><div><span>CHECK OUT</span><strong>{formatBookingDate(checkOut)}</strong></div><div><span>GUESTS</span><strong>{adults} {adults === 1 ? 'adult' : 'adults'}{children > 0 ? ` · ${children} ${children === 1 ? 'child' : 'children'}` : ''}</strong></div></div>
        <div className="booking-review-total"><span>{nights} {nights === 1 ? 'night' : 'nights'} × {formatPrice(property.price_per_night)}</span><strong>{formatPrice(calculateTotal(property.price_per_night, nights))}</strong></div>
        <div className="booking-confirmation-info"><ShieldCheck size={17} /><p><strong>This is a request, not an instant confirmation.</strong><br />The property owner will review your dates and guest details, then confirm or decline. We’ll show their decision and any message in My bookings. Your dates are not reserved until the owner confirms.</p></div>
        <div className="booking-review-actions"><button type="button" className="button button-outline" onClick={() => setBookingReviewOpen(false)} disabled={busy}>Keep editing</button><button type="button" className="button button-dark" onClick={() => void confirmBooking()} disabled={busy}>{busy ? 'Sending request…' : 'Send booking request'} {!busy && <ArrowRight size={16} />}</button></div>
      </section>
    </div>}
    {galleryOpen && propertyImages.length > 0 && <div className="gallery-lightbox" role="dialog" aria-modal="true" aria-label={`${property.title} photo gallery`} onClick={event => { if (event.target === event.currentTarget) setGalleryOpen(false) }}>
      <button type="button" className="gallery-lightbox-close" onClick={() => setGalleryOpen(false)} aria-label="Close photo gallery"><X size={21} /></button>
      <div className="gallery-lightbox-content"><div className="gallery-lightbox-heading"><span className="eyebrow"><Building2 size={14} /> A CLOSER LOOK</span><span aria-live="polite">{selectedImage + 1} / {propertyImages.length}</span></div><img key={selectedImage} src={propertyImages[selectedImage]} alt={`${property.title} photo ${selectedImage + 1}`} /><div className="gallery-lightbox-controls"><button type="button" onClick={() => moveGallery(-1)} aria-label="Previous photo"><ArrowLeft size={17} /> Previous</button><span>Use ← and → keys to browse</span><button type="button" onClick={() => moveGallery(1)} aria-label="Next photo">Next <ArrowRight size={17} /></button></div><div className="gallery-lightbox-thumbnails">{propertyImages.map((image, index) => <button key={`${image}-${index}`} className={index === selectedImage ? 'is-active' : ''} type="button" onClick={() => setSelectedImage(index)} aria-label={`Show photo ${index + 1}`} aria-current={index === selectedImage}><img src={image} alt="" /></button>)}</div></div>
    </div>}
    {(similarLoading || similarError || similarProperties.length > 0) && <section className="similar-stays-section" aria-labelledby="similar-stays-heading">
      <div className="similar-stays-heading"><div><span className="eyebrow"><MapPin size={14} /> MORE PLACES TO DISCOVER</span><h2 id="similar-stays-heading">Similar stays</h2><p>Not quite the right fit? Find another place that feels like you.</p></div><span className="similar-stays-count">{similarProperties.length ? `${similarProperties.length} stays picked for you` : 'CURATED FOR YOUR NEXT STAY'}</span></div>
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
  const [deleteTarget, setDeleteTarget] = useState<Property | null>(null)
  const [deleting, setDeleting] = useState(false)

  async function load() {
    if (!user) return
    setLoading(true)
    try { setProperties(await hostProperties()); setError('') }
    catch (e) { setDeleteTarget(null); setError(getErrorMessage(e)) }
    finally { setLoading(false) }
  }
  useEffect(() => { void load() }, [user])

  async function deleteProperty() {
    if (!deleteTarget) return
    setDeleting(true)
    try { await removeProperty(deleteTarget.id); setDeleteTarget(null); await load() }
    catch (e) { setError(getErrorMessage(e)) }
    finally { setDeleting(false) }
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
        <td><div className="row-actions"><button className="button button-outline button-small" onClick={() => navigate(`/host/properties/${property.id}/edit`)}>Edit</button><button className="button button-quiet button-small" onClick={async () => { try { await saveProperty({ title: property.title, location: property.location, price_per_night: property.price_per_night, image_url: property.image_url, image_urls: property.image_urls, video_url: property.video_url, apartment_features: property.apartment_features, apartment_amenities: property.apartment_amenities, property_amenities: property.property_amenities, property_rules: property.property_rules, bedrooms: property.bedrooms ?? 1, beds: property.beds ?? 1, bathrooms: property.bathrooms ?? 1, max_guests: property.max_guests ?? 2, is_listed: !property.is_listed }, property.id); await load() } catch (e) { setError(getErrorMessage(e)) } }}>{property.is_listed ? 'Unlist' : 'List'}</button><button className="text-button delete-action" onClick={() => { if (property.is_listed) setError('Unlist this stay before deleting it.'); else setDeleteTarget(property) }} disabled={property.is_listed} title={property.is_listed ? 'Unlist this property before deleting it.' : 'Delete this unlisted property.'}>Delete</button>{property.is_listed && <span className="delete-hint">Unlist to delete</span>}</div></td>
      </tr>)}</tbody></table></div> : <div className="empty-state dashboard-empty"><div className="empty-icon"><HouseIcon /></div><span className="eyebrow">A HOST'S FIRST LITTLE ADVENTURE</span><h3>Your next stay starts here</h3><p>Add a clear title, the neighbourhood, a nightly price, and one bright JPG or PNG photo (up to 2 MB). You can unlist a place anytime, then edit or delete it from this page.</p><Link to="/host/properties/new" className="button button-dark">Add your first stay <ArrowRight size={16} /></Link><details className="host-first-tip"><summary>Quick tips for adding a stay</summary><p>Use a computer's file picker or tap the photo area on your phone. Photos stay within your own secure host folder. Keep the title and neighbourhood clear so guests can find your place.</p></details></div>}
    </section>
    {deleteTarget && <ConfirmationDialog title="Delete this stay?" message={`“${deleteTarget.title}” will be permanently removed. This can’t be undone.`} confirmLabel="Delete stay" cancelLabel="Keep stay" busy={deleting} onCancel={() => setDeleteTarget(null)} onConfirm={() => void deleteProperty()} />}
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
  const returnTo = searchParams.get('returnTo')
  const [mode, setMode] = useState<'signin' | 'signup'>(searchParams.get('mode') === 'signup' ? 'signup' : 'signin')
  const [selectedRole, setSelectedRole] = useState<UserRole>(searchParams.get('role') === 'host' ? 'host' : 'guest')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [name, setName] = useState('')
  const [bookings, setBookings] = useState<Booking[]>([])
  const [loadingBookings, setLoadingBookings] = useState(false)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<{ text: string; kind: 'success' | 'error' } | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editCheckIn, setEditCheckIn] = useState('')
  const [editCheckOut, setEditCheckOut] = useState('')
  const [hostMessages, setHostMessages] = useState<Record<string, string>>({})
  const [cancelTarget, setCancelTarget] = useState<Booking | null>(null)
  const [cancelling, setCancelling] = useState(false)
  const today = bookingTodayUtc()

  async function loadBookings(quiet = false) {
    if (!user || !role) return
    if (!quiet) setLoadingBookings(true)
    try { setBookings(await getBookings()) }
    catch (e) { setNotice({ text: getErrorMessage(e), kind: 'error' }) }
    finally { if (!quiet) setLoadingBookings(false) }
  }

  useEffect(() => {
    void loadBookings()
    const interval = window.setInterval(() => void loadBookings(true), 15000)
    return () => window.clearInterval(interval)
  }, [user?.id, role])

  async function authenticate(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setNotice(null)
    try {
      if (mode === 'signup') {
        const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { full_name: name.trim(), role: selectedRole } } })
        if (error) throw error
        if (!data.session) setNotice({ text: 'Your account is ready. Check your email to confirm your address, then sign in.', kind: 'success' })
        else navigate(returnTo?.startsWith('/properties/') ? returnTo : selectedRole === 'host' ? '/host' : '/account')
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) throw error
        if (returnTo?.startsWith('/properties/')) navigate(returnTo, { replace: true })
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
    if (user) setCancelTarget(booking)
  }

  async function confirmCancellation() {
    if (!user || !cancelTarget) return
    setCancelling(true)
    try {
      await cancelBooking(cancelTarget.id)
      setCancelTarget(null)
      setNotice({ text: role === 'host' ? 'The booking has been cancelled. The guest can see the update in My bookings.' : 'Your booking has been cancelled.', kind: 'success' })
      await loadBookings()
    }
    catch (e) { setCancelTarget(null); setNotice({ text: getErrorMessage(e), kind: 'error' }) }
    finally { setCancelling(false) }
  }

  async function decide(booking: Booking, status: 'Confirmed' | 'Declined') {
    setBusy(true)
    try {
      await decideBooking(booking.id, status, hostMessages[booking.id] ?? '')
      setHostMessages(messages => ({ ...messages, [booking.id]: '' }))
      setNotice({ text: status === 'Confirmed' ? 'Booking confirmed. The guest can now see your decision and message.' : 'Booking declined. The guest can now see your decision and message.', kind: 'success' })
      await loadBookings()
    } catch (e) { setNotice({ text: getErrorMessage(e), kind: 'error' }) }
    finally { setBusy(false) }
  }

  if (user && role) return <div className="page-wrap bookings-page">
    <div className="dashboard-hero account-hero"><div><span className="eyebrow">{role === 'host' ? 'THE PEOPLE YOU WELCOME' : 'THE GOOD DAYS AHEAD'}</span><h1>{role === 'host' ? 'Guest bookings' : 'My bookings'}</h1><p>{role === 'host' ? 'Review requests and confirm the stays you can host.' : 'All your little getaways, in one place.'}</p></div><Link to={role === 'host' ? '/host' : '/'} className="button button-outline">{role === 'host' ? 'Your dashboard' : 'Find another stay'} <ArrowUpRight size={16} /></Link></div>
    {notice && <Notice kind={notice.kind} onClose={() => setNotice(null)}>{notice.text}</Notice>}
    {loadingBookings ? <Loading label="Gathering your bookings…" /> : bookings.length ? <div className="booking-list">{bookings.map(booking => <article className="booking-row" key={booking.id}>
      <div className="booking-property-thumb">{booking.property?.image_url ? <img src={booking.property.image_url} alt="" /> : <div className="photo-placeholder"><span>tk</span></div>}</div>
      <div className="booking-details"><span className={`status-pill ${booking.status === 'Confirmed' ? 'status-live' : booking.status === 'Pending' ? 'status-pending' : 'status-paused'}`}><span />{booking.status}</span><h3>{booking.property?.title ?? 'A lovely stay'}</h3><span className="muted-line"><MapPin size={13} /> {booking.property?.location}</span>{role === 'host' && <span className="guest-name"><Users size={13} /> Guest: {booking.guest_name}</span>}{booking.status === 'Cancelled' && role === 'host' && <p className="booking-host-message"><strong>Booking update</strong>{booking.host_message || 'The guest cancelled this booking. Its dates are available again.'}</p>}<span className="booking-guest-summary"><Users size={13} /> {booking.adults} {booking.adults === 1 ? 'adult' : 'adults'}{booking.children > 0 && ` · ${booking.children} ${booking.children === 1 ? 'child' : 'children'}`}{booking.infants > 0 && ` · ${booking.infants} ${booking.infants === 1 ? 'infant' : 'infants'}`}{booking.pets > 0 && ` · ${booking.pets} ${booking.pets === 1 ? 'pet' : 'pets'}`}</span>{role === 'guest' && booking.host_message && <p className="booking-host-message"><strong>Message from the owner</strong>{booking.host_message}</p>}</div>
      <div className="booking-dates"><span>CHECK IN <strong>{formatBookingDate(booking.check_in)}</strong></span><span>CHECK OUT <strong>{formatBookingDate(booking.check_out)}</strong></span></div>
      <div className="booking-total"><span>TOTAL</span><strong>{formatPrice(booking.total_price)}</strong></div>
      {role === 'guest' && ['Pending', 'Confirmed'].includes(booking.status) && <div className="booking-actions">{booking.status === 'Confirmed' && (editingId === booking.id ? <div className="inline-date-edit"><input aria-label="New check-in" type="date" min={today} value={editCheckIn} onChange={e => setEditCheckIn(e.target.value)} /><input aria-label="New check-out" type="date" min={editCheckIn || today} value={editCheckOut} onChange={e => setEditCheckOut(e.target.value)} /><button className="button button-dark button-small" onClick={() => void changeDates(booking)}>Save</button><button className="text-button" onClick={() => setEditingId(null)}>Cancel</button></div> : <button className="button button-outline button-small" onClick={() => { setEditingId(booking.id); setEditCheckIn(booking.check_in); setEditCheckOut(booking.check_out) }}>Change dates</button>)}<button className="text-button delete-action" onClick={() => void cancel(booking)}>Cancel booking</button></div>}
      {role === 'host' && booking.status === 'Pending' && <div className="booking-actions booking-host-actions"><label className="form-field"><span>MESSAGE TO GUEST (OPTIONAL)</span><textarea rows={2} maxLength={500} value={hostMessages[booking.id] ?? ''} onChange={event => setHostMessages(messages => ({ ...messages, [booking.id]: event.target.value }))} placeholder="Add a note with your decision" /></label><div><button className="button button-dark button-small" disabled={busy} onClick={() => void decide(booking, 'Confirmed')}>Confirm request</button><button className="button button-outline button-small" disabled={busy} onClick={() => void decide(booking, 'Declined')}>Decline</button><button className="text-button delete-action" onClick={() => void cancel(booking)}>Cancel booking</button></div></div>}
      {role === 'host' && booking.status === 'Confirmed' && <div className="booking-actions"><button className="text-button delete-action" onClick={() => void cancel(booking)}>Cancel booking</button></div>}
    </article>)}    </div> : <div className="empty-state bookings-empty"><div className="empty-icon"><CalendarDays size={22} /></div><span className="eyebrow">{role === 'host' ? 'THE GUEST BOOK IS OPEN' : 'YOUR NEXT STORY STARTS HERE'}</span><h3>{role === 'host' ? 'No booking requests yet' : 'Your next getaway is waiting'}</h3><p>{role === 'host' ? 'Keep your places listed so guests can discover them. New booking requests for your properties will appear here for your review.' : 'Search for a place, choose your dates, and send a booking request. The property owner will confirm or decline it here.'}</p>{role === 'guest' && <><Link to="/#stays" className="button button-dark">Explore stays <ArrowRight size={16} /></Link><details className="host-first-tip"><summary>What happens after I book?</summary><p>Your request appears here as Pending while the property owner reviews it. You’ll see their decision and any message on this page. Only confirmed bookings reserve the dates.</p></details></>}</div>}
    {cancelTarget && <ConfirmationDialog title="Cancel this booking?" message={role === 'host' ? `Cancel ${cancelTarget.guest_name}’s booking at ${cancelTarget.property?.title ?? 'this property'}? The guest will see the update in My bookings.` : `Cancel your stay at ${cancelTarget.property?.title ?? 'this property'}?`} confirmLabel="Cancel booking" cancelLabel="Keep booking" busy={cancelling} onCancel={() => setCancelTarget(null)} onConfirm={() => void confirmCancellation()} />}
  </div>

  return <div className="page-wrap auth-page">
    <section className="auth-story"><div className="auth-story-mark"><BrandLockup inverse /></div><div className="auth-story-copy"><span className="eyebrow"><BrandGlyph size={15} /> GOOD TO HAVE YOU</span><h1>Come on in.<br /><em>Stay awhile.</em></h1><p>For finding a little place to land, or sharing one of your own.</p></div><div className="auth-story-bottom"><span>THOUGHTFUL STAYS, WHEREVER YOU’RE HEADED.</span><span><BrandGlyph size={24} inverse /></span></div></section>
    <section className="auth-main"><form className="auth-card" onSubmit={authenticate}>
      <div className="auth-tabs"><button type="button" className={mode === 'signin' ? 'is-selected' : ''} onClick={() => { setMode('signin'); setShowPassword(false); setNotice(null) }}>Sign in</button><button type="button" className={mode === 'signup' ? 'is-selected' : ''} onClick={() => { setMode('signup'); setShowPassword(false); setNotice(null) }}>Create account</button></div>
      <div className="auth-heading"><span className="eyebrow">{mode === 'signin' ? 'YOUR LITTLE CORNER OF THE WORLD' : 'LET THE GOOD DAYS BEGIN'}</span><h2>{mode === 'signin' ? 'Welcome back.' : 'Let’s get to know you.'}</h2><p>{mode === 'signin' ? 'Pick up right where you left off.' : 'A couple of details and you’re in.'}</p></div>
      {!configured && <Notice>Connect your Supabase project to enable accounts. Copy <code>.env.example</code> to <code>.env</code>, add your Supabase URL and anon key, then run <code>supabase/schema.sql</code> in the Supabase SQL Editor.</Notice>}
      {notice && <Notice kind={notice.kind} onClose={() => setNotice(null)}>{notice.text}</Notice>}
      {mode === 'signup' && <>
        <label className="form-field"><span>YOUR NAME</span><input required value={name} onChange={e => setName(e.target.value)} placeholder="What should we call you?" maxLength={100} /><small className="field-tip">First, choose whether you're here to find a stay or share your place.</small></label>
        <fieldset className="role-picker"><legend className="field-caption">I’M HERE TO…</legend><div><button type="button" className={selectedRole === 'guest' ? 'role-option selected' : 'role-option'} aria-pressed={selectedRole === 'guest'} onClick={() => setSelectedRole('guest')}><span className="role-option-icon">⌂</span><span><strong>Find a stay</strong><small>I'm a guest</small></span>{selectedRole === 'guest' && <Check size={16} />}</button><button type="button" className={selectedRole === 'host' ? 'role-option selected' : 'role-option'} aria-pressed={selectedRole === 'host'} onClick={() => setSelectedRole('host')}><span className="role-option-icon"><BrandGlyph size={19} /></span><span><strong>Share my place</strong><small>I'm a host</small></span>{selectedRole === 'host' && <Check size={16} />}</button></div></fieldset>
      </>}
      <label className="form-field"><span>EMAIL ADDRESS</span><input required type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" /></label>
      <label className="form-field"><span>PASSWORD</span><div className="password-input-wrap"><input required type={showPassword ? 'text' : 'password'} autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} minLength={8} value={password} onChange={e => setPassword(e.target.value)} placeholder={mode === 'signup' ? 'At least 8 characters' : 'Your password'} /><button type="button" className="password-visibility-toggle" onClick={() => setShowPassword(value => !value)} aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword}>{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button></div></label>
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
    <Route path="/booking" element={<BookingPage />} />
    <Route path="/properties/:id" element={<PropertyPage />} />
    <Route path="/host" element={<RequireRole role="host"><HostPage /></RequireRole>} />
    <Route path="/host/properties/new" element={<RequireRole role="host"><PropertyFormPage /></RequireRole>} />
    <Route path="/host/properties/:id/edit" element={<RequireRole role="host"><PropertyFormPage /></RequireRole>} />
    <Route path="/account" element={<AccountPage />} />
    <Route path="*" element={<NotFound />} />
  </Routes></Layout>
}
