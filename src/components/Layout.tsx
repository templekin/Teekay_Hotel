import { Link, NavLink, useNavigate } from 'react-router-dom'
import { ArrowUpRight, LogOut, Menu, X } from 'lucide-react'
import { useState } from 'react'
import { useAuth } from '../lib/auth'
import { BrandGlyph } from './BrandGlyph'

export function Layout({ children }: { children: React.ReactNode }) {
  const { user, role, signOut } = useAuth()
  const navigate = useNavigate()
  const [menuOpen, setMenuOpen] = useState(false)

  async function handleSignOut() {
    await signOut()
    setMenuOpen(false)
    navigate('/')
  }

  return (
    <div className="app-shell">
      <header className="site-header">
        <Link className="brand" to="/" aria-label="Teekay Shortlets home">
          <span className="brand-mark"><BrandGlyph size={32} inverse /></span>
          <span className="brand-copy"><span className="brand-name">Teekay</span><span className="brand-light">SHORTLETS</span></span>
        </Link>
        <button className="mobile-menu-toggle" onClick={() => setMenuOpen(!menuOpen)} aria-label={menuOpen ? 'Close menu' : 'Open menu'}>
          {menuOpen ? <X size={21} /> : <Menu size={21} />}
        </button>
        <nav className={`main-nav ${menuOpen ? 'is-open' : ''}`}>
          <NavLink to="/" end onClick={() => setMenuOpen(false)}>Explore stays</NavLink>
          {user && role === 'host' && <NavLink to="/host" onClick={() => setMenuOpen(false)}>Host dashboard</NavLink>}
          {user && <NavLink to="/account" onClick={() => setMenuOpen(false)}>{role === 'host' ? 'Guest bookings' : 'My bookings'}</NavLink>}
        </nav>
        <div className="header-account">
          {user ? (
            <>
              <span className="account-name">{user.email?.split('@')[0]}</span>
              <button className="icon-button" aria-label="Sign out" title="Sign out" onClick={handleSignOut}><LogOut size={18} /></button>
            </>
          ) : <Link to="/account" className="sign-in-link">Sign in <ArrowUpRight size={15} /></Link>}
        </div>
      </header>
      <main>{children}</main>
      <footer className="site-footer">
        <Link className="brand footer-brand" to="/"><span className="brand-mark"><BrandGlyph size={27} inverse /></span><span className="brand-copy"><span className="brand-name">Teekay</span><span className="brand-light">SHORTLETS</span></span></Link>
        <span>Find a place that feels like yours.</span>
        <span>Thoughtful stays, wherever you’re headed.</span>
      </footer>
    </div>
  )
}
