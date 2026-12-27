/** The site's symbol, for the blue top bar: a profile page with another behind it. `src/app/icon.svg` is the browser tab version. */
export default function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true" className={className}>
      <rect x="13" y="3" width="24" height="28" rx="5" fill="#9db1f5" />
      <rect x="3" y="9" width="24" height="28" rx="5" fill="#fff" />
      <circle cx="11.5" cy="16.5" r="2.8" fill="#2546c8" />
      <path d="M9 24h12M9 30h7" stroke="#2546c8" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}
