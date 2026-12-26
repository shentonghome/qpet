// Small enamel illustrations. Everything is drawn in one 64-unit viewBox
// so a recipe and its ingredient counters share the same silhouette.
const leaf=(x,y,a,s=1)=>`<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})">
  <path d="M0 0Q-1-17 19-15Q19 1 0 0Z" fill="#8cae54" stroke="#5b7638"/>
  <path d="M1-1 13-11" fill="none" stroke="#dbe791" stroke-width="1.7"/></g>`;
const bloom=(x,y,s=1)=>`<g transform="translate(${x} ${y}) scale(${s})">
  <path d="M0-13C5-23 14-17 12-10C22-10 23-1 15 2C22 10 16 17 7 13C5 23-6 23-8 13C-16 17-22 9-15 2C-23-3-20-11-11-10C-13-19-4-22 0-13Z" fill="#fff8e1" stroke="#b4763d" stroke-width="2.1"/>
  <circle r="9" fill="#ffe9ab" stroke="none"/>
  <circle r="6.5" fill="#ffb832" stroke="#b66a2b" stroke-width="1.7"/>
  <path d="M-3-2q1-2 4-2" fill="none" stroke="#fff1af" stroke-width="2.2"/></g>`;
const bowl=filling=>`
  <path d="M19 42v12q12 6 26 0V42" fill="#c76642"/>
  <path d="M6 31C8 61 56 61 58 31" fill="#ed9765"/>
  <path d="M9 35q3 11 15 12" stroke="#ffce90" fill="none" stroke-width="4"/>
  <ellipse cx="32" cy="30" rx="27" ry="9.5" fill="#ffedb7"/>
  ${filling}
  <path d="M8 33q25 10 48 0" fill="none" stroke="#fff5d3" stroke-width="3"/>
  <path d="M28 42q3-3 4 1 4-5 6 0-1 3-6 6-5-4-4-7" fill="#fff5df" stroke="none"/>`;
const art={
  pumpkin:`
    <path d="M28 24Q26 14 33 7L40 10Q33 16 37 24Z" fill="#9a9b45"/>
    ${leaf(34,20,6,1.05)}
    <path d="M11 27q-11-15 1-13c9 0-2 9-4 2" fill="none" stroke="#68813e"/>
    <path d="M6 38C6 21 21 16 32 22C48 16 60 24 59 39C60 54 47 58 33 54C17 58 5 53 6 38Z" fill="#e78022"/>
    <ellipse cx="23" cy="37" rx="12" ry="18" fill="#ffad36" stroke="#bc6024"/>
    <ellipse cx="42" cy="37" rx="12" ry="18" fill="#ffac34" stroke="#bc6024"/>
    <ellipse cx="32" cy="39" rx="11" ry="18.5" fill="#ffbf44" stroke="#bd6424"/>
    <path d="M15 29q2-5 6-5m5 10q1-7 5-8m15 0q4 2 4 6" fill="none" stroke="#ffe79c" stroke-width="3.7"/>
    <path d="M28 52q5 2 10-4" fill="none" stroke="#ee8924" stroke-width="3"/>`,
  carrot:`
    ${leaf(43,21,-66,.96)}${leaf(43,20,-16,.9)}${leaf(43,22,27,.92)}
    <path d="M51 27C51 31 27 59 20 56C16 52 32 26 40 23Q49 20 51 27Z" fill="#e66b27"/>
    <path d="M40 18C50 27 44 34 34 39C25 44 10 53 7 49C5 44 22 16 30 15Q35 12 40 18Z" fill="#ff9640"/>
    <path d="M13 43Q27 20 31 20" fill="none" stroke="#ffd58a" stroke-width="4"/>
    <path d="m25 19 6 5m7 10 3 2m-17 6 3-5m10 2 4 3m-23-13 4 3" stroke="#b05126"/>`,
  daisy:`
    <path d="M16 32q14 12 13 24M44 19Q34 35 33 56m14-17q-7 7-12 16" fill="none" stroke="#60823c" stroke-width="4"/>
    ${leaf(32,52,-126,.95)}${leaf(32,54,15,1.2)}
    ${bloom(42,19,.82)}${bloom(21,29,1.02)}${bloom(48,39,.55)}
    <path d="M28 54q3 2 10 0" stroke="#d08041" stroke-width="5"/>`,
  cotton:`
    <path d="M32 58V27M32 47 15 32m17 9 17-12" fill="none" stroke="#8f5a36" stroke-width="4"/>
    ${leaf(31,53,-124,.84)}${leaf(32,56,0,1)}
    <path d="M13 29Q15 12 30 20Q41 8 47 25Q62 38 40 44L32 50 22 43Q5 43 13 29Z" fill="#bc7a4b"/>
    <path d="M32 14q12-15 20 0 13 4 7 16-1 12-17 10L29 29Z" fill="#f9e8d2"/>
    <path d="M10 25Q10 10 23 9Q36 0 43 14Q55 24 44 36Q38 47 26 39Q10 46 9 34Q2 31 10 25Z" fill="#fff9ee"/>
    <path d="M22 10q8 4 8 12m13-8q-10 1-12 9m-5 16q-6-9 3-16M9 25q9-7 19-1" fill="none" stroke="#d9bda1"/>`,
  pumpkinMeal:bowl(`
    <path d="M11 31C10 19 19 14 28 16Q35 8 44 17Q56 17 54 31C45 37 22 37 11 31" fill="#f8a139" stroke="#c4752a"/>
    <path d="m15 24 8-4 6 6-4 5-9-1Zm17 2 9-5 7 4-1 6-10 2Z" fill="#ffda77" stroke="#d68932"/>
    ${leaf(29,21,-112,.66)}${leaf(29,21,5,.8)}`),
  gardenMeal:bowl(`
    <path d="M10 31Q11 17 20 18q8-11 20-3 11-2 14 14-12 9-44 2Z" fill="#fff8cf"/>
    <path d="M12 28q1-10 12-10l9 8-3 7-14-1Z" fill="#ffbb46" stroke="#d1802c"/>
    <circle cx="39" cy="27" r="6" fill="#fd9053" stroke="#c25935"/>
    <circle cx="48" cy="23" r="5" fill="#ffab66" stroke="#c25935"/>
    ${leaf(32,24,-45,.85)}${leaf(32,24,0,.7)}`),
  wreath:`
    <ellipse cx="32" cy="34" rx="23" ry="15" fill="none" stroke="#617b43" stroke-width="7"/>
    <ellipse cx="32" cy="34" rx="23" ry="15" fill="none" stroke="#a3b962" stroke-width="3"/>
    ${leaf(22,21,-80,.8)}${leaf(40,23,-12,.82)}
    ${leaf(17,45,-145,.7)}${leaf(44,48,18,.9)}
    ${bloom(12,29,.54)}${bloom(52,29,.53)}${bloom(22,18,.57)}${bloom(42,18,.57)}
    ${bloom(18,43,.52)}${bloom(45,43,.52)}${bloom(32,47,.75)}`,
  hammock:`
    <ellipse cx="32" cy="50" rx="30" ry="5" fill="#c3834440" stroke="none"/>
    <path d="M6 47h52M12 23 5 48m7-25 6 25m34-25-6 25m6-25 7 25" stroke-width="6" stroke="#8a532d"/>
    <path d="M6 47h52M12 23 5 48m7-25 6 25m34-25-6 25m6-25 7 25" stroke-width="3" stroke="#ecb970"/>
    <path d="m4 41 6 2m-5-7 6 2m43 4 6-2m-7-2 6-2M19 45l3 4m3-4 3 4m3-4 3 4m3-4 3 4m3-4 3 4" stroke="#b06b39" stroke-width="1.7"/>
    <path d="M9 22q22 8 46 0c-5 14-10 21-23 21S14 36 9 22Z" fill="#e98869" stroke="#af5334"/>
    <path d="M11 22q21 7 42 0Q36 46 11 22Z" fill="#fff2c1" stroke="#cb7151"/>
    <path d="M18 34q15 11 28-1" stroke="#ffdda9" stroke-width="2" stroke-dasharray="2 4"/>
    ${leaf(14,16,-104,.56)}${leaf(13,18,8,.58)}${leaf(49,18,-117,.7)}${leaf(53,21,18,.54)}
    ${bloom(11,19,.42)}${bloom(51,18,.45)}${bloom(58,25,.24)}`,
  soil:`
    <ellipse cx="32" cy="47" rx="26" ry="9" fill="#98563d"/>
    <path d="M9 43Q18 31 32 37q15-1 22 8-22 8-45-2" fill="#c87d4d"/>
    <path d="M18 40h4m16 3h5M29 47h2" stroke="#f7bc7e" stroke-width="3.4"/>`,
  bag:`
    <path d="M24 18Q22 1 32 5q11-4 8 13" fill="none" stroke-width="5"/>
    <path d="M12 27q0-16 20-15t20 15l4 22Q59 58 46 58H18Q6 58 8 47Z" fill="#dc9953"/>
    <rect x="17" y="34" width="30" height="20" rx="5" fill="#ffca77"/>
    <path d="M11 26Q9 12 31 12q21-1 22 14Q33 39 11 26Z" fill="#f8c482"/>
    <rect x="27" y="26" width="10" height="13" rx="3" fill="#bc7450"/>
    <circle cx="32" cy="34" r="2.5" stroke="none" fill="#ffe9a9"/>`,
  kitchen:`
    <path d="M20 40 49 6q8-4 7 5L32 43Z" fill="#ecbd79"/>
    <path d="M5 31h54Q54 57 32 57T5 31Z" fill="#e88056"/>
    <rect x="4" y="27" width="56" height="8" rx="4" fill="#f6b76b"/>
    <path d="M18 41q2 6 8 7" stroke="#ffdeb7" stroke-width="4" fill="none"/>
    ${leaf(28,27,-111,1)}${leaf(27,26,-38,.95)}`,
  water:`
    <path d="M38 24q4-16 17-10 13 8-5 25M17 28 4 15l-2 4 17 24" fill="#bbdbe6" stroke="#476b81" stroke-width="4"/>
    <path d="M15 21h35v28q-16 6-35 0Z" fill="#89c2d2" stroke="#476b81"/>
    <path d="M15 25h35" stroke="#daf1ed" stroke-width="4"/>
    ${bloom(33,38,.43)}`,
  check:'<path d="m11 34 14 13L53 17" fill="none" stroke="currentColor" stroke-width="8"/>',
  close:'<path d="m16 16 32 32m0-32L16 48" fill="none" stroke="currentColor" stroke-width="6"/>',
  heart:'<path d="M32 55C-18 26 14-10 32 16 51-9 81 25 32 55Z" fill="#e46467" stroke="#a63e47" stroke-width="3"/><path d="M14 24q0-7 7-8" fill="none" stroke="#ffd5d0" stroke-width="5"/>'
};
art.plots=art.soil+'<path d="M31 44q7-16-3-26" stroke="#6f8e45" stroke-width="4" fill="none"/>'+leaf(31,29,-116,1.08)+leaf(33,31,-12,1.34);
export function gardenIcon(id) {
  return `<svg class="garden-art" viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke="#90502b" stroke-width="2.15" stroke-linecap="round" stroke-linejoin="round">${art[id]||art.plots}</svg>`;
}
