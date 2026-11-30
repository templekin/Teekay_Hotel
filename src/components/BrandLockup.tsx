import { BrandGlyph } from './BrandGlyph'

export function BrandLockup({ inverse = false }: { inverse?: boolean }) {
  return (
    <>
      <span className="brand-mark"><BrandGlyph size={40} inverse={inverse} /></span>
      <span className="brand-copy">
        <span className="brand-name">Teekay</span>
        <span className="brand-light">SHORTLETS<span className="brand-tagline"><span aria-hidden="true"> · </span>FEEL AT HOME</span></span>
      </span>
    </>
  )
}
