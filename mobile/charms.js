// Painted emblems on the enamel buttons in the mobile home.
const art={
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
