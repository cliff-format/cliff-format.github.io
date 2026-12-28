export const icons = {
  important: { body: '<path d="M5 3h14a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H9l-5 4v-4a2 2 0 0 1-2-2V6a3 3 0 0 1 3-3Z"/><path d="M12 7v4m0 3v.2"/>' },
  caution: { body: '<path d="M8 2h8l6 6v8l-6 6H8l-6-6V8Z"/><path d="M12 7v6m0 3v.2"/>' },
  panelLeft: { body: '<rect x="2.5" y="4" width="19" height="16" rx="3"/><path d="M9 4v16M5.6 8v.1M5.6 12v.1M5.6 16v.1"/>' },
  panelRight: { body: '<rect x="2.5" y="4" width="19" height="16" rx="3"/><path d="M15 4v16M6 9h5.5M6 12h4M6 15h5.5"/>' },
  info: { body: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v.25"/>' },
  warning: { body: '<path d="M10.3 4.1a2 2 0 0 1 3.4 0l8 13.9a2 2 0 0 1-1.7 3H4a2 2 0 0 1-1.7-3Z"/><path d="M12 9v4m0 3v.25"/>' },
  monitor: { body: '<rect x="2" y="4" width="20" height="14" rx="3"/><path d="M12 18v3m-4 0h8"/>' },
  type: { body: '<path d="M4 8V5h16v3m-8-3v15m-4 0h8"/>' },
  home: { body: '<path d="m3 10 9-7 9 7v9a2 2 0 0 1-2 2h-4v-7H9v7H5a2 2 0 0 1-2-2Z"/>' },
  menu: { body: '<path d="M3.5 5.5h17"/><path d="M3.5 12h17"/><path d="M3.5 18.5h17"/>' },
  workflow: { body: '<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/><path d="M6.5 10v4A3.5 3.5 0 0 0 10 17.5h4"/>' },
  package: { body: '<path d="m12 2 9 5v10l-9 5-9-5V7Zm0 10 9-5m-9 5L3 7m9 5v10M7.5 4.5l9 5"/>' },
  download: { body: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>' },
  github: {
    fill: "currentColor",
    stroke: "none",
    body: '<path d="M12 .7a11.3 11.3 0 0 0-3.57 22.02c.56.1.77-.24.77-.54v-2.1c-3.13.68-3.79-1.33-3.79-1.33-.51-1.3-1.25-1.65-1.25-1.65-1.02-.7.08-.69.08-.69 1.13.08 1.73 1.16 1.73 1.16 1 1.72 2.63 1.22 3.27.94.1-.73.39-1.22.71-1.5-2.5-.29-5.13-1.25-5.13-5.56 0-1.23.44-2.23 1.15-3.02-.11-.29-.5-1.43.11-2.98 0 0 .94-.3 3.09 1.15a10.7 10.7 0 0 1 5.63 0c2.14-1.45 3.08-1.15 3.08-1.15.62 1.55.23 2.69.11 2.98.72.79 1.15 1.79 1.15 3.02 0 4.32-2.63 5.26-5.14 5.54.4.35.76 1.03.76 2.08v3.08c0 .3.2.65.78.54A11.3 11.3 0 0 0 12 .7Z"/>',
  },
  arrowRight: { body: '<path d="M5 12h14M13 6l6 6-6 6"/>' },
  globe: {
    body: '<circle cx="12" cy="12" r="8.25"/><path d="M3.75 12h16.5"/><ellipse cx="12" cy="12" rx="4.1" ry="8.25"/>',
  },
  folder: { body: '<path d="M2 6a2 2 0 0 1 2-2h5l3 3h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2zM2 10h20"/>' },
  terminal: { body: '<path d="m4 5 7 7-7 7m9 0h7"/>' },
  file: {
    body: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5Z"/><path d="M14 3v5h5"/>',
  },
  check: { strokeWidth: "2", body: '<path d="m5 12.5 4.2 4.2L19 7"/>' },
  layers: {
    body: '<path d="m12 3 8 4.5-8 4.5-8-4.5L12 3Z"/><path d="m4 12 8 4.5 8-4.5"/><path d="m4 16.5 8 4.5 8-4.5"/>',
  },
  lines: { body: '<path d="M4 6h16M4 11h11M4 16h7"/><path d="m15 14 4 4-4 1 1-4"/>' },
  tag: {
    body: '<path d="M20.6 13.6 13.6 20.6a2 2 0 0 1-2.8 0L3 12.8V3h9.8l7.8 7.8a2 2 0 0 1 0 2.8Z"/><circle cx="7.5" cy="7.5" r="1.2"/>',
  },
  sparkle: {
    body: '<path d="m12 3 1.7 5.5L19 10l-5.3 1.5L12 17l-1.7-5.5L5 10l5.3-1.5L12 3Z"/><path d="m18.7 15 .8 2.3 2.3.7-2.3.8-.8 2.2-.8-2.2-2.2-.8 2.2-.7.8-2.3Z"/>',
  },
  database: {
    body: '<ellipse cx="12" cy="6.5" rx="7" ry="3"/><path d="M5 6.5v5c0 1.7 3.1 3 7 3s7-1.3 7-3v-5"/><path d="M5 11.5v5c0 1.7 3.1 3 7 3s7-1.3 7-3v-5"/>',
  },
  code: {
    body: '<path d="M8 4H6a2 2 0 0 0-2 2v3a2 2 0 0 1-2 2 2 2 0 0 1 2 2v3a2 2 0 0 0 2 2h2"/><path d="M16 4h2a2 2 0 0 1 2 2v3a2 2 0 0 0 2 2 2 2 0 0 0-2 2v3a2 2 0 0 1-2 2h-2"/>',
  },
  trend: { strokeWidth: "1.8", body: '<path d="M4 17 10 11l4 4 6-7"/><path d="M15 8h5v5"/>' },
  sun: {
    body: '<circle cx="12" cy="12" r="4.1"/><path d="M12 2.4v2.1M12 19.5v2.1M2.4 12h2.1M19.5 12h2.1M5.2 5.2l1.5 1.5M17.3 17.3l1.5 1.5M18.8 5.2l-1.5 1.5M6.7 17.3l-1.5 1.5"/>',
  },
  moon: { body: '<path d="M20.2 14.1A8.4 8.4 0 0 1 9.9 3.8a8.6 8.6 0 1 0 10.3 10.3Z"/>' },
  copy: {
    body: '<rect x="9" y="9" width="11" height="11" rx="2.5"/><path d="M15 5.5A2.5 2.5 0 0 0 12.5 3H6a3 3 0 0 0-3 3v6.5A2.5 2.5 0 0 0 5.5 15"/>',
  },
  search: {
    body: '<circle cx="11" cy="11" r="6.75"/><path d="m16 16 4.5 4.5"/>',
  },
  x: { body: '<path d="m6 6 12 12M18 6 6 18"/>' },
  arrowLeft: { body: '<path d="M19 12H5M11 6l-6 6 6 6"/>' },
  arrowUp: { body: '<path d="M12 19V5M6 11l6-6 6 6"/>' },
  chevronDown: { body: '<path d="m6 9 6 6 6-6"/>' },
  link: {
    body: '<path d="M10 13.5a4 4 0 0 0 5.7 0l2.8-2.8a4 4 0 0 0-5.7-5.7L11.4 6.4"/><path d="M14 10.5a4 4 0 0 0-5.7 0l-2.8 2.8a4 4 0 0 0 5.7 5.7l1.4-1.4"/>',
  },
  clock: { body: '<circle cx="12" cy="12" r="8.25"/><path d="M12 7.5V12l3 2"/>' },
  rss: { body: '<path d="M5 11a8 8 0 0 1 8 8M5 5a14 14 0 0 1 14 14"/><circle cx="5.5" cy="18.5" r="1" fill="currentColor" stroke="none"/>' },
  book: {
    body: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H19v15H6.5A2.5 2.5 0 0 0 4 20.5v-15Z"/><path d="M4 20.5A2.5 2.5 0 0 1 6.5 18H19"/><path d="M8 7.5h7M8 11h5"/>',
  },
  external: { body: '<path d="M14 4h6v6M20 4l-9 9M18 13v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h5"/>' },
} satisfies Record<string, { body: string; fill?: string; stroke?: string; strokeWidth?: string }>;
