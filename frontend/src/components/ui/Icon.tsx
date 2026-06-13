import type { ReactElement, SVGProps } from 'react';

export type IconName =
  | 'home'
  | 'orders'
  | 'categories'
  | 'products'
  | 'offers'
  | 'employees'
  | 'reports'
  | 'analytics'
  | 'complaints'
  | 'qr'
  | 'settings'
  | 'restaurants'
  | 'plans'
  | 'subscriptions'
  | 'bell'
  | 'refresh'
  | 'globe'
  | 'moon'
  | 'sun'
  | 'logout'
  | 'calendar'
  | 'clock'
  | 'user'
  | 'eye'
  | 'eyeOff'
  | 'shield'
  | 'sparkles'
  | 'external'
  | 'search'
  | 'chevronLeft'
  | 'menu'
  | 'check'
  | 'warning'
  | 'utensils';

const paths: Record<IconName, ReactElement> = {
  home: <><path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10.5V20h13v-9.5"/><path d="M9.5 20v-6h5v6"/></>,
  orders: <><path d="M7 3.8h10a2 2 0 0 1 2 2V21l-3-1.7-3 1.7-3-1.7-3 1.7V5.8a2 2 0 0 1 2-2Z"/><path d="M9 8h6"/><path d="M9 12h6"/><path d="M9 16h4"/></>,
  categories: <><rect x="3.5" y="4" width="7" height="7" rx="2"/><rect x="13.5" y="4" width="7" height="7" rx="2"/><rect x="3.5" y="14" width="7" height="7" rx="2"/><rect x="13.5" y="14" width="7" height="7" rx="2"/></>,
  products: <><path d="M7 8.5c0-2.2 1.8-4 4-4h2c2.2 0 4 1.8 4 4"/><path d="M5.5 8h13l-1 11.5a2 2 0 0 1-2 1.8h-7a2 2 0 0 1-2-1.8L5.5 8Z"/><path d="M9 12h6"/></>,
  offers: <><path d="M4 12.5 12.5 4H20v7.5L11.5 20a2.1 2.1 0 0 1-3 0L4 15.5a2.1 2.1 0 0 1 0-3Z"/><path d="M16.5 7.5h.01"/><path d="M8.5 15.5l7-7"/><path d="M8.5 9.5h.01"/><path d="M15.5 15.5h.01"/></>,
  employees: <><path d="M16 20v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 18.5V20"/><circle cx="10" cy="7.5" r="3.5"/><path d="M21 20v-1.4a3.1 3.1 0 0 0-2.4-3"/><path d="M16.8 4.4a3.3 3.3 0 0 1 0 6.2"/></>,
  reports: <><path d="M7 3.5h7l4 4V20a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 20V5A1.5 1.5 0 0 1 7.5 3.5Z"/><path d="M14 3.5V8h4.5"/><path d="M9 13h6"/><path d="M9 17h5"/></>,
  analytics: <><path d="M4 20V4"/><path d="M4 20h16"/><rect x="7" y="11" width="3" height="6" rx="1"/><rect x="12" y="7" width="3" height="10" rx="1"/><rect x="17" y="9" width="3" height="8" rx="1"/></>,
  complaints: <><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v7A2.5 2.5 0 0 1 17.5 15H11l-5 5v-5A2 2 0 0 1 4 13V5.5Z"/><path d="M8 7.5h8"/><path d="M8 11h5"/></>,
  qr: <><rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><path d="M14 14h2v2h-2z"/><path d="M18 14h2v6h-6v-2h4z"/><path d="M14 18h2"/></>,
  settings: <><path d="M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z"/><path d="M19.4 15a1.8 1.8 0 0 0 .35 2l.05.05a2 2 0 0 1-2.83 2.83l-.05-.05a1.8 1.8 0 0 0-2-.35 1.8 1.8 0 0 0-1.1 1.65V21a2 2 0 0 1-4 0v-.08a1.8 1.8 0 0 0-1.1-1.65 1.8 1.8 0 0 0-2 .35l-.05.05a2 2 0 0 1-2.83-2.83l.05-.05a1.8 1.8 0 0 0 .35-2 1.8 1.8 0 0 0-1.65-1.1H3a2 2 0 0 1 0-4h.08a1.8 1.8 0 0 0 1.65-1.1 1.8 1.8 0 0 0-.35-2l-.05-.05A2 2 0 0 1 7.16 3.7l.05.05a1.8 1.8 0 0 0 2 .35A1.8 1.8 0 0 0 10.3 2.45V2.4a2 2 0 0 1 4 0v.08a1.8 1.8 0 0 0 1.1 1.65 1.8 1.8 0 0 0 2-.35l.05-.05a2 2 0 0 1 2.83 2.83l-.05.05a1.8 1.8 0 0 0-.35 2 1.8 1.8 0 0 0 1.65 1.1H21a2 2 0 0 1 0 4h-.08A1.8 1.8 0 0 0 19.4 15Z"/></>,
  restaurants: <><path d="M4 21V8l8-5 8 5v13"/><path d="M9 21v-7h6v7"/><path d="M8 10h.01"/><path d="M12 10h.01"/><path d="M16 10h.01"/></>,
  plans: <><path d="M12 3.5 20.5 8 12 12.5 3.5 8 12 3.5Z"/><path d="m20.5 12-8.5 4.5L3.5 12"/><path d="m20.5 16-8.5 4.5L3.5 16"/></>,
  subscriptions: <><rect x="3.5" y="5" width="17" height="14" rx="3"/><path d="M3.5 9h17"/><path d="M7.5 14h4"/><path d="M15 14h2"/></>,
  bell: <><path d="M18 8a6 6 0 1 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/></>,
  refresh: <><path d="M20 12a8 8 0 0 1-14.5 4.7"/><path d="M4 18v-5h5"/><path d="M4 12A8 8 0 0 1 18.5 7.3"/><path d="M20 6v5h-5"/></>,
  globe: <><circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3a13.5 13.5 0 0 1 0 18"/><path d="M12 3a13.5 13.5 0 0 0 0 18"/></>,
  moon: <path d="M21 14.2A8.4 8.4 0 0 1 9.8 3a7 7 0 1 0 11.2 11.2Z"/>,
  sun: <><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></>,
  logout: <><path d="M10 17l5-5-5-5"/><path d="M15 12H3"/><path d="M21 5v14a2 2 0 0 1-2 2h-5"/><path d="M14 3h5a2 2 0 0 1 2 2"/></>,
  calendar: <><rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M8 3v4"/><path d="M16 3v4"/><path d="M3.5 9.5h17"/></>,
  clock: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
  user: <><circle cx="12" cy="8" r="4"/><path d="M4.5 21a7.5 7.5 0 0 1 15 0"/></>,
  eye: <><path d="M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12s-3.5 6.5-9.5 6.5S2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="3"/></>,
  eyeOff: <><path d="M3 3l18 18"/><path d="M10.6 5.7A9.8 9.8 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a15.3 15.3 0 0 1-3.1 4.1"/><path d="M6.2 6.7C3.8 8.3 2.5 12 2.5 12s3.5 6.5 9.5 6.5a9.3 9.3 0 0 0 4.1-.9"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></>,
  shield: <><path d="M12 3 20 6v6c0 5-3.4 8-8 9-4.6-1-8-4-8-9V6l8-3Z"/><path d="m9 12 2 2 4-5"/></>,
  sparkles: <><path d="M12 3l1.6 4.4L18 9l-4.4 1.6L12 15l-1.6-4.4L6 9l4.4-1.6L12 3Z"/><path d="M19 14l.8 2.2L22 17l-2.2.8L19 20l-.8-2.2L16 17l2.2-.8L19 14Z"/><path d="M5 14l.8 2.2L8 17l-2.2.8L5 20l-.8-2.2L2 17l2.2-.8L5 14Z"/></>,
  external: <><path d="M14 4h6v6"/><path d="M20 4 10 14"/><path d="M20 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h4"/></>,
  search: <><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></>,
  chevronLeft: <path d="m14 6-6 6 6 6"/>,
  menu: <><path d="M4 7h16"/><path d="M4 12h16"/><path d="M4 17h16"/></>,
  check: <path d="m5 12 4 4 10-10"/>,
  warning: <><path d="M12 3 22 20H2L12 3Z"/><path d="M12 9v5"/><path d="M12 17h.01"/></>,
  utensils: <><path d="M7 3v8"/><path d="M4 3v4a3 3 0 0 0 6 0V3"/><path d="M7 11v10"/><path d="M17 3v18"/><path d="M14 3c0 5 3 7 3 7"/></>,
};

export function Icon({ name, className = '', ...props }: SVGProps<SVGSVGElement> & { name: IconName }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`h-5 w-5 ${className}`}
      {...props}
    >
      {paths[name]}
    </svg>
  );
}

export function isIconName(value: unknown): value is IconName {
  return typeof value === 'string' && value in paths;
}
