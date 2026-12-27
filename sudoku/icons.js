// All marks share the same 24-unit grid.
const paths = {
  books: '<rect x="3" y="4" width="4" height="16" rx="1"/><rect x="7" y="4" width="4" height="16" rx="1"/><path d="m13 5 4-1 4 15-4 1zM7 8h4M3 16h4m9-1 3.5-1"/>',
  upload: '<path d="M12 15V3m-5 5 5-5 5 5M4 14v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/>',
  moon: '<path d="M21 13A9 9 0 0 1 11 3a9.1 9.1 0 1 0 10 10Z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5"/>',
  level: '<path stroke-width="3.5" d="M4 19v-4m8 4V9m8 10V4"/>',
  down: '<path stroke-width="2" d="m6 9 6 6 6-6"/>',
  clock: '<circle cx="12" cy="13.5" r="8"/><path d="M10 2h4m-2 0v3.5m0 4v4l3 2M18 7.5l1.8-1.8"/>',
  pause: '<path d="M8 6v12m8 0V6" stroke-width="3.6"/>',
  play: '<path d="M6 4.5a1 1 0 0 1 1.5-.9l13 7.5a1 1 0 0 1 0 1.8l-13 7.5a1 1 0 0 1-1.5-.9z" fill="currentColor"/>',
  pen: '<path d="m14.5 5.5 4 4M4 20l9-1.5 5.5-9-4-4-9 5.5zM4 20l6.3-6.3M14.5 5.5l2.6-2.6 4 4-2.6 2.6"/><circle cx="11.5" cy="12.5" r="1.5"/>',
  pencil: '<path d="m4.5 14.5 11-11a2 2 0 0 1 2.9 0l2.1 2.1a2 2 0 0 1 0 2.9l-11 11L3 21zM14 5l5 5M4.5 14.5l5 5"/>',
  auto: '<path d="M3 21l4.8-1.4L18 9.4 14.6 6 4.4 16.2zM12.5 8.1l3.4 3.4M6 3v5M3.5 5.5h5M19.5 14v6m-3-3h6M19 2v3m-1.5-1.5h3"/>',
  undo: '<path d="M9 4 3.5 9.5 9 15m-5.5-5.5H15a5.5 5.5 0 1 1 0 11h-3"/>',
  eraser: '<path d="M7 20 2.8 15.8a2 2 0 0 1 0-2.8l9.5-9.5a2 2 0 0 1 2.8 0l5.4 5.4a2 2 0 0 1 0 2.8L12.2 20H7Zm6.8-2L5.6 9.9M11 20h10"/>',
  bulb: '<path d="M9 17c0-4-4-4.4-4-9a7 7 0 0 1 14 0c0 4.6-4 5-4 9zm0 2.5h6m-4 2.7h2M12 17v-6l-2-2m2 2 2-2"/>',
  x: '<path d="m6 6 12 12M18 6 6 18"/>',
  check: '<path d="m4 12 5 5L20 6" stroke-width="2.5"/>',
  file: '<path d="M5 4q0-2 2-2h7l5 5v13q0 2-2 2H7q-2 0-2-2zM13 2v6h6m-5 5H9m6 4H9"/>',
  refresh: '<path d="M4 5v6h6M4 11a8.5 8.5 0 1 1 1 6"/>',
  shuffle: '<path d="M3 6h2c5 0 8 12 13 12h3m-3-3 3 3-3 3M3 18h2q2 0 4-3m5-6q2-3 4-3h3m-3-3 3 3-3 3"/>'
}
export function icon(name) {
  return '<svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none">'+paths[name]+'</svg>'
}
