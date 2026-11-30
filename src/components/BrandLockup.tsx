import { BrandGlyph } from './BrandGlyph'

export function BrandLockup({ inverse = false }: { inverse?: boolean }) {
  return (
    <>
      <span className="brand-mark"><BrandGlyph size={30} inverse={inverse} /></span>
      <span className="brand-copy">
        <span className="brand-name"><span className="brand-tee">tee</span><span className="brand-kay">kay</span></span>
        <span className="brand-light">SHORTLETS</span>
      </span>
    </>
  )
}
