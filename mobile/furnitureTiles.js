// Asset coordinates must not depend on the order of the catalogue.
export const sheets=[
  ['tiles',8,4,[
    'sofa','bed','nest','cushion','bench','table','desk','books',
    'piano','hearth','fridge','pantry','dish','water','box','tree',
    'litter','aquarium','wool','ball','plant','lamp','flower','tent',
    'bath','rug','round','mat','hammock','mirror'
  ]],
  ['studioTiles',4,3,[
    'waterBowl','flowerpot','blossom','basket','kennel','windowseat','rattan','print',
    'shelf','teapot',null,'trellis'
  ]],
  ['householdTiles',4,4,[
    'longtable','tv','clock','birdBowl','pomBall','snowMat','pressedFrame','vase',
    'starVase','strawNest','berryMat','pumpkinLamp','shareBasket','fetchBird','fetchDisc','fetchBall'
  ]]
];
const tileByType=new Map();
for(const [name,cols,rows,types] of sheets)types.forEach((type,i)=>{
  if(!type)return;
  const x=i%cols/(cols-1)*100,y=Math.floor(i/cols)/(rows-1)*100;
  tileByType.set(type,'<i class="tile '+name+'" aria-hidden="true" style="background-position:'+x+'% '+y+'%"></i>');
});
export const tile=type=>tileByType.get(type)||'';
