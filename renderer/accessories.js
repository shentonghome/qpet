import * as T from './three.js';
import { PI, TAU, V, lerp, smooth, clamp } from './math.js';
import { gate } from './moves/gestures.js';
import { contactAt, contactWorld } from './contact.js';
import { Bed } from './bedding.js';
import { ComfortToy } from './comfort.js';
import { discFlight, discRadius } from './disc.js';
import { disposePet } from './petModel.js';
const { sin, cos } = Math;
const vanilla = 0xfff6dc,
  jade = 0x3aaca9,
  coral = 0xe46950,
  butter = 0xffc44c;

function group(parent) {
  const g = new T.Group();
  parent.add(g);
  return g;
}
function piece(parent, geometry, color, pos = V(), shiny = 16) {
  const material = new T.MeshPhongMaterial({
    color,
    shininess: shiny,
    specular: 0x39332f,
    toneMapped: false
  });
  const m = new T.Mesh(geometry, material);
  parent.add(m);
  m.position.copy(pos);
  return m;
}
function bead(parent, color, x, y, z, rx, ry = rx, rz = rx) {
  const o = piece(parent, new T.SphereGeometry(1, 20, 14), color, V(x, y, z));
  o.scale.set(rx, ry, rz);
  return o;
}
function ring(parent, color, r, thick, y) {
  const m = piece(parent, new T.TorusGeometry(r, thick, 12, 72), color, V(0, y, 0));
  m.rotation.x = PI * 0.5;
  return m;
}
function shade(parent, x, z, w, h) {
  for (let j = 0; j < 4; j++) {
    const m = new T.Mesh(
      new T.CircleGeometry(1, 44),
      new T.MeshBasicMaterial({ color: 0x422d32, transparent: true, opacity: 0.082, depthWrite: false })
    );
    parent.add(m);
    m.rotation.x = -PI / 2;
    m.position.set(x, 0.003 + j * 0.001, z);
    m.scale.set(w * (1 - j * 0.1), h * (1 - j * 0.1), 1);
  }
}
function bowl(parent, water, dog) {
  const g = group(parent);
  const distance = dog ? 2.249 : 2.12;
  function place(rig) {
    const size = rig.root.scale.x;
    g.position.z = distance * size;
    g.scale.multiplyScalar(size);
  }
  const color = water ? jade : coral;
  // Low rolled edge for the kibble, deeper well for the water. The top
  // of the food stays just above the rim, under the bite point.
  const edge = water ? 0.393 : 0.301;
  const profile = [
    [0.01, 0.047],
    [0.524, 0.047],
    [0.627, 0.069],
    [0.677, 0.126],
    [0.681, 0.212],
    [0.649, edge - 0.042],
    [0.618, edge + 0.009],
    [0.57, edge + 0.01],
    [0.53, edge - 0.018],
    [0.493, 0.243],
    [0.409, 0.202],
    [0.009, 0.191]
  ];
  piece(
    g,
    new T.LatheGeometry(
      profile.map(([x, y]) => new T.Vector2(x, y)),
      80
    ),
    color,
    V(),
    57
  );
  const rim = ring(g, vanilla, 0.596, 0.039, edge);
  ring(g, vanilla, 0.659, 0.019, 0.153);
  ring(g, water ? 0x125b6d : 0x8a3426, 0.58, 0.03, 0.052);
  shade(g, 0, 0, 0.89, 0.85);
  const stamp = group(g);
  stamp.rotation.y = 0.37;
  bead(stamp, vanilla, 0, 0.173, 0.679, 0.08, 0.05, 0.019);
  for (let i = -1; i <= 1; i++)
    bead(stamp, vanilla, i * 0.084, 0.247 - 0.027 * Math.abs(i), 0.667, 0.026, 0.027, 0.018);
  if (water) {
    const liquid = piece(g, new T.CylinderGeometry(0.552, 0.526, 0.09, 64), 0x57cbeb, V(0, 0.342, 0), 108);
    const ripple = ring(g, 0xe0ffff, 0.4, 0.014, 0.436);
    const gleam = bead(g, 0xcaf9ff, -0.226, 0.431, 0.282, 0.108, 0.01, 0.038);
    gleam.rotation.y = -0.45;
    return {
      g,
      rim,
      liquid,
      update(u, p, rig) {
        place(rig);
        liquid.position.y = 0.346 - 0.024 * u + 0.007 * p.bite;
        gleam.position.y = liquid.position.y + 0.046;
        ripple.position.y = gleam.position.y;
        ripple.scale.setScalar(0.25 + 0.962 * (1 - p.bite));
        ripple.visible = p.sip > 0.55;
      }
    };
  }
  const food = [];
  for (let i = 0; i < 49; i++) {
    const r = Math.sqrt((i + 0.24) / 49) * 0.476,
      a = i * 2.4;
    const bit = bead(
      g,
      [0x974623, 0xc8752d, 0x783322, 0xe3a151][i % 4],
      r * cos(a),
      0.312 + 0.191 * (1 - r * 2) + 0.016 * cos(a * 9),
      r * sin(a),
      0.091,
      0.066,
      0.092
    );
    bit.rotation.set(a * 0.25, a, 0.26 * sin(a));
    food.push(bit);
  }
  bead(g, 0x713525, 0, 0.259, 0, 0.514, 0.049, 0.514);
  return {
    g,
    rim,
    update(u, p, rig) {
      place(rig);
      for (let i = 0; i < food.length; i++) {
        const k = 1 - smooth(0.207 + i * 0.016, 0.252 + i * 0.016, u);
        food[i].scale.set(0.091 * k, 0.066 * k, 0.092 * k);
      }
    }
  };
}

function segment(stick, a, b) {
  const d = b.clone().sub(a);
  stick.position.copy(a).lerp(b, 0.5);
  stick.scale.y = d.length();
  stick.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
}
function wand(parent) {
  const g = group(parent);
  const stem = piece(g, new T.CylinderGeometry(0.021, 0.049, 1, 12), 0x945036);
  const grip = piece(g, new T.CylinderGeometry(0.074, 0.071, 1, 16), jade);
  const cap = bead(g, butter, 0, 0, 0, 0.062);
  const cord = Array.from({ length: 10 }, () =>
    piece(g, new T.CylinderGeometry(0.012, 0.012, 1, 8), 0x653e58)
  );
  const lure = group(g);
  bead(lure, butter, 0, 0, 0, 0.109);
  for (let i = -1; i <= 1; i++) {
    const f = group(lure);
    f.rotation.z = 0.58 * i;
    bead(f, [0x36bdb4, 0xff796a, 0xfac346][i + 1], 0, -0.243, 0, 0.102, i === 0 ? 0.309 : 0.253, 0.05);
    bead(f, vanilla, 0, -0.196, 0.049, 0.012, 0.176, 0.01);
  }
  return {
    g,
    update(u, p, rig, camera, a) {
      // Keep the rod and cord on the viewer's side of the head. The lure
      // can meet a raised paw, but cannot travel behind the muzzle.
      const center = rig.head.getWorldPosition(V());
      const pad = Math.max(rig.S.dog?1.49:1.329,rig.face.noseTip.z+.204,
        1.327*rig.S.head[0]) * rig.root.scale.x;
      const outward = (v) => {
        v.z = Math.max(v.z, center.z + pad);
        return v;
      };
      const anchor = outward(rig.root.localToWorld(V(1.388, 3.92, 1.41)));
      const end = outward(
        rig.root.localToWorld(V(-0.284 + 0.65 * sin(u * TAU * 1.65), 3.245 + 0.135 * sin(13 * u), 1.46))
      );
      // Scale around the end of the rod as it appears and disappears.
      // Scaling about the scene origin sweeps the cord through the head.
      g.position.copy(end).multiplyScalar(1 - g.scale.x);
      segment(stem, anchor, end);
      segment(grip, anchor.clone().lerp(end, -0.092), anchor.clone().lerp(end, 0.24));
      cap.position.copy(end);
      const quiet = clamp(Math.max(a.vitals?.inertia || 0, p.lie));
      const target = rig.root.localToWorld(
        V(
          (1.04 - 0.47 * quiet) * sin(u * TAU * 1.84),
          2.16 - 0.75 * quiet + (0.53 - 0.31 * quiet) * sin(u * TAU * 2.6),
          1.62
        )
      );
      for (const leg of rig.legs)
        if (leg.front) {
          const paw = leg.foot.localToWorld(V(0, 0.36, 0.216));
          target.lerp(paw, clamp(leg.s < 0 ? p.swatL : p.swatR));
        }
      outward(target);
      target.z += 0.119 * rig.root.scale.x;
      // A reclining cat puts the feather closer to the camera. Ease the
      // swing inward before its wide tips leave the transparent window.
      if (quiet > 0.25) {
        const clip = target.clone().project(camera);
        if (Math.abs(clip.x) > 0.72) {
          clip.x = clamp(clip.x, -0.72, 0.72);
          const corrected = clip.unproject(camera);
          target.x = corrected.x;
        }
      }
      lure.position.copy(target);
      lure.rotation.z = 0.64 * cos(11.6 * u);
      let node = end;
      cord.forEach((s, i) => {
        const k = (i + 1) / cord.length;
        const next = end.clone().lerp(target, k);
        next.y -= 0.17 * sin(k * PI);
        next.x += 0.117 * sin(k * PI) * cos(17 * u);
        segment(s, node, next);
        node = next;
      });
    }
  };
}

// The saucer flies in the muzzle's local frame. Its near rim stops at the
// lips, not at the nose centre. During free flight its entire diameter stays
// on the outer side of the nose plane, even on the second leap.
function disc(parent) {
  const g = group(parent);
  const radius = discRadius;
  bead(g, coral, 0, 0, 0, 0.519, 0.071, 0.519);
  const rim = ring(g, butter, 0.483, 0.055, 0);
  ring(g, vanilla, 0.281, 0.015, 0.062);
  return {
    g,
    radius,
    rim,
    update(u, p, rig, camera, a) {
      const { head, root } = rig;
      const {fly,arc,grab}=discFlight(a,u);
      g.position.copy(head.localToWorld(fly));
      g.scale.multiplyScalar(root.scale.x);
      head.getWorldQuaternion(g.quaternion);
      g.rotateX(0.008 + 0.293 * arc);
      g.rotateZ(0.041 + 0.295 * arc * cos(u * TAU));
      g.rotateY(3.72 * u + 1.26 * (1 - grab));
    }
  };
}

// A mitten-soft palm with four tapered fingers and an opposed thumb. Each
// cross-section follows the curve of the knuckles, with a round fingertip.
function hand(parent) {
  const g = group(parent),
    palm = group(g);
  const skin = 0xffc39a;
  let priorStart = null,
    anchor = null;
  function digit(x, y, z, r, length, spread, curl) {
    const mesh = new T.SphereGeometry(1, 24, 28);
    const pos = mesh.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const t = (pos.getY(i) + 1) / 2;
      const cap = Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, (t - 0.803) / 0.197), 2)));
      const bulge = (1.06 - 0.13 * t + 0.025 * cos(t * 13)) * cap;
      const w = (r * bulge) / Math.max(0.00001, Math.sqrt(Math.max(0, 1 - pos.getY(i) ** 2)));
      pos.setXYZ(i, pos.getX(i) * w, t * length, pos.getZ(i) * w - curl * t * t + 0.037 * sin(t * PI));
    }
    mesh.computeVertexNormals();
    const finger = piece(palm, mesh, skin, V(x, y, z), 6);
    finger.rotation.z = spread;
    return finger;
  }
  const back = bead(palm, skin, 0.088, -0.637, 0.123, 0.359, 0.402, 0.161);
  back.rotation.z = -0.085;
  bead(palm, skin, 0.092, -0.88, 0.15, 0.263, 0.267, 0.146);
  const fingers = [
    digit(-0.139, -0.487, 0.096, 0.087, 0.477, 0.096, 0.083),
    digit(0.019, -0.433, 0.103, 0.089, 0.491, 0.022, 0.087),
    digit(0.178, -0.448, 0.101, 0.083, 0.442, -0.072, 0.102),
    digit(0.316, -0.506, 0.095, 0.074, 0.346, -0.181, 0.1)
  ];
  const thumb = digit(-0.139, -0.754, 0.092, 0.113, 0.462, 0.685, 0.078);
  bead(palm, skin, -0.157, -0.674, 0.104, 0.164, 0.242, 0.138).rotation.z = 0.38;
  const cuff = group(palm);
  cuff.position.set(0.107, -1.015, 0.165);
  bead(cuff, 0xa45262, 0, -0.071, 0, 0.322, 0.182, 0.202);
  for (let i = -3; i <= 3; i++) bead(cuff, 0xf9af9e, 0.08 * i, 0.036, 0, 0.087, 0.117, 0.188);
  bead(cuff, butter, 0, -0.078, 0.196, 0.054);
  return {
    g,
    palm,
    fingers,
    thumb,
    update(u, p, rig, camera, a, contact) {
      const part = a.touch?.part || 'head';
      const hit = contactWorld(contact, rig, contact?.part || part);
      const dodge = a.touch?.style === 'dodge';
      if (priorStart !== a.start) {
        anchor = hit.clone();
        priorStart = a.start;
      }
      if (dodge) hit.copy(anchor).add(V(-0.151 * u, 0, 0.123 * u));
      const pat = a.action === 'pat';
      const k = gate(u, 0, 1, 0.15);
      const stroke = sin(u * TAU * (pat ? 2 : 1.41));
      g.position.copy(hit);
      g.quaternion.copy(camera.quaternion);
      const screen = hit.clone().project(camera);
      const left = smooth(0.045, 0.46, screen.x);
      const low = smooth(-0.12, -0.63, screen.y);
      const base=lerp(0.59+1.38*low,-0.82-1.36*low,left);
      const steer=a.stroke?.influence||0;
      g.rotateZ(lerp(base,a.stroke?.angle||0,steer*.87));
      g.translateZ(0.078 + (0.31 + 0.081 * stroke) * (1 - k));
      g.translateY(pat ? 0.071 * (1 + stroke) : 0.041 * stroke);
      g.translateX(pat ? 0 : (part === 'head' ? 0.181 : 0.103) * stroke*(1-steer));
      palm.rotation.z = 0.061 * stroke;
      palm.rotation.x = -0.096 + 0.055 * stroke;
      for (let i = 0; i < 4; i++) fingers[i].rotation.x = 0.063 * sin(8 * u - 0.23 * i);
      g.scale.multiplyScalar(0.88 + 0.058 * (1 - k));
      // Check the pads and wrist against the foremost posed volumes. This
      // matters when a turning head hides the original picked point.
      const forward = V(0, 0, 1).applyQuaternion(camera.quaternion);
      let push = 0;
      const samples = [
        ...fingers.map((f) => f.localToWorld(V(0, 0.301, -0.122))),
        thumb.localToWorld(V(0, 0.341, -0.121)),
        palm.localToWorld(V(0.09, -0.63, -0.04)),
        cuff.localToWorld(V(0, 0, -0.2))
      ];
      for (const point of samples) {
        const ndc = point.clone().project(camera);
        const occluder = contactAt(camera, rig, ndc.x, ndc.y, true);
        if (!occluder) continue;
        const surface = contactWorld(occluder, rig, occluder.part);
        push = Math.max(push, surface.sub(point).dot(forward));
      }
      g.position.addScaledVector(forward, push);
    }
  };
}
function scratchBoard(parent) {
  const g = group(parent);
  const cake = piece(g, new T.BoxGeometry(1.89, 0.112, 1.18), 0xb47146, V(0, 0.056, 0));
  piece(g, new T.BoxGeometry(1.79, 0.026, 1.104), 0xe5b879, V(0, 0.112, 0));
  const bands = new T.InstancedMesh(new T.BoxGeometry(1.755, 0.023, 0.018), cake.material, 23);
  for (let i = 0; i < 23; i++)
    bands.setMatrixAt(i, new T.Matrix4().makeTranslation(0, 0.126, -0.51 + i * 0.046));
  g.add(bands);
  for (const s of [-1, 1]) bead(g, jade, 0.879 * s, 0.062, 0, 0.094, 0.086, 0.612);
  shade(g, 0, 0, 1.32, 0.777);
  const traces=[];
  for(const s of [-1,1])for(const dx of [-1,0,1]) {
    const mark=piece(g,new T.BoxGeometry(.015,.006,1),0xa96941);
    mark.position.x=.423*s+.083*dx;
    mark.position.y=.142;
    traces.push({s,mark});
  }
  return {
    g,
    update(u, p, rig) {
      for(const {s,mark} of traces){
        const end=clamp(.5-s*p.digReach*.51);
        mark.visible=p.claw>.55&&s*p.digLift<-.048;
        mark.scale.z=.075+.343*end;
        mark.position.z=.296-mark.scale.z*.5;
      }
      const phase = gate(u, 0, 1, 0.108);
      g.scale.setScalar(phase * rig.root.scale.x);
      g.position.copy(rig.root.localToWorld(V(0, 0, 1.41 + 0.29 * (1 - phase))));
    }
  };
}
function invitation(parent, dog) {
  const g = group(parent);
  if (dog) {
    piece(g, new T.CylinderGeometry(0.49, 0.5, 0.077, 40), coral);
    ring(g, butter, 0.487, 0.043, 0.015);
    ring(g, vanilla, 0.299, 0.024, 0.048);
  } else {
    bead(g, coral, 0, 0, 0, 0.237);
    ring(g, vanilla, 0.23, 0.016, 0);
    for (let i = -1; i < 2; i++)
      bead(g, [butter, jade, vanilla][i + 1], 0.064 * i, 0.286, 0, 0.049, 0.155, 0.045).rotation.z =
        -0.41 * i;
  }
  return {
    g,
    update(u, p, rig) {
      const size = rig.root.scale.x;
      g.scale.multiplyScalar(size);
      const end = rig.root.localToWorld(V(-0.31, dog ? 0.091 : 0.229, 1.91));
      if (dog) {
        const lip = rig.face.lip.clone();
        lip.z += 0.581;
        g.position.copy(rig.head.localToWorld(lip)).lerp(end, smooth(0.201, 0.442, u));
      } else {
        end.x -= 0.43 * (1 - smooth(0.188, 0.422, u));
        g.position.copy(end);
        g.rotation.z = 0.93 * smooth(0.19, 0.423, u);
        g.rotation.y = 2.2 * smooth(0.19, 0.423, u);
      }
    }
  };
}
// Express contact in the animal's frame. A screen-space palm sticks to the
// cursor when the window moves and can pass straight across the face.
function carry(parent){
  const item=hand(parent);
  item.update=(u,p,rig)=>{
    const dog=rig.S.dog;
    const {g,palm,fingers,thumb}=item;
    const weight=smooth(.11,.81,p.lifted||0);
    g.visible=weight>.005;
    if(!g.visible)return;
    g.scale.setScalar(weight*rig.root.scale.x*(dog?.99:.92));
    const volume=rig.S.mane?.22:rig.S.breed==='bichon'?.123:0;
    g.position.copy(rig.head.localToWorld(dog
      ?V(.833+volume,-1.143,-.292)
      :V(.782,-.73,-.653)));
    g.quaternion.copy(rig.kit.getWorldQuaternion(g.quaternion));
    if(dog){
      g.rotateY(1.416);
      g.rotateZ(.739);
      g.rotateX(-.167);
    }else{
      g.rotateY(1.34);
      g.rotateZ(2.43);
      g.rotateX(.06);
    }
    palm.rotation.z=(p.suspendedSwing||0)*.072;
    for(let i=0;i<4;i++)fingers[i].rotation.x=-.12-weight*(.24+.07*i);
    thumb.rotation.x=-.274*weight;
  };
  return item;
}

export class Accessories {
  constructor(scene, dog) {
    this.dog = dog;
    this.root = group(scene);
    this.bed = new Bed(this.root);
    this.comfort = new ComfortToy(this.root);
    this.items = {};
    this.current = null;
    this.contact = null;
  }
  update(a, camera) {
    this.comfort.update(a);
    const id = a.action;
    const key =
      a.carried>.012 ? 'carry' : id === 'sharpen_claws' && !a.treeScratch
        ? 'scratchBoard'
        : id === 'invite' || id==='bring_gift'
          ? 'offer'
          : a.touch || id === 'pat' || id === 'pet'
            ? 'hand'
            : id === 'tease' || (id === 'play' && !this.dog)
              ? 'wand'
              : id === 'play'
                ? 'disc'
                : id === 'feed' || id === 'water'
                  ? id
                  : null;
    if (this.current) this.current.g.visible = false;
    if (!key || a.encounter) return;
    const create = {
      hand,
      carry,
      scratchBoard,
      offer: (p) => invitation(p, this.dog),
      wand,
      disc,
      feed: (p) => bowl(p, false, this.dog),
      water: (p) => bowl(p, true, this.dog)
    };
    const item = (this.current = this.items[key] ||= create[key](this.root));
    const u = a.motionU ?? clamp((a.now - a.start) / a.dur);
    item.g.visible = true;
    item.g.scale.setScalar(Math.max(0.001, gate(u, 0, 1, key === 'hand' ? 0.078 : 0.125)));
    if (key === 'feed' || key === 'water') {
      // Give a reclining pet time to lift its chin before the bowl comes in.
      const low = Math.max(a.lastPose.lie, a.lastPose.curl, Math.abs(Math.sin(a.lastPose.flip * 0.5)));
      item.g.scale.multiplyScalar(Math.max(0.001, 1 - smooth(0.04, 0.94, low)));
    }
    if (a.touch?.style === 'dodge') item.g.scale.multiplyScalar(1 - smooth(0.24, 0.51, u));
    if(a.touch?.style==='handshake'){
      const leg=a.rig.legs.find(l=>l.front&&l.s===a.round.side);
      this.contact={parent:leg.foot,part:'paw',local:V(0,-.126,.18)};
      item.g.scale.multiplyScalar(1-smooth(.443,.743,u));
    }
    if (a.touch?.style === 'highfive') item.g.scale.multiplyScalar(1 - smooth(0.17, 0.49, u));
    a.rig.root.updateWorldMatrix(true, true);
    camera.updateMatrixWorld();
    item.update(u, a.lastPose, a.rig, camera, a, this.contact);
    if(key==='feed'||key==='water'){
      item.g.position.x=a.nookAt?.x||0;
      item.g.position.z+=a.nookAt?.z||0;
    }
  }
  dispose() {
    disposePet({ group: this.root });
  }
}
export function lightProps(scene) {
  const key = new T.DirectionalLight(0xffefd7, 1.67);
  key.position.set(-3, 6, 4);
  scene.add(key, new T.HemisphereLight(0xfffffb, 0xf9d4c9, 1.82));
}
