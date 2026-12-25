import * as T from '../renderer/three.js';
import { buildPet, disposePet } from '../renderer/petModel.js';
import { PetAnimator } from '../renderer/animator.js';
import { Accessories, lightProps } from '../renderer/accessories.js';
import { renderFlight } from '../renderer/flight.js';
import { ScreenShadow } from '../renderer/screenShadow.js';
import { framePet } from '../renderer/framing.js';
import { Atmosphere } from '../renderer/atmosphere.js';
import { preparePlace } from '../renderer/scenery.js';
import { Parcel } from '../renderer/parcel.js';
import {personalTale,tales} from '../renderer/tales.js';
import { visitors } from '../renderer/visitors.js';

const core = window.QPetCore;
const gl = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
gl.toneMapping = T.ACESFilmicToneMapping;
gl.toneMappingExposure = 1.02;
const scene = new T.Scene();
lightProps(scene);
const camera = new T.PerspectiveCamera(26, 1, 0.1, 80);

export async function sheet({ breed, moves, samples, size = 181, columns = 6, side = false, bed = 'off', cover = false, offset = 0, scenery = false, orbit = false, portrait=false, events }) {
  if (scenery) await preparePlace(breed);
  const pet = buildPet(breed);
  scene.add(pet.group);
  const props = new Accessories(scene, pet.rig.S.dog);
  const list = moves || Object.keys(new PetAnimator(pet.rig, pet).moves.actions).sort();
  const cells = list.length * samples.length;
  const w = size, height=portrait?Math.round(size*350/240):size, h = height + 17, scale = size > 360 ? 1 : 1.5;
  camera.aspect=w/height;
  camera.updateProjectionMatrix();
  gl.setSize(Math.round(w * scale), Math.round(height * scale), false);
  const lens=scenery ? new ScreenShadow(gl) : null;
  const canvas = document.createElement('canvas');
  canvas.width = w * columns;
  canvas.height = h * Math.ceil(cells / columns);
  const ctx = canvas.getContext('2d');
  ctx.font = '12px Segoe UI, Microsoft YaHei';
  ctx.textAlign = 'center';
  let i = 0;
  for (const item of list) {
    const [move,branch]=item.split('@');
    const key=move==='personalTale'?personalTale[breed]:move;
    // node test/studio.cjs siamese occasion_petBirthday,occasion_spring .27,.62
    const event=key.startsWith('occasion_')?events[key.slice('occasion_'.length)]:null;
    if(key.startsWith('occasion_')&&!event)throw Error('Missing calendar entry for '+key);
    const feeling=key.startsWith('feeling_')?key.slice(8):null;
    const hover=key.startsWith('cursor_')?key.slice(7):null;
    const parcel=key==='parcel'?new Parcel(scene,pet,true):null;
    const id = event ? event.actionId : feeling?'idle':hover||parcel?'sit':visitors.includes(key) || key === 'welcome' ? 'idle' : key;
    const state = core.createState(breed);
    let now = 0;
    const effects = new Atmosphere(scene, () => now, () => 0.8);
    const a = new PetAnimator(pet.rig, pet, () => now);
    const d = core.ACTIONS[id];
    let ms = Math.min(12000, d?.dur || 2600);
    if(feeling){ms=6400;a.facePreview={fragment:feeling};}
    if(hover)ms=7200;
    if(parcel){ms=parcel.duration*1000;a.parcel=parcel;}
    if (event) {
      ms=event.dur;
      effects.play(event,breed,{scenery:true},true);
    } else if (scenery&&!hover&&!parcel) {
      if (visitors.includes(key)) {
        effects.invite(key,true);
        ms = effects.feature.duration*1000;
      } else if (key === 'welcome') effects.welcome(breed);
      else effects.play({actionId:id,dur:ms}, breed, {scenery:true}, true);
    }
    a.nextBlink = 1e6;
    a.nextEar = [1e6, 1e6];
    a.habits.next = 1e6;
    a.setPersonality(state.pet.personality);
    a.play(id, ms, '', { mode: d?.kind });
    a.wanderDir = 1;
    a.covered = cover;
    if (cover && id === 'sleep') { a.vitals.safety = 0.9; a.sleepStart = -offset; }
    props.bed.level=props.bed.quiet=0;
    const view = {};
    const pick=branch==='late'?5.31:branch==='early'?2.03:branch==='miss'?4.1:Infinity;
    let tapped=false;
    for (const u of samples) {
      const end = u * ms / 1000;
      do {
        const dt = Math.min(0.08, end - now);
        now += dt;
        if(hover)a.cursorVisit={kind:hover,time:now,x:-.13,y:-.27,hx:-.13,hy:-.27,eyeX:-.13,eyeY:-.27,
          weight:Math.min(1,now*4),side:-1};
        a.flight=effects.flight(a);
        a.update(dt);
        props.bed.update(a, dt, bed);
        framePet(camera, a, dt, view);
        if(parcel)parcel.frame(dt,camera);
        effects.update(camera,a);
        if(!tapped&&tales[key]&&now>=pick){
          const guest=effects.feature?.obj;
          const choices=guest?.targets||[];
          const hit=choices.find(h=>!guest.winner||h.choice===(branch==='miss'?-guest.winner:guest.winner));
          if(hit){
            tapped=guest.tap(now,hit.x,hit.y);
            if(tapped)effects.feature.duration=guest.duration;
          }
        }
      } while (now < end - 1e-6);
      if (side) {
        camera.position.set(13.4, 2.8, 0.71);
        camera.lookAt(0, 2.03 - a.lastPose.lie * 0.76, 0);
      }
      if (orbit) {
        const azimuth = (i % samples.length) * Math.PI * 2 / samples.length;
        const tilt = i % samples.length === samples.length-1 ? 1.36 : 0.25;
        camera.position.set(12*Math.cos(tilt)*Math.sin(azimuth), 1.1+12*Math.sin(tilt), 12*Math.cos(tilt)*Math.cos(azimuth));
        camera.lookAt(0, 1.1, 0);
      }
      props.update(a, camera);
      if (!camera.position.toArray().every(Number.isFinite)) throw Error('Non-finite camera ' + id);
      renderFlight(pet.rig,camera,effects.feature?.flight,()=>gl.render(scene,camera));
      if(key==='dove'||a.moment?.story)lens?.draw(a.lastPose,camera);
      const x = (i % columns) * w, y = Math.floor(i / columns) * h;
      ctx.fillStyle = (i + Math.floor(i / columns)) % 2 ? '#eef0ed' : '#e5e9ea';
      ctx.fillRect(x, y, w, h);
      ctx.drawImage(gl.domElement, x, y, w, height);
      if(hover){
        ctx.fillStyle='#de7673';
        ctx.beginPath();ctx.arc(x+.435*w,y+.635*height,3,0,2*Math.PI);ctx.fill();
      }
      ctx.fillStyle = '#385061';
      ctx.fillText((event?.occasion.label||key+(branch?':'+branch:'')) + (samples.length === 1 ? '' : ' ' + u), x + w / 2, y + height + 9);
      i++;
    }
    parcel?.dispose();
    effects.clear();
  }
  lens?.dispose();
  props.dispose();
  disposePet(pet);
  return canvas.toDataURL();
}
