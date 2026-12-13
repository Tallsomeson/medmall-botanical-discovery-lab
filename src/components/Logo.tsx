export function LogoMark({ className = "h-9 w-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden>
      <path d="M20 4 33 11.5v15L20 34 7 26.5v-15Z" fill="none" className="stroke-secondary/70" strokeWidth="1.4" />
      <path d="M11 27C11 17 17 10 29 10c0 11-6 18-18 17Z" fill="none" className="stroke-primary" strokeWidth="2" />
      <path d="m11 27 11-11" className="stroke-primary" strokeWidth="1.7" />
      <circle cx="20" cy="4" r="2" className="fill-secondary" />
      <circle cx="33" cy="11.5" r="2" className="fill-secondary" />
      <circle cx="33" cy="26.5" r="2" className="fill-secondary" />
      <circle cx="20" cy="34" r="2" className="fill-secondary" />
      <circle cx="7" cy="26.5" r="2" className="fill-secondary" />
      <circle cx="7" cy="11.5" r="2" className="fill-secondary" />
    </svg>
  );
}
