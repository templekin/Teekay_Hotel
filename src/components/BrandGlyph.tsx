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
      <path d="M5 28V15a11 11 0 0 1 22 0v13" stroke="#FFF9ED" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M16 1.8v2.1M7.4 6.1l1.5 1.5m15.7-1.5-1.5 1.5" stroke="#FFD36A" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="16" cy="12" r="3" fill="#FFD36A" />
      <path d="M9.5 17h9m-4.5 0v11m6-10v10m0-5.5 6-4.5m-6 4.5 6 5.5" stroke="#FFF9ED" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
