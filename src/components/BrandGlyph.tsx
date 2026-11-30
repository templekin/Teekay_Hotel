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
      <path d="m32 5 12 10V9h10v14l9 8-4 5-5-4v21a6 6 0 0 1-6 6H16a6 6 0 0 1-6-6V32l-5 4-4-5L32 5Z" fill={primary} />
      <path d="m12 31 20-17 20 17v22a3 3 0 0 1-3 3H15a3 3 0 0 1-3-3V31Z" fill={cutout} />
      <path d="M11 33 32 15l21 18" stroke={accent} strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M17 29h14v4h-5v12h-4V33h-5v-4Zm18 0h4v7l6-7h5l-8 9 8 7h-5l-6-6v6h-4V29Z" fill={primary} />
      <path d="M25 56v-5a7 7 0 0 1 14 0v5" fill={primary} />
      <path d="M25 52h14" stroke={accent} strokeWidth="1.7" />
      <circle cx="35" cy="52" r="0.8" fill={accent} />
    </svg>
  )
}
