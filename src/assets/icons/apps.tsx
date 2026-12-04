import type { ReactNode, SVGProps } from 'react';

/**
 * The app-switcher icons. Each one is drawn here in two or more colours so the
 * grid reads like a launcher, not a row of line icons. None is a Google mark.
 * They are decorative: the tile's name is the accessible label.
 */

type IconProps = SVGProps<SVGSVGElement>;

function Frame({ children, ...props }: IconProps & { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="24"
      height="24"
      fill="none"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      {children}
    </svg>
  );
}

export function AppsGridIcon(props: IconProps) {
  return (
    <Frame {...props}>
      {[5, 12, 19].map((cy) =>
        [5, 12, 19].map((cx) => (
          <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="1.9" fill="currentColor" />
        ))
      )}
    </Frame>
  );
}

export function EmailAppIcon(props: IconProps) {
  return (
    <Frame {...props}>
      <rect x="2.5" y="5" width="19" height="14" rx="2.5" fill="#EA4335" />
      <path d="M3.5 7.2 12 13l8.5-5.8" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M2.5 8.5v8A2.5 2.5 0 0 0 5 19h1.2V9.4L2.5 7.2Z" fill="#C5221F" opacity=".55" />
    </Frame>
  );
}

export function CalendarAppIcon(props: IconProps) {
  return (
    <Frame {...props}>
      <rect x="2.5" y="4" width="19" height="17" rx="2.5" fill="#1A73E8" />
      <path d="M2.5 9h19" stroke="#fff" strokeWidth="1.6" />
      <path d="M7 2.6v3M17 2.6v3" stroke="#174EA6" strokeWidth="2" strokeLinecap="round" />
      <rect x="6" y="11.5" width="12" height="7" rx="1.5" fill="#fff" />
      <text x="12" y="17.4" textAnchor="middle" fontSize="6.4" fontWeight="700" fill="#1A73E8">
        31
      </text>
    </Frame>
  );
}

export function DriveAppIcon(props: IconProps) {
  return (
    <Frame {...props}>
      <path d="M8.6 3h6.8l6 10.4H14.6L8.6 3Z" fill="#FBBC04" />
      <path d="M8.6 3 2.6 13.4 6 19.3l6-10.4L8.6 3Z" fill="#34A853" />
      <path d="M6 19.3h12l3.4-5.9H9.4L6 19.3Z" fill="#4285F4" />
    </Frame>
  );
}

export function MeetAppIcon(props: IconProps) {
  return (
    <Frame {...props}>
      <rect x="2.5" y="6" width="13" height="12" rx="2.5" fill="#00832D" />
      <path d="M15.5 10.4 21.5 7v10l-6-3.4v-3.2Z" fill="#00AC47" />
      <rect x="5.5" y="9" width="4.4" height="6" rx="1" fill="#fff" opacity=".92" />
    </Frame>
  );
}

export function ClassroomAppIcon(props: IconProps) {
  return (
    <Frame {...props}>
      <rect x="2.5" y="4" width="19" height="16" rx="2.5" fill="#F4B400" />
      <circle cx="12" cy="10" r="3" fill="#fff" />
      <path d="M6.5 18c.6-2.6 2.8-4 5.5-4s4.9 1.4 5.5 4H6.5Z" fill="#fff" />
      <path d="M12 2.2 3 6l9 3.8L21 6l-9-3.8Z" fill="#188038" opacity=".9" />
    </Frame>
  );
}

export function AccountAppIcon(props: IconProps) {
  return (
    <Frame {...props}>
      <circle cx="12" cy="12" r="9.4" fill="#7B1FA2" />
      <circle cx="12" cy="9.4" r="3.1" fill="#fff" />
      <path d="M5.8 18.6c.9-2.9 3.2-4.4 6.2-4.4s5.3 1.5 6.2 4.4A9.4 9.4 0 0 1 12 21.4a9.4 9.4 0 0 1-6.2-2.8Z" fill="#fff" />
    </Frame>
  );
}

export function ReportIssueAppIcon(props: IconProps) {
  return (
    <Frame {...props}>
      <path d="M6 21V3.8" stroke="#5F6368" strokeWidth="2" strokeLinecap="round" />
      <path d="M7 4.3c2.4-1.4 4.6 1.2 7 .2 1.2-.5 2.3-.2 3.2.3v7.4c-1-.5-2-.8-3.2-.3-2.4 1-4.6-1.6-7-.2V4.3Z" fill="#EA4335" />
      <circle cx="18.4" cy="17.6" r="2.4" fill="#FBBC04" />
    </Frame>
  );
}
