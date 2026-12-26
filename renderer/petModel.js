import { build as buildAmerican } from './models/american.js';
import { build as buildSiamese } from './models/siamese.js';
import { build as buildBritish } from './models/british.js';
import { build as buildOrange } from './models/orange.js';
import { build as buildHusky } from './models/husky.js';
import { build as buildGolden } from './models/golden.js';
import { catalog } from './catalog.js';
import { buildActor } from './actor.js';
import { buildFriend } from './models/friends.js';

export const PET_MODELS = {
  siamese: { breed: 'siamese', species: 'cat', builder: buildSiamese },
  british: { breed: 'british', species: 'cat', builder: buildBritish },
  orange: { breed: 'orange', species: 'cat', builder: buildOrange },
  american: { breed: 'american', species: 'cat', builder: buildAmerican },
  husky: { breed: 'husky', species: 'dog', builder: buildHusky },
  golden: { breed: 'golden', species: 'dog', builder: buildGolden }
};

for(const {id,species} of catalog.breeds) if(!PET_MODELS[id]) {
  PET_MODELS[id]={breed:id,species,builder:(density,outfit,geometry)=>buildFriend(id,density,outfit,geometry)};
}
export function buildPet(breedId, density = .245, outfit, geometry) {
  const cfg = PET_MODELS[breedId] || PET_MODELS.siamese;
  return buildActor(cfg,density,outfit,geometry);
}

export function disposePet(pet) {
  if (!pet || !pet.group) return;
  if(pet.avatar?.dispose){pet.group.removeFromParent();pet.avatar.dispose();return;}
  const geos = new Set();
  const mats = new Set();
  const maps = new Set();
  pet.group.traverse(function (o) {
    if (o.isInstancedMesh) o.dispose();
    if (o.geometry) geos.add(o.geometry);
    if (o.material) {
      const ms = Array.isArray(o.material) ? o.material : [o.material];
      ms.forEach(function (m) {
        mats.add(m);
        ['map', 'bumpMap', 'alphaMap'].forEach(function (k) {
          if (m[k]) maps.add(m[k]);
        });
      });
    }
  });
  maps.forEach(function (t) {
    if (t && t.dispose) t.dispose();
  });
  mats.forEach(function (m) {
    if (m && m.dispose) m.dispose();
  });
  geos.forEach(function (g) {
    if (g && g.dispose) g.dispose();
  });
  if (pet.group.parent) pet.group.parent.remove(pet.group);
}
