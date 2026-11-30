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
        d="M4 29V16a12 12 0 0 1 24 0v13H4Zm4 0V16a8 8 0 0 1 16 0v13H8Z"
        fill={primary}
        fillRule="evenodd"
      />
      <path
        d="M10 16h12m-6 0v11m4-8v8m0-4 4-4m-4 4 4 4"
        stroke={accent}
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
