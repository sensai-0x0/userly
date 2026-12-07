const glyphs = {
  brand: 'M4 5.5 12 2l8 3.5v12L12 22l-8-4.5z M4 5.5l8 4 8-4 M12 9.5V22 M8 7.5l8-3.5',
  home: 'M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3z',
  intake: 'M7 3h7l4 4v14H6V3z M14 3v5h4 M9 12h6 M9 16h6',
  repo: 'M4 5h6l2 2h8v12H4z M9 11l-2 2 2 2 M15 11l2 2-2 2',
  graph: 'M7 8l8 3 M7 16l8-3 M6 9v6 M4 5h4v4H4z M4 15h4v4H4z M15 10h5v5h-5z',
  drafts: 'm5 15-1 5 5-1L21 7l-4-4z M14 6l4 4 M12 20h8',
  check: 'M12 3 4 6v6c0 4 3 7 8 9 5-2 8-5 8-9V6z M8 12l3 3 5-6',
  compass: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0z M16 8l-2 6-6 2 2-6z',
  book: 'M12 6c-2-2-5-2-9-2v15c4 0 7 0 9 2 2-2 5-2 9-2V4c-4 0-7 0-9 2v15',
  flask: 'M9 3h6 M10 3v7l-6 9a1 1 0 0 0 1 2h14a1 1 0 0 0 1-2l-6-9V3 M7 16h10',
  list: 'M4 6h16 M4 12h16 M4 18h16',
  server: 'M4 4h16v7H4z M4 13h16v7H4z M7 7.5h.01 M7 16.5h.01 M11 7.5h5 M11 16.5h5',
  search: 'M15.5 10a5.5 5.5 0 1 1-11 0 5.5 5.5 0 1 1 11 0z M14 14l5.5 5.5',
  arrow: 'M4 12h15 M13 6l6 6-6 6',
  chevron: 'm9 5 7 7-7 7',
  close: 'm6 6 12 12 M18 6 6 18',
  info: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0z M12 11v5 M12 8h.01',
  done: 'm5 12 4 4L19 6',
  wand: 'm4 20 2 2L20 8l-2-2z M13 11l2 2 M7 3v6 M4 6h6 M20 14v6 M17 17h6',
  spark: 'M12 2l2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z',
  cycle: 'M4 12a8 8 0 0 1 14-5.3 M20 3v4h-4 M20 12a8 8 0 0 1-14 5.3 M4 21v-4h4',
  map: 'M9 4 3 6.5v13L9 17l6 3 6-2.5v-13L15 7z M9 4v13 M15 7v13',
  lock: 'M6 11h12v9H6z M8.5 11V8a3.5 3.5 0 0 1 7 0v3',
  ring: 'M18 12a6 6 0 1 1-12 0 6 6 0 1 1 12 0z',
  target: 'M19 12a7 7 0 1 1-14 0 7 7 0 1 1 14 0z M14.5 12a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0z',
  clock: 'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0z M12 8v4l3 2',
  refresh: 'M20 11a8 8 0 0 0-14.5-4.5L4 8 M4 4v4h4 M4 13a8 8 0 0 0 14.5 4.5L20 16 M20 20v-4h-4',
  mic: 'M9 6a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0z M5.5 11a6.5 6.5 0 0 0 13 0 M12 17.5V21 M9 21h6',
  stop: 'M7 7h10v10H7z',
  sun: 'M12 4V2 M12 22v-2 M4 12H2 M22 12h-2 M5.6 5.6 4.2 4.2 M19.8 19.8l-1.4-1.4 M18.4 5.6l1.4-1.4 M4.2 19.8l1.4-1.4 M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0z',
  moon: 'M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5 8.5 8.5 0 1 0 20.5 14.5z',
} as const;

export type IconName = keyof typeof glyphs;

export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round"><path d={glyphs[name]} /></svg>;
}
