export function GoldenToothIcon({ className = "size-6" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 64 64" fill="none" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="kdToothGold" x1="12" y1="4" x2="52" y2="60" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFF8E7" />
          <stop offset="0.35" stopColor="#F1DE9A" />
          <stop offset="0.7" stopColor="#C9A24D" />
          <stop offset="1" stopColor="#8A6D1A" />
        </linearGradient>
        <linearGradient id="kdToothShine" x1="20" y1="8" x2="36" y2="36" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFFFFF" stopOpacity="0.95" />
          <stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path
        d="M32 6c12 0 20 9 20 20 0 12-5 24-8 36-1.5 6-5 6-7-1-2.5-8-3.5-16-5-16s-2.5 8-5 16c-2 7-5.5 7-7 1C17 50 12 38 12 26 12 15 20 6 32 6Z"
        fill="url(#kdToothGold)"
        stroke="#C9A24D"
        strokeWidth="2"
      />
      <path d="M22 18c5-4 15-4 20 0" stroke="#FFF8E7" strokeWidth="2.5" strokeLinecap="round" opacity="0.85" />
      <ellipse cx="24" cy="22" rx="3.5" ry="5" fill="url(#kdToothShine)" />
      <circle cx="42" cy="16" r="1.6" fill="#FFF8E7" />
      <circle cx="46" cy="24" r="1.1" fill="#FFF3C4" />
      <circle cx="18" cy="28" r="1.2" fill="#FFF3C4" opacity="0.9" />
    </svg>
  );
}
