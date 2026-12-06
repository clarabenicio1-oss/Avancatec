/** Marca AvançaTEC: um "A" formado por setas que sobem — formação técnica avançando para o mercado. */
export function LogoMark({ size = 36, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden="true">
      <rect width="64" height="64" rx="16" fill="#0A0F0C" />
      <path d="M14 48 32 14l18 34" fill="none" stroke="#22D47B" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M23 38h18" stroke="#fff" strokeWidth="6" strokeLinecap="round" />
      <circle cx="32" cy="14" r="4.5" fill="#B9F36B" />
    </svg>
  )
}

export function Logo({ light = false, size = 34 }: { light?: boolean; size?: number }) {
  return (
    <span className={`logo ${light ? 'logo-light' : ''}`}>
      <LogoMark size={size} />
      <span className="logo-word">Avança<b>TEC</b></span>
    </span>
  )
}
