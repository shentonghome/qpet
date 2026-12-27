// Painted emblems on the enamel buttons in the mobile home.
const art={
  feed:'<path d="M6 16c0-3 2-6 5-6 1-6 9-6 10 0 3 0 5 2 5 6" fill="#ebb25e"/><path d="M9 13h1m5-4h1m3 4h1" stroke="#97552e"/><path d="M7 15h18q2 0 2.5 2L30 25c-4 3-24 3-28 0l2.5-8Q5 15 7 15Z" fill="#f39665"/><path d="M5 17h22" stroke="#ffdfaa" stroke-width="1.4"/><path d="M10 22q4-5 9-1l3-2v5l-3-2q-5 4-9 0Z" fill="#fff6cd" stroke-width="1.2"/>',
  water:'<path d="M16 2c-3 5-10 11-10 17a10 10 0 0 0 20 0c0-6-7-12-10-17Z" fill="#80caeb"/><path d="M10 18q0-2 3-5" stroke="#fffbef" stroke-width="2.8"/><path d="M11 24q6 4 11-1" stroke="#4ba0cc" stroke-width="2.1"/><path d="M25 6v6m-3-3h6" stroke-width="1.6"/>',
  pet:'<path d="M5 19v-8a2 2 0 0 1 4 0v5V7a2 2 0 0 1 4 0v8V5a2 2 0 0 1 4 0v10V8a2 2 0 0 1 4 0v11l3-3c3-3 6 0 4 3l-5 7c-3 4-10 5-14 1Z" fill="#ffc68d"/><path d="M24 11c-7-5-1-9 0-5 2-4 8-1 0 5Z" fill="#ef8886" stroke-width="1.4"/><path d="M10 21q4 1 5 4" stroke="#d58557"/>',
  paw:'<g fill="#f29a96" transform="rotate(-12 16 16)"><ellipse cx="6" cy="13" rx="3" ry="4"/><ellipse cx="13" cy="7.5" rx="3" ry="4.5"/><ellipse cx="21" cy="8" rx="3" ry="4.5"/><ellipse cx="27" cy="14.5" rx="3" ry="4"/><path d="M16 26c-4 0-9 4-10-2-1-4 3-5 5-8q5-6 10 0c2 3 6 4 5 8-1 6-6 2-10 2Z"/><path d="m11 21 2-2" stroke="#ffdfcf" stroke-width="2.5"/></g>',
  chat:'<path d="M15 4Q2 4 2 15q0 6 6 9l-1 5 8-3c9 0 15-4 15-11Q30 4 15 4Z" fill="#ffdf97"/><path d="M16 21c-1-1-7-4-7-8 0-4 5-5 7-1 2-4 7-3 7 1 0 4-6 7-7 8Z" fill="#ef7374" stroke-width="1.45"/>',
  blanket:'<path d="M4 10q0-5 5-5h17q3 0 3 4v15q0 3-3 3H8q-5 0-5-5Z" fill="#a8bae6"/><path d="M3 9c0-6 5-6 10-4v9c-6-2-10-1-10 2Z" fill="#fff6d9"/><path d="M3 21q1-5 9-3l17 .2V24H8q-4 0-5-3Z" fill="#ffe0ac"/><path d="m21 7 1.5 3L26 11l-3 2v3l-2-1.5-3 1.5.5-3-2.5-2 3-.7Z" fill="#fff6ce" stroke-width="1.2"/>',
  tidy:'<path d="m16 16 8-12q2-3 4-1t-1 4l-8 11Z" fill="#cf8056"/><path d="M17 12c-8 1-5 10-14 10 1 4 9 8 17 6l4-11Z" fill="#ffcd76"/><path d="m17 12 7 5-3 4-7-6Z" fill="#d77767"/><path d="M13 21q-2 4-5 5m9-3-3 5"/><path d="M7 4 8 8l3 1-3 1-1 4-1-4-3-1 3-1Z" fill="#fff7d9" stroke-width="1.1"/>',
  home:'<path d="M6 14v11h20V14L16 5Z" fill="#ffdfa4"/><path d="M2 15 14 4q2-1.8 4 0l12 11-3 3L16 8 5 18Z" fill="#dc715b"/><path d="M11 26v-6a5 5 0 0 1 10 0v6" fill="#a46648"/><circle cx="18" cy="21" r=".6" fill="#ffe9ac"/>',
  heart:'<path d="m16 28-3-2C3 19 1 14 3 9a7.5 7.5 0 0 1 13-2 7.5 7.5 0 0 1 13 2c2 5 0 10-10 17Z" fill="#e25d71"/><path d="M6.8 11a3 3 0 0 1 3-3" stroke="#ffe9de" stroke-width="2.2"/><path d="M6 16h5l2.3-4.4L17 21l3-7 2 2h4" stroke="#ffecc2" stroke-width="1.9"/>',
  watch:'<path d="M2 16C5 10 10 7 16 7s11 3 14 9c-3 6-8 9-14 9S5 22 2 16Z" fill="#fff7de"/><circle cx="16" cy="16" r="6.5" fill="#79b6bd"/><circle cx="16" cy="16" r="3" fill="#80432f"/><circle cx="18" cy="13.5" r="1.9" fill="#fff" stroke="none"/><path d="m7 7-2-3m11 0V1m9 6 2-3"/>',
  view:'<path d="m2 19 14 8 14-8" fill="#a2b69a"/><path d="M2 13 16 5l14 8-14 8Z" fill="#ffd59a"/><path d="M9 13l7-4 7 4-7 4z" fill="#e88364"/>',
  brush:'<path d="M9 28v-7h8v7l-4 2Z" fill="#ad6a47"/><path d="m11 17 1-5 13 5 4 3c-2 9-12 8-18-3Z" fill="#efc075"/><path d="M4 14V6q0-2 2-2h14q2 0 2 2v8Z" fill="#ffe1af"/><path d="M4 13v6q0 2 2 2h14q2 0 2-2v-6Z" fill="#9dcac1"/><path d="M4 9V5h18v5l-4-1-1 3-4-4-3 2Z" fill="#e57475"/>',
  pin:'<path d="M16 29C12 24 5 19 5 13a11 11 0 1 1 22 0c0 6-7 11-11 16Z" fill="#f68d7d"/><circle cx="16" cy="13" r="5" fill="#fff4d0"/>',
  turn:'<path d="M24 9a11 11 0 1 0 2 10M25 3v8h-8" stroke-width="2.7"/>',
  undo:'<path d="M11 6 4 13l7 7M5 13h14a8 8 0 0 1 8 8v4" stroke-width="2.5"/>',
  storage:'<path d="M5 13h22v14H5Z" fill="#ffd89c"/><path d="M3 8h26v7H3Z" fill="#df976c"/><path d="M13 18h6v3h-6Z" fill="#fffad6"/><path d="M4 8 9 4h14l5 4"/>',
  check:'<path d="m6 16 6 6L26 8" stroke-width="3.2"/>',
  next:'<path d="m12 7 9 9-9 9" stroke-width="3"/>',
  prev:'<path d="m20 7-9 9 9 9" stroke-width="3"/>',
  cancel:'<path d="m8 8 16 16M24 8 8 24" stroke-width="3"/>',
  add:'<path d="M16 5v22M5 16h22" stroke-width="3"/>'
};
export function charm(id){
  return '<svg aria-hidden="true" width="28" height="28" viewBox="0 0 32 32" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round" stroke-linecap="round" fill="none">'+art[id]+'</svg>';
}
