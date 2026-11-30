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
        d="m7.2 24 12.8-10.4L32.8 24v14H7.2V24Z"
        fill={cutout}
        stroke="none"
        strokeLinejoin="round"
      />
      <path
        d="M24.4 17.5v-6h4.8v9.9M10.5 26h5v5h-5zm9.1 0h5v5h-5z"
        fill={accent}
        stroke="none"
      />
      <path d="M16.5 38v-7h7v7" fill={primary} stroke="none" />
      <path d="M16.5 34h7" stroke={cutout} strokeWidth="1.1" />
      <path d="M10.5 28.5h5m-2.5-2.5v5m6.6-2.5h5m-2.5-2.5v5" stroke={primary} strokeWidth=".8" />
      <path d="M5.5 24.8 20 13l14.5 11.8" stroke={primary} strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
