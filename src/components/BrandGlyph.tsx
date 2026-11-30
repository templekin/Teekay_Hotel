export function BrandGlyph({ size = 20, inverse = false }: { size?: number; inverse?: boolean }) {
  const primary = inverse ? '#F8F7F4' : '#566A50'
  const accent = inverse ? '#C4CFB9' : '#819476'
  const cutout = inverse ? '#465840' : '#F8F7F4'

  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 32 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="M16 1.5C8.27 1.5 2 7.77 2 15.5c0 9.02 14 19 14 19s14-9.98 14-19C30 7.77 23.73 1.5 16 1.5Z"
        stroke={primary}
        strokeWidth="2.4"
        fill={primary}
      />
      <path
        d="M9.5 24V14l6.5-5 6.5 5v10H9.5Z"
        fill={cutout}
        stroke={cutout}
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
      <path
        d="M12.5 16.3h2.3v2.3h-2.3zm4.7 0h2.3v2.3h-2.3z"
        fill={accent}
      />
      <path d="M14.4 24v-3.6h3.2V24" fill={accent} />
    </svg>
  )
}
