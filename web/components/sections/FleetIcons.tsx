/** Хөдлөх бүрэлдэхүүний шугаман дүрс тэмдэг (өнгө нь currentColor). */

const base = {
  viewBox: "0 0 120 84",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 3.5,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
} as const;

type IconProps = { className?: string };

export function LocomotiveIcon({ className }: IconProps) {
  return (
    <svg {...base} className={className}>
      <path d="M12 56V20q0-4 4-4h24q4 0 4 4v10h54q4 0 4 4v22Z" />
      <rect x="20" y="22" width="14" height="13" rx="2" />
      <path d="M64 40v10M73 40v10M82 40v10" />
      <circle cx="26" cy="63" r="6" />
      <circle cx="40" cy="63" r="6" />
      <circle cx="76" cy="63" r="6" />
      <circle cx="90" cy="63" r="6" />
      <path d="M6 74h104" />
    </svg>
  );
}

export function FlatWagonIcon({ className }: IconProps) {
  return (
    <svg {...base} className={className}>
      <rect x="12" y="42" width="96" height="10" rx="3" />
      <path d="M18 26v16M47 34v8M74 34v8M102 26v16" />
      <path d="M24 57h26M70 57h26" />
      <circle cx="30" cy="64" r="5.5" />
      <circle cx="44" cy="64" r="5.5" />
      <circle cx="76" cy="64" r="5.5" />
      <circle cx="90" cy="64" r="5.5" />
      <path d="M8 74h104" />
    </svg>
  );
}

export function ContainerLifterIcon({ className }: IconProps) {
  return (
    <svg {...base} className={className}>
      <rect x="10" y="46" width="70" height="12" rx="3" />
      <path d="M14 46V28q0-4 4-4h16q4 0 4 4v18" />
      <path d="M20 31h10" />
      <path d="M42 46 78 12l8 6-30 28" />
      <rect x="84" y="14" width="28" height="28" rx="2" />
      <path d="M92 20v16M99 20v16M106 20v16" />
      <circle cx="26" cy="67" r="9" />
      <circle cx="64" cy="67" r="9" />
      <path d="M8 80h70" />
    </svg>
  );
}

export function CoalWagonsIcon({ className }: IconProps) {
  return (
    <svg {...base} className={className}>
      <rect x="8" y="34" width="46" height="24" rx="3" />
      <rect x="66" y="34" width="46" height="24" rx="3" />
      <path d="M54 50h12" />
      <path d="M14 34q3-9 10-8 5-8 12-3 8-2 12 11M72 34q3-9 10-8 5-8 12-3 8-2 12 11" />
      <path d="M26 40v12M36 40v12M84 40v12M94 40v12" />
      <circle cx="19" cy="64" r="5.5" />
      <circle cx="43" cy="64" r="5.5" />
      <circle cx="77" cy="64" r="5.5" />
      <circle cx="101" cy="64" r="5.5" />
      <path d="M4 74h112" />
    </svg>
  );
}
