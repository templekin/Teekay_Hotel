export function BrandGlyph({ size = 20 }: { size?: number }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path d="M5.5 27V15a10.5 10.5 0 0 1 21 0v12" />
      <path d="M10 15h12m-6 0v12m4-8 6-4m-6 4 6 4" />
    </svg>
  )
}
