export function BrandGlyph({ size = 20, inverse = false }: { size?: number; inverse?: boolean }) {
  const primary = inverse ? '#F8F7F4' : '#566A50'
  const accent = inverse ? '#C4CFB9' : '#819476'

  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="M6 7.5h20M16 7.5v17.8"
        stroke={primary}
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <path
        d="m16 17 9-7.5M16 17l9 8.3"
        stroke={accent}
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
