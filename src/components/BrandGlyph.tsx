export function BrandGlyph({ size = 20, inverse = false }: { size?: number; inverse?: boolean }) {
  const primary = inverse ? '#F8F7F4' : '#566A50'
  const accent = inverse ? '#C4CFB9' : '#819476'
  const cutout = inverse ? '#465840' : '#F8F7F4'

  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size * 1.2}
      viewBox="0 0 40 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="M20 1.8C9.95 1.8 1.8 9.95 1.8 20c0 12.25 18.2 26.2 18.2 26.2S38.2 32.25 38.2 20C38.2 9.95 30.05 1.8 20 1.8Z"
        stroke={primary}
        fill={primary}
      />
      <path
        d="M7.4 23.8 20 13.2l12.6 10.6v14.1H7.4V23.8Z"
        fill={cutout}
        stroke="none"
        strokeLinejoin="round"
      />
      <path
        d="M24.7 18v-6.2h4.7v10M10 26h4.8v4.8H10zm10 0h4.8v4.8H20z"
        fill={accent}
        stroke="none"
      />
      <path d="M16 37.9v-8.2a4 4 0 0 1 8 0v8.2" fill={primary} stroke="none" />
      <path d="M16 34.2h8" stroke={cutout} strokeWidth="1.15" />
      <path d="M10 28.4h4.8m-2.4-2.4v4.8m7.6-2.4h4.8m-2.4-2.4v4.8" stroke={primary} strokeWidth=".85" />
      <path d="M6.3 24.8 20 13.1l13.7 11.7M7.4 23.8h25.2" stroke={primary} strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="20" cy="8.3" r="1.7" fill={accent} />
    </svg>
  )
}
