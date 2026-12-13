export function LogoMark({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <path d="M8 24C8 14 14 8 24 8c0 10-6 16-16 16Z" fill="none" className="stroke-primary" strokeWidth="2.2" />
      <path d="M8 24 18 14" className="stroke-primary" strokeWidth="2" />
      <circle cx="18" cy="14" r="2.4" className="fill-secondary" />
    </svg>
  );
}
