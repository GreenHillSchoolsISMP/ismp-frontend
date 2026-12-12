import React from 'react';

/**
 * Brand curves and dots that sit over the navy background. Purely decorative,
 * so the SVG is hidden from assistive technology and never intercepts clicks.
 */
export const DecorativeCurves: React.FC = () => (
  <svg
    className="pr-deco"
    viewBox="0 0 1000 700"
    preserveAspectRatio="xMidYMid slice"
    aria-hidden="true"
    focusable="false"
  >
    <path
      d="M640 -20 C 560 120, 760 210, 700 330 S 520 520, 640 720"
      fill="none"
      stroke="rgba(245,197,24,.55)"
      strokeWidth="2"
    />
    <path
      d="M-20 560 C 160 470, 300 640, 470 600 S 760 480, 1020 560"
      fill="none"
      stroke="rgba(255,255,255,.14)"
      strokeWidth="2"
    />
    <path
      d="M820 -20 C 980 140, 880 300, 1020 420"
      fill="none"
      stroke="rgba(183,140,240,.35)"
      strokeWidth="2"
    />
    <circle cx="700" cy="330" r="7" fill="#2a9d68" />
    <circle cx="604" cy="150" r="5" fill="#8EC5FF" />
    <circle cx="470" cy="600" r="6" fill="#2a9d68" />
    <circle cx="660" cy="560" r="4" fill="#8EC5FF" />
    <circle cx="905" cy="260" r="4" fill="#2a9d68" />
  </svg>
);
