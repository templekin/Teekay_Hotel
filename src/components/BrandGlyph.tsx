export function BrandGlyph({ size = 20, inverse = false }: { size?: number; inverse?: boolean }) {
  const primary = inverse ? '#F8F7F4' : '#566A50'
  const accent = inverse ? '#C4CFB9' : '#819476'
  const cutout = inverse ? '#465840' : '#F8F7F4'

  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size * 1.12}
      viewBox="0 0 56 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path d="M3.5 25 17 9.5h22L52.5 25v25H3.5V25Z" fill={primary} />
      <path d="m9 26 11-12h16l11 12v18H9V26Z" fill={cutout} />
      <path d="M15 18.5h8m-4 0v5m9-5v5m0-2.5 5-2.5m-5 2.5 5 2.5" stroke={primary} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M12 30h7v8h-7zm25 0h7v8h-7z" fill={accent} />
      <path d="M15.5 30v8m-3.5-4h7m21-4v8m-3.5-4h7" stroke={primary} strokeWidth="1" />
      <path d="M21 44v-7a7 7 0 0 1 14 0v7" fill={primary} />
      <path d="M21 40.5h14" stroke={accent} strokeWidth="1.6" />
      <path d="M6 26h44" stroke={accent} strokeWidth="1.5" />
      <path d="M6 26v3m44-3v3" stroke={primary} strokeWidth="1.5" strokeLinecap="round" />
      <path d="M28 50v7m0 0h8m-8 0v4h5" stroke={primary} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="28" cy="50" r="2.8" fill={accent} />
    </svg>
  )
}
