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
// Flat enamel counterparts of the 3D fruit, flowers and recipes. All
// geometry and colours are local constants, independent of saved strings.
const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
const petals=(color,heart,count,len,breadth,second='')=>
  `<path d="M32 55Q39 39 31 25" fill="none" stroke="#588947" stroke-width="4"/>`+
  leaf(32,55,-124,.9)+leaf(32,56,10,1.18)+
  `<g transform="translate(31 25)">`+
    repeat(count,i=>`<ellipse cy="-10" rx="${breadth}" ry="${len}" fill="${i%2&&second||color}" stroke-width="1.5" transform="rotate(${i*360/count})"/>`)+
  `<circle r="9" fill="${heart}"/><path d="M-5 0q1-5 7-5" stroke="#fff6b3" stroke-width="2.4"/></g>`;
const berries=(fill,crown)=>`<path d="M12 23Q31 9 52 23C64 36 38 58 32 58S1 38 12 23Z" fill="${fill}"/>
  ${repeat(7,i=>`<ellipse cx="${18+i%4*9+(i>3?5:0)}" cy="${30+(i>3?10:0)}" rx="1.7" ry="2.8" fill="#ffe1a2" stroke="none"/>`)}
  <path d="M32 22Q17 8 14 20Q20 29 32 22Q29 31 21 31Q29 35 34 26Q45 35 49 28L39 20Q50 20 55 15Q39 8 35 16L31 6Q27 8 32 22Z" fill="${crown}" stroke="#578341"/>`;
art.berry=berries('#ec5c51','#9cbd59');
art.corn=`<g transform="rotate(27,32,32)">
  <rect x="17" y="4" width="30" height="53" rx="15" fill="#ffa93f"/>
  ${repeat(12,i=>`<rect x="${18+(i%3)*9.3}" y="${9+Math.floor(i/3)*9.4}" width="9" height="9" rx="3" fill="#ffe16e" stroke="#df882f" stroke-width="1.4"/>`)}
  <path d="M32 58Q3 54 8 18Q18 42 36 45" fill="#9bbd56" stroke="#5d8c46"/>
  <path d="M26 57Q25 37 56 23Q50 54 26 57" fill="#b6d86f" stroke="#5d8c46"/></g>`;
art.potato=`<path d="M10 29Q25 16 45 12Q64 16 44 42Q29 56 6 52Q4 45 10 29Z" fill="#a55768"/>
  <path d="M14 33Q19 25 31 23" stroke="#df9a96" stroke-width="4"/>
  <ellipse cx="40" cy="42" rx="19" ry="15" fill="#ab5b72"/><ellipse cx="40" cy="42" rx="15" ry="11" fill="#e6adcd" stroke="none"/>
  ${leaf(24,20,-67,.85)}`;
art.turnip=`<path d="M31 18C3 14 3 48 26 50L32 58L36 50C62 45 62 16 31 18Z" fill="#fff5da"/>
  <path d="M10 35C9 12 51 12 53 35Q33 45 10 35Z" fill="#e85d74"/>
  ${leaf(31,20,-115,1.04)}${leaf(32,20,-4,1.08)}
  <path d="M17 29Q19 25 24 25" stroke="#ffbfbe" stroke-width="4"/>`;
art.pea=`<path d="M6 49Q26 41 44 12Q58 3 58 17C56 39 29 60 6 49Z" fill="#699442" stroke="#527438"/>
  ${repeat(3,i=>`<circle cx="${21+i*12}" cy="${44-i*10}" r="8" fill="#b5d968" stroke="#54823d"/>`)}
  <path d="M4 49Q36 56 58 12Q55 54 4 49Z" fill="#9cc55a" stroke="#587b39"/>`;
art.rice=`<path d="M14 57L43 10" stroke="#be7026" stroke-width="5"/>`+
  repeat(8,i=>`<ellipse cx="${18+i*3.1+(i%2?9:-3)}" cy="${41-i*4.1}" rx="5" ry="10" fill="${i%2?'#ffed99':'#ffd069'}" transform="rotate(${i%2?76:2},${18+i*3.1},${41-i*4.1})" stroke="#b57127"/>`);
art.sunflower=petals('#ffcf47','#8b492e',13,12,5,'#ffae32');
art.rose=petals('#e96774','#f57583',6,9,10,'#fdb5b2')+'<path d="M23 22Q39 14 38 30Q33 35 26 28Q25 21 32 25" stroke="#a84359"/>';
art.viola=petals('#aa76ca','#ffd366',5,12,11,'#d1a6ed');
art.cosmos=petals('#fb8fb0','#f2ad4c',8,13,7,'#ffcdcd');
art.snapdragon=`<path d="M29 56Q34 42 30 13" stroke="#639241" stroke-width="5"/>`+
  leaf(32,53,-132,1)+leaf(32,54,12,1.15)+
  repeat(6,i=>`<ellipse cx="${i%2?24:39}" cy="${40-i*6}" rx="11" ry="7" fill="${i%3?'#f86a4e':'#ffd16a'}" transform="rotate(${i%2?24:-24},31,${40-i*6})"/>`);
art.zinnia=petals('#f18337','#ffa43e',10,10,6,'#fc5554')+
  repeat(6,i=>`<ellipse cx="31" cy="17" rx="4" ry="7" fill="#ffbf65" transform="rotate(${60*i},31,25)" stroke-width="1.25"/>`);
art.bluebell=`<path d="M17 54Q22 4 37 11Q55 14 47 31" stroke="#658442" stroke-width="4"/>`+
  leaf(17,55,-107,.9)+leaf(17,56,8,1.2)+
  '<path d="M25 38C31 0 49 9 58 31Q56 44 25 38Z" fill="#789ddf"/>'+
  '<ellipse cx="42" cy="34" rx="17" ry="6" fill="#b4c7f5"/><circle cx="44" cy="37" r="5" fill="#ffc24e"/>';
art.flax=petals('#81bddd','#fcda6f',5,10,9);
art.blossom='<path d="M26 10Q32 -1 38 10M32 50V60" stroke-width="4"/><path d="M23 9H41Q66 31 40 51H24Q-1 31 23 9Z" fill="#f9ac4a"/><path d="M18 19Q32 13 46 19M18 42Q32 48 46 42"/>'+bloom(32,30,.68);
art.pot=leaf(29,28,-115,1.2)+leaf(29,29,12,1.24)+'<path d="M12 24H51L46 54Q30 60 18 54Z" fill="#b36341"/><rect x="9" y="21" width="46" height="10" rx="4" fill="#ef9761"/>'+bloom(32,42,.48);
art.drop='<path d="M31 5Q24 17 14 29C-5 66 65 71 51 30L31 5Z" fill="#68b9d3" stroke="#356d8f"/><path d="M21 31Q17 37 19 43" stroke="#effbff" stroke-width="5"/>';
art.spring=bowl('<ellipse cx="32" cy="29" rx="24" ry="7" fill="#8ad6ea" stroke="#5497be"/><path d="M17 28Q20 24 37 25" stroke="#e2f7ff" stroke-width="3"/>');
art.care=art.kibble=bowl(repeat(8,i=>`<circle cx="${16+10*(i%4)}" cy="${20+9*Math.floor(i/4)}" r="6.4" fill="${i%2?'#c77845':'#eca565'}"/>`));
const soup=(fill,accent)=>bowl(`<ellipse cx="32" cy="29" rx="24" ry="8" fill="${fill}"/>
  <circle cx="20" cy="29" r="4.6" fill="${accent}"/><path d="M25 23Q29 13 25 6M39 22Q34 14 39 6" stroke="#c8a289" stroke-width="3.4"/>`+leaf(31,31,12,.71));
art.brothMeal=soup('#ffd282','#fff3c2');
art.goldenMeal=soup('#ffb33d','#f06c32');
art.stewMeal=soup('#cc7350','#c6d46e');
art.riverFish='<path d="M19 32Q10 19 4 20L8 32L4 45Q13 46 19 32Z" fill="#f59162"/><path d="M20 24Q18 15 29 12Q35 11 44 21" fill="#f9bd64"/><path d="M14 32Q36 4 59 32Q38 59 14 32Z" fill="#6ebabf" stroke="#397886"/><path d="M38 19Q28 31 38 45" stroke="#fff2c7" stroke-width="4"/><ellipse cx="46" cy="29" rx="2.6" ry="3" fill="#393937" stroke="none"/><path d="M31 33L20 36Q23 43 31 33" fill="#fcd896"/>';
art.riverMeal=bowl('<path d="M11 31Q32 8 53 31" fill="#fff5cc"/><g transform="translate(9 3) scale(.71)">'+art.riverFish+'</g>');
art.cloudMeal=soup('#ffddae','#fffbed')+'<g transform="translate(28 15) scale(.35)">'+art.riverFish+'</g>';
art.fishPuffMeal='<path d="M20 31Q37 3 59 32Q37 57 20 34L6 43L10 31L6 19Z" fill="#e39140"/><path d="M21 31Q37 8 54 31Q37 48 21 31" fill="#ffd16b"/><circle cx="46" cy="29" r="2" fill="#833e22"/><path d="M35 23Q29 29 34 38M28 28Q23 31 28 34" stroke="#d57229"/>';
art.riceMeal=bowl('<path d="M12 31Q12 1 32 7Q47 8 53 31Q35 38 12 31Z" fill="#fff7df"/><rect x="24" y="18" width="16" height="16" rx="3" fill="#59755c"/>'+leaf(36,15,12,.63));
art.beefMeal=bowl('<path d="M12 31C11 16 20 11 32 15Q53 0 53 30Q35 39 12 31Z" fill="#ffca79"/><path d="M17 29Q20 4 39 16C56 19 42 35 17 29Z" fill="#b15b39"/><path d="M24 26L28 17M33 27L37 17" stroke="#f3ad71" stroke-width="3"/>');
art.cornMeal=bowl(repeat(9,i=>`<rect x="${15+(i%3)*11}" y="${9+Math.floor(i/3)*8}" width="12" height="10" rx="4" fill="${i%3?'#ffdb65':'#f5a750'}"/>`)+leaf(32,23,8,.82));
art.picnicMeal='<path d="M17 21Q30 -4 48 21" stroke-width="6"/><path d="M8 21H56L50 53H13Z" fill="#ec9d56"/><rect x="6" y="19" width="52" height="12" rx="4" fill="#e15f50"/>'+bloom(32,37,.65);
art.tunaMeal='<path d="M7 47L37 12L54 25L25 58Z" fill="#efa1a4"/><path d="M37 12L42 6L60 19L54 25ZM7 47L25 58L18 61L4 53Z" fill="#fff3c7"/><circle cx="31" cy="34" r="9" fill="#fff0bf"/><path d="M25 32Q29 26 37 32Q31 41 25 32" fill="#df7457"/>';
art.chickenMeal=repeat(6,i=>`<rect x="${8+15*(i%3)}" y="${15+16*Math.floor(i/3)}" width="17" height="17" rx="4" fill="${i%2?'#edb46f':'#f5ca88'}" transform="rotate(${i%2?12:-9},32,32)"/>`);
art.chewMeal='<path d="M6 42Q4 34 17 35L37 15C32 -1 55 4 51 15C68 14 59 33 49 28L26 49C30 64 10 64 13 52Q1 50 6 42Z" fill="#f2bc80"/><path d="M22 40L41 21" stroke="#fff1bd" stroke-width="4"/>';
art.jerkyMeal=repeat(3,i=>`<rect x="${13+13*i}" y="8" width="12" height="47" rx="6" fill="${i%2?'#e58244':'#ac5738'}" transform="rotate(${i*12+8},32,32)"/>`);
art.starMeal='<path d="M32 5L41 21 59 25 45 39 49 57 32 48 14 57 18 39 5 25 23 21Z" fill="#ffd061"/><circle cx="26" cy="30" r="3" fill="#ee8f3e"/><circle cx="35" cy="39" r="2" fill="#ee8f3e"/>';
art.pawsMeal='<path d="M9 45Q32 11 54 43C60 59 45 58 35 54Q8 62 9 45Z" fill="#ee9aab"/>'+repeat(4,i=>`<ellipse cx="${10+14*i}" cy="${i===0||i===3?26:15}" rx="7" ry="9" fill="#ffb3c1"/>`);
art.moonMeal='<path d="M33 5C20 34 41 43 58 27C57 62 16 67 7 38Q4 12 33 5Z" fill="#ffe19b"/><path d="M15 28Q15 21 22 18" stroke="#fff3ce" stroke-width="4"/>';
art.iceMeal=bowl('<path d="M12 31Q12 11 25 15Q30 1 44 11Q54 17 52 31" fill="#fff5e5"/><g transform="translate(23 1) scale(.5)">'+art.berry+'</g>');
art.plots=art.soil+'<path d="M31 44q7-16-3-26" stroke="#6f8e45" stroke-width="4" fill="none"/>'+leaf(31,29,-116,1.08)+leaf(33,31,-12,1.34);
art.pomBall='<circle cx="32" cy="33" r="24" fill="#db8175"/><path d="M11 24Q35 19 49 49M19 14Q44 22 54 39M10 41Q26 41 36 55" stroke="#f6b88e" stroke-width="4"/><path d="M32 13L37 25L51 26L40 35L44 48L32 40L20 48L24 35L13 26L27 25Z" fill="#ffe8b6"/><circle cx="32" cy="31" r="5" fill="#f9ba4d"/>';
art.snowMat='<path d="M8 15L56 9L60 49L12 55Z" fill="#6690bd"/><path d="M12 21L56 15M15 49L59 43M33 17L36 46M21 25L47 36M23 40L45 23" stroke="#fffbeb" stroke-width="3"/><path d="M5 18L8 18M6 26L9 26M6 34L10 34M7 42L11 42M8 50L11 50"/>';
art.pressedFrame='<rect x="5" y="7" width="54" height="49" rx="4" fill="#c48859"/><rect x="10" y="12" width="44" height="39" fill="#fff6df"/><path d="M32 47L20 28M32 47L37 22M32 47L45 35" stroke="#82905b"/>'+bloom(20,28,.52)+bloom(37,22,.47)+bloom(45,35,.4);
art.twinDaisy=petals('#ef6583','#e6a429',12,12,5,'#fff9cc');
art.straw='<path d="M8 17L17 6L57 48L51 56ZM4 31L9 22L51 49L45 57ZM30 8L41 6L58 49L51 53Z" fill="#f4c76a"/><path d="M25 40L42 23L48 31L33 48Z" fill="#b96c44"/>';
art.strawNest='<ellipse cx="32" cy="38" rx="29" ry="19" fill="#c88536"/><ellipse cx="32" cy="31" rx="28" ry="16" fill="#edb965"/><ellipse cx="32" cy="30" rx="21" ry="10" fill="#fff0bd"/><path d="M10 41Q32 56 54 41M14 46L17 41M45 51L42 44M33 53L33 47" stroke="#fff1ad"/>';
art.berryMat='<path d="M8 12L55 16L60 53L5 49Z" fill="#d76883"/><path d="M17 13L13 49M30 14L30 50M44 15L48 51M8 23L56 27M7 37L58 41" stroke="#f9c8bf" stroke-width="5"/><g transform="translate(17 14) scale(.55)">'+art.berry+'</g>';
art.pumpkinLamp=art.pumpkin+'<path d="M16 36L23 27L27 37ZM38 37L43 27L48 36ZM19 42Q32 48 45 42Q32 58 19 42Z" fill="#fff7a8" stroke="#ac4e23"/>';
art.shareBasket='<path d="M13 26C13 1 51 1 51 26" stroke="#99522a" stroke-width="6"/><path d="M5 23L59 23L54 54Q32 60 10 54Z" fill="#eeb761"/><path d="M6 24Q12 37 19 26Q26 42 32 26Q40 41 46 27Q54 37 58 24Z" fill="#dc6c64"/><path d="M12 40H52M14 47H50M21 34L23 54M43 34L41 54" stroke="#97672c"/>';
art.pawLetter='<rect x="5" y="11" width="54" height="40" rx="5" fill="#fff5ce"/><path d="M6 16L32 35L58 16" fill="none"/><circle cx="32" cy="34" r="13" fill="#e57262"/><ellipse cx="32" cy="37" rx="6" ry="4" fill="#fff4d8" stroke="none"/><path d="M26 32L26 31M32 30L32 29M38 32L38 31" stroke="#fff4d8" stroke-width="4"/>';
for(const id of ['vase','starVase']){
  const star=id==='starVase';
  art[id]='<path d="M32 34L14 15M32 32L40 9M32 33L51 18" stroke="#6a954b"/>'+bloom(14,15,.52)+bloom(40,10,.5)+bloom(51,18,.44)+
    '<path d="M22 25Q26 32 19 38Q8 51 24 59H40Q56 51 45 38Q38 32 42 25Z" fill="'+(star?'#3f537a':'#fff2c9')+'"/><path d="M22 27H42" stroke="#db9540" stroke-width="4"/>'+
    (star?'<path d="M32 35L35 42L42 42L36 47L38 54L32 50L26 54L28 47L22 42L29 42Z" fill="#ffc848" stroke="none"/>':bloom(32,45,.58));
}
export function gardenIcon(id) {
  return `<svg class="garden-art" viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke="#90502b" stroke-width="2.15" stroke-linecap="round" stroke-linejoin="round">${art[id]||art.plots}</svg>`;
}
