import type { ReactNode } from "react";
import type { Mode } from "../lib/types";

function Svg({ children, size = 20 }: { children: ReactNode; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

export function ModeIcon({ mode, size }: { mode: Mode; size?: number }) {
  switch (mode) {
    case "DRIVE":
      return (
        <Svg size={size}>
          <path d="M5 17H3v-4.5l2-5A2 2 0 0 1 6.9 6h10.2A2 2 0 0 1 19 7.500l2 5V17h-2" />
          <path d="M3.500 12.500h17" />
          <circle cx="7" cy="17" r="2" />
          <circle cx="17" cy="17" r="2" />
          <path d="M9 17h6" />
        </Svg>
      );
    case "TWO_WHEELER":
      return (
        <Svg size={size}>
          <circle cx="5.500" cy="16.500" r="3" />
          <circle cx="18.500" cy="16.500" r="3" />
          <path d="M5.500 16.500 9 10h5.500l4 6.500" />
          <path d="M9 10 7.500 7.500H5" />
          <path d="M14.500 10 16 7h2.500" />
          <path d="M9.500 13.500h6.800" />
        </Svg>
      );
    case "TRANSIT":
      return (
        <Svg size={size}>
          <rect x="5" y="3" width="14" height="15" rx="3" />
          <path d="M5 11h14" />
          <path d="M9 14.500h.01M15 14.500h.01" />
          <path d="m8 18-2 3M16 18l2 3" />
        </Svg>
      );
    case "BICYCLE":
      return (
        <Svg size={size}>
          <circle cx="5.500" cy="16.500" r="3.500" />
          <circle cx="18.500" cy="16.500" r="3.500" />
          <path d="M5.500 16.500 9 8.500h6l3.500 8" />
          <path d="M9 8.500 12 16.500h-6.500" />
          <path d="M8 8.500h2.500M15 8.500 14 6h2.500" />
        </Svg>
      );
    case "WALK":
      return (
        <Svg size={size}>
          <circle cx="13" cy="4.500" r="1.700" />
          <path d="m9.500 21 2-5.500-2-2.500 1-5 3 1.500 1.500 3 2.500 1" />
          <path d="M10.500 8 7.500 9.500v3" />
          <path d="m12.500 14 2.500 2.500V21" />
        </Svg>
      );
  }
}

/** The app's mark: a route from a start dot to a destination ring. */
export const LogoMark = ({ size = 32 }: { size?: number }) => (
  <svg className="logo" width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
    <rect width="32" height="32" rx="10" fill="var(--accent)" />
    <path
      d="M10.500 19.500C10.500 13 21.500 19 21.500 12.500"
      fill="none"
      stroke="#fff"
      strokeWidth="2.600"
      strokeLinecap="round"
    />
    <circle cx="10.500" cy="22" r="2.800" fill="#fff" />
    <circle cx="21.500" cy="10" r="2.500" fill="none" stroke="#fff" strokeWidth="2.200" />
  </svg>
);

export const SwapIcon = () => (
  <Svg size={18}>
    <path d="M7 4v16M7 20l-3-3M7 20l3-3" />
    <path d="M17 20V4M17 4l-3 3M17 4l3 3" />
  </Svg>
);

export const LocateIcon = () => (
  <Svg size={18}>
    <circle cx="12" cy="12" r="3.500" />
    <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
  </Svg>
);

export const CloseIcon = ({ size = 16 }: { size?: number }) => (
  <Svg size={size}>
    <path d="M6 6l12 12M18 6 6 18" />
  </Svg>
);

export const KeyIcon = () => (
  <Svg size={18}>
    <circle cx="8" cy="15" r="4" />
    <path d="m11 12 9-9M16 7l3 3M14 9l2 2" />
  </Svg>
);

export const ExternalIcon = () => (
  <Svg size={14}>
    <path d="M14 4h6v6M20 4l-9 9" />
    <path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
  </Svg>
);

export const ChevronIcon = ({ dir }: { dir: "left" | "right" }) => (
  <Svg size={22}>
    {dir === "left" ? <path d="m15 5-7 7 7 7" /> : <path d="m9 5 7 7-7 7" />}
  </Svg>
);

export function Stars({ rating }: { rating: number }) {
  const pct = Math.max(0, Math.min(100, (rating / 5) * 100));
  return (
    <span className="stars" role="img" aria-label={`${rating.toFixed(1)} out of 5`}>
      <span className="stars-fill" style={{ width: `${pct}%` }}>
        ★★★★★
      </span>
      <span className="stars-base">★★★★★</span>
    </span>
  );
}
