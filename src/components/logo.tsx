export function Logo({ className = "size-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <rect width="64" height="64" rx="16" fill="#1c2130" />
      <polygon points="32,8 52.8,20 52.8,44 32,56 11.2,44 11.2,20" fill="#f2b705" stroke="#f2b705" strokeWidth="3" strokeLinejoin="round" />
      <text x="32" y="32" dy="0.36em" textAnchor="middle" fontFamily="Arial Black, Arial, sans-serif" fontWeight="900" fontSize="26" fill="#1c2130">
        B
      </text>
    </svg>
  );
}
