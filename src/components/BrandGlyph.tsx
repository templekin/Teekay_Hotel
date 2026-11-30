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
        d="M13 5.5H9A3.5 3.5 0 0 0 5.5 9v4m13-7.5h4A3.5 3.5 0 0 1 26 9v4m0 6v4a3.5 3.5 0 0 1-3.5 3.5h-4m-5 0H9A3.5 3.5 0 0 1 5.5 23v-4"
        stroke={primary}
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="m16 12.2 3.8 3.8-3.8 3.8-3.8-3.8 3.8-3.8Z"
        fill={accent}
      />
    </svg>
  )
}
