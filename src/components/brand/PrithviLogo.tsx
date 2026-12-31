export function PrithviLogo({ className = 'w-9 h-9 shrink-0' }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      className={className}
      role="img"
      aria-label="PRITHVI Logo"
    >
      <defs>
        <linearGradient id="prithvi-logo-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#0E1C36" />
          <stop offset="100%" stopColor="#060B16" />
        </linearGradient>
        <linearGradient id="prithvi-logo-shield" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="55%" stopColor="#0EA5E9" />
          <stop offset="100%" stopColor="#0284C7" />
        </linearGradient>
        <linearGradient id="prithvi-logo-ring" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FCD34D" />
          <stop offset="100%" stopColor="#F59E0B" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="url(#prithvi-logo-bg)" />
      <rect
        x="1.5"
        y="1.5"
        width="61"
        height="61"
        rx="14.5"
        fill="none"
        stroke="rgba(148,163,184,0.32)"
        strokeWidth="1.5"
      />
      <path
        d="M32 10 L49 17 V31 C49 42.2 41.8 50.4 32 54.5 C22.2 50.4 15 42.2 15 31 V17 Z"
        fill="rgba(14,165,233,0.14)"
        stroke="url(#prithvi-logo-ring)"
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
      <circle
        cx="32"
        cy="31.5"
        r="11"
        fill="none"
        stroke="url(#prithvi-logo-shield)"
        strokeWidth="2.4"
      />
      <ellipse
        cx="32"
        cy="31.5"
        rx="5.2"
        ry="11"
        fill="none"
        stroke="url(#prithvi-logo-shield)"
        strokeWidth="1.8"
      />
      <line
        x1="21.5"
        y1="31.5"
        x2="42.5"
        y2="31.5"
        stroke="url(#prithvi-logo-shield)"
        strokeWidth="1.8"
      />
      <circle cx="32" cy="18.5" r="3" fill="#F43F5E" />
    </svg>
  );
}
