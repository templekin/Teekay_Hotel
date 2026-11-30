export function BrandGlyph({ size = 20, inverse = false }: { size?: number; inverse?: boolean }) {
  const primary = inverse ? '#F8F7F4' : '#566A50'
  const accent = inverse ? '#C4CFB9' : '#819476'
  const cutout = inverse ? '#465840' : '#F8F7F4'

  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path d="M6 58V30C6 16.745 16.745 6 30 6h4c13.255 0 24 10.745 24 24v28H6Z" fill={primary} />
      <path d="M12 58V30c0-9.941 8.059-18 18-18h4c9.941 0 18 8.059 18 18v28H12Z" fill={cutout} />
      <path d="M16 24h14v4h-5v17h-4V28h-5v-4Zm17 0h4v9l7-9h5l-8.5 10 9 11h-5.2L37 35v10h-4V24Z" fill={primary} />
      <path d="M18 51h28" stroke={accent} strokeWidth="2.5" strokeLinecap="round" />
      <path d="M25 17h14" stroke={accent} strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  )
}
