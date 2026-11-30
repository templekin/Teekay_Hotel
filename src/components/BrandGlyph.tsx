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
      <path
        d="M6 26.5 19.5 12h26l5 5.3v14.2h-7.3v17H12.8v-17H6v-5Z"
        fill={primary}
      />
      <path
        d="M11 27.1 22 15.4h21l4.3 4.5v7.2H11Z"
        fill={cutout}
      />
      <rect x="20" y="18.2" width="18" height="8.2" rx="2.2" fill={accent} />
      <text x="29" y="24.8" fill={primary} fontFamily="Arial, sans-serif" fontSize="7.5" fontWeight="800" letterSpacing=".35" textAnchor="middle">TK</text>
      <path
        d="M14.5 34h7v7h-7zm12 0h7v7h-7z"
        fill={accent}
      />
      <path d="M19 48.5V37a6.5 6.5 0 0 1 13 0v11.5" fill={cutout} />
      <path d="M19 42h13" stroke={accent} strokeWidth="1.8" />
      <path d="M40.5 23v6.2" stroke={primary} strokeWidth="2" strokeLinecap="round" />
      <path d="M8 28h39" stroke={accent} strokeWidth="1.5" />
      <path d="M8 28v3.5m39-3.5v3.5" stroke={primary} strokeWidth="1.5" strokeLinecap="round" />
      <path d="M25.5 51v5.5m0 0h8m-8 0v4h5" stroke={primary} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="25.5" cy="51" r="3" fill={accent} />
    </svg>
  )
}
