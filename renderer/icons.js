// Small two-tone line drawings sized for the transparent 240px window.
const paths = {
  nook:'<path d="m2 11 10-9 10 9-2 1v8H4v-8z" fill="#ffc778"/><path d="M8 20v-5a4 4 0 0 1 8 0v5" fill="#fff5e5"/>',
  friends:'<path d="m2 7 4 2h4l4-2v8a6 6 0 0 1-12 0z" fill="#ffc48e"/><path d="M14 16c9 1 8-12 3-12h-7L7 1 5 8" fill="#e1d6ff"/><path d="M6 14h.1M10 14h.1"/>',
  shake_hands:'<path d="m3 12 6-5h4l8 6-6 6a4 4 0 0 1-5-.2L3 12ZM14 8l-4 4q-1 1-3-1l4-5q1-1 4 0l5 4M10 16l3 3m0-6 4 4" fill="#ffd9be"/>',
  fortune:'<path d="m12 2 10 10-10 10L2 12Z" fill="#fa967a"/><path d="M8 11h8v3H8zm2-2h4m-2 2v5"/>',
  stroll: '<path d="M2 18l6-11 4 6 3-5 7 10z" fill="#c6e5c3"/><circle cx="14" cy="4" r="2" fill="#ffcb73"/><path d="M6 21c11-2-1-3 8-6" stroke-width="1.8"/>',
  yarn: '<circle cx="11" cy="11" r="8" fill="#ffaaa1"/><path d="M5 6q8 0 13 8M3 9q9 0 13 8M4 12q6 0 9 6M9 6l4-2M13 8l4-2M16 11l3-1M7 14l-1 2M15 18q3 4 7 1"/>',
  blanket: '<path d="M3 6q8-6 18 0v12Q11 14 3 20ZM3 9q8-5 18 0"/><path d="M14 10a3 3 0 1 1-4 4 4 4 0 0 0 4-4Z"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  hand: '<path d="M6 12V6a1.6 1.6 0 0 1 3.2 0V4a1.6 1.6 0 1 1 3.2 0v1a1.6 1.6 0 1 1 3.2 0v2a1.6 1.6 0 1 1 3.2 0v7c0 10-11 10-14 4l-3-6q0-3 2.7-1L6 13M9 6v4m3.4-5v5m3.2-3v4"/>',
  wand: '<path d="m3 21 11-11m-8 9-2-2M14 10C10 2 22 0 21 6q-1 6-7 4Zm0 0q-4 9 4 8 5-5-4-8Z"/>',
  pom: '<circle cx="12" cy="12" r="8" fill="#ff987c"/><path d="M4 10q10 2 13 8M8 5q8 3 12 9M10 11l6-4M6 17l5-4M16 19q3 4 6 0"/>',
  duck: '<path fill="#ffcf59" d="M7 12a5 5 0 1 1 8 0q4 1 6-2 2 10-9 11Q3 20 4 14Z"/><path fill="#ff8c55" d="M6 8H2q0 4 5 3"/><path d="M10 15q4 4 7 0M9 7v.4"/>',
  box: '<path fill="#efb981" d="M3 8l9-5 9 5v9l-9 5-9-5Z"/><path d="M3 8l9 4 9-4m-9 4v9M8 6l8 4v4"/>',
  frisbee: '<ellipse cx="12" cy="12" rx="10" ry="6"/><ellipse cx="12" cy="10.5" rx="6" ry="3.2"/>',
  feed: '<path fill="#f9c383" d="M5 12C4 9 6 6 9 7c2-5 7-4 8 0 2 0 4 2 3 5Z"/><path d="M2 12h20l-3 7H5Z" fill="#fff2dc"/><path d="M10 15.5h4"/>',
  water:
    '<path fill="#9bd9e7" d="M12 2C9 7 5 10 5 14a7 7 0 0 0 14 0c0-4-4-7-7-12Z"/><path d="M8.5 14q0 3 3 3" stroke="white"/>',
  sleep: '<path fill="#c5bbf5" d="M16 20A9 9 0 0 1 10 3q-3 12 11 12-1 3-5 5Z"/><path d="M17 3v5m-2.5-2.5h5"/>',
  wake: '<circle fill="#ffcf62" cx="12" cy="12" r="5"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2"/>',
  bathe:
    '<path fill="#91d9c3" d="M2 11h20l-2 6-2 2H6l-2-2Z"/><path d="M6 21v-2m12 0v2M5 11a3 3 0 0 1 4-4 4 4 0 0 1 8 1q4 0 3 3"/><circle cx="5" cy="4" r="1.4"/>',
  heal: '<path fill="#ffb39d" d="M3 9q0-2 2-2h14q2 0 2 2v9q0 2-2 2H5q-2 0-2-2Z"/><path d="M8 7V5q0-2 2-2h4q2 0 2 2v2"/><path stroke="white" stroke-width="2.7" d="M9 13.5h6m-3-3v6"/>',
  scoop: '<path d="m14 10 6-7M7 6l10 9-5 6L2 12Z" fill="#e5ba7d"/><path d="m7 11-1 1m4 2-1 1m4 2-1 1"/>',
  play: '<circle cx="12" cy="12" r="9" fill="#fbd578"/><path d="M8 4q8 7-4 12m12 4Q8 13 20 8"/>',
  chat: '<path d="M4 21V7a3 3 0 0 1 3-3h11a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3H9Z"/><path d="M8 9h9m-9 4h5"/>',
  hud: '<path d="M3 10C-1 2 10 1 12 7c2-6 13-5 9 3l-9 11Z"/><path d="M5 12h4l2-3 2 6 2-3h4"/>',
  settings:
    '<path d="M3 6h18M3 17h18"/><g fill="#fff"><circle cx="9" cy="6" r="3"/><circle cx="16" cy="17" r="3"/></g>'
};
export const icon = (id) =>
  `<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">${paths[id] || ''}</svg>`;
export const handCursor = `<svg viewBox="0 0 64 64" aria-hidden="true">
<defs><linearGradient id="skin" x2=".32" y2="1"><stop stop-color="#fff1d9"/><stop offset="1" stop-color="#efad8a"/></linearGradient></defs>
<g stroke="#794c3e" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">
<path fill="url(#skin)" d="M22 52C12 46 9 38 5 31Q2 23 10 25L17 31 12 13C10 6 18 4 21 11L25 23 22 7C21 1 30 0 31 6L34 21 33 8C33 2 41 3 42 8L43 23 44 14Q46 8 51 14C54 25 53 40 45 51Z"/>
<path stroke="#d38d73" stroke-width="1.25" fill="none" d="M17 31q5 3 6 8M28 32q5-4 13-1M29 39q4 2 11-1"/>
<rect x="19" y="46" rx="5" width="30" height="13" fill="#61bba7"/><path stroke="#c1edd9" d="M24 49v6m6-6v6m13-6v6"/>
<circle fill="#ffd370" cx="37" cy="53" r="3.3"/></g></svg>`;
