import * as T from 'three';

export const fieldLimit = 35;
export const towerCenter = new T.Vector3(0, 0, -13);
export const spawn = new T.Vector3(-1.7, 0, 4.8);
const { clamp, lerp, smoothstep } = T.MathUtils;
const pathX = z => -1.3 + Math.sin(z * .16 + 1.5) * 1.35;
const hill = (x, z, px, pz, sx, sz) => Math.exp(-(((x-px)/sx)**2 + ((z-pz)/sz)**2));

export function groundHeight(x, z) {
  const slope = .33 * Math.sin(x * .27 + z * .08) + .22 * Math.cos(z * .39 - x * .17);
  const banks = 2.9 * hill(x,z,-19,-8,9,17) + 3.5 * hill(x,z,19,-18,10,11)
    + 6.6 * hill(x,z,-15,-32,16,13) + 5.6 * hill(x,z,18,-36,15,13)
    - .85 * hill(x,z,7,5,5,9);
  const plaza = smoothstep(Math.hypot(x, z + 13), 4.7, 8.4);
  const corridor = lerp(.22, 1, smoothstep(Math.abs(x - pathX(z)), 1.1, 5.4));
  return plaza * (banks + slope * corridor);
}

function generator(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export function createLandscape(scene) {
  const world = new T.Group();
  scene.add(world);
  const random = generator(45919);
  const color = new T.Color();
  const dummy = new T.Object3D();
  const owned = new Set();
  const own = item => (owned.add(item), item);
  const paint = (hex, extras = {}) => own(new T.MeshStandardMaterial({ color: hex, roughness: .91, ...extras }));

  scene.fog = new T.FogExp2(0xa6bcc8, .0125);
  const sky = new T.Mesh(own(new T.SphereGeometry(155, 48, 26)), own(new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, toneMapped: false,
    vertexShader: `varying vec3 direction; void main() {
      direction = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
    }`,
    fragmentShader: `varying vec3 direction;
      float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float noise(vec2 p){vec2 a=floor(p), b=fract(p); b=b*b*(3.-2.*b);
        return mix(mix(hash(a),hash(a+vec2(1,0)),b.x),mix(hash(a+vec2(0,1)),hash(a+1.),b.x),b.y);}
      void main() {
        vec3 dir = normalize(direction);
        vec3 low=vec3(.50,.65,.70), high=vec3(.088,.258,.43);
        vec3 sky=mix(low,high,pow(max(dir.y,0.),.43));
        vec2 layer=dir.xz/max(dir.y+.18,.1);
        float cloud=noise(layer*2.5)*.57+noise(layer*5.1)*.29+noise(layer*11.)*.14;
        float sun=max(dot(dir,normalize(vec3(-.57,.48,-.62))),0.);
        sky=mix(sky,vec3(.76,.77,.70),smoothstep(.52,.76,cloud)*smoothstep(.035,.25,dir.y)*.65);
        sky+=vec3(.36,.24,.09)*pow(sun,32.);
        gl_FragColor=vec4(sky,1.);
        #include <colorspace_fragment>
      }`
  })));
  sky.position.z = -10;
  world.add(sky);

  const geo = own(new T.PlaneGeometry(94, 93, 168, 162));
  geo.rotateX(-Math.PI/2);
  geo.translate(0, 0, -13);
  const points = geo.getAttribute('position');
  const colors = [];
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i), z = points.getZ(i);
    points.setY(i, groundHeight(x,z));
    const edge = Math.abs(x - pathX(z)) + .32 * Math.sin(x * 3 + z);
    const courtyard = Math.hypot(x, z + 13) + .22 * Math.cos(z * 2);
    const path = (1 - smoothstep(edge, .8, 2.4)) * smoothstep(z, -17, -8);
    const worn = Math.max(path, 1 - smoothstep(courtyard, 2.6, 5.5));
    const moss = .52 + .22 * Math.sin(x*.67+z*.54) + .23 * Math.cos(x*.81-z*.37);
    color.set(0x334f42).lerp(new T.Color(0x718465), clamp(moss,0,1));
    color.lerp(new T.Color(0x877a64), worn * .89).multiplyScalar(.9 + random() * .2);
    colors.push(color.r,color.g,color.b);
  }
  geo.setAttribute('color', new T.Float32BufferAttribute(colors,3));
  geo.computeVertexNormals();
  const soil = paint(0xffffff, { vertexColors:true });
  soil.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 fieldPosition;\n' + shader.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nfieldPosition=position;');
    shader.fragmentShader = 'varying vec3 fieldPosition;\n' + shader.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 p=fieldPosition.xz;
        float grain=fract(sin(dot(floor(p*95.),vec2(127.1,311.7)))*43758.5453);
        float fold=.50+.2*sin(p.x*18.+p.y*7.)+.16*cos(p.y*23.-p.x*11.);
        diffuseColor.rgb*=.79+.19*grain+.23*fold;`);
  };
  const ground = new T.Mesh(geo,soil);
  ground.receiveShadow = true;
  world.add(ground);

  const ridgeMaterial = paint(0xffffff,{ flatShading:true });
  for (let band = 0; band < 3; band++) {
    const positions = [], indices = [], ridgeColors = [];
    for (let j = 0; j < 7; j++) {
      for (let i = 0; i <= 70; i++) {
        const x = -113 + i*3.24;
        const z = -43-j*3.7-band*20 + 2*Math.sin(x*.14 + j);
        const peaks = 6 + 5*Math.sin(x*.083+band*2)**2 + 7*Math.cos(x*.17+j*.37)**2;
        const fade = Math.sin(j/6*Math.PI)**1.65;
        const y = -2+fade*(peaks + random()*4 + band*5);
        positions.push(x,y,z);
        color.set(0x384b53).lerp(new T.Color(0x8495a0),clamp((y-4)/29+band*.13,0,.85));
        color.multiplyScalar(.79 + random()*.35);
        ridgeColors.push(color.r,color.g,color.b);
        if (i && j) {
          const last = j*71+i;
          indices.push(last-72,last-71,last-1,last-1,last-71,last);
        }
      }
    }
    const ridge = own(new T.BufferGeometry());
    ridge.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    ridge.setAttribute('color',new T.Float32BufferAttribute(ridgeColors,3));
    ridge.setIndex(indices);
    ridge.computeVertexNormals();
    ridgeMaterial.vertexColors = true;
    world.add(new T.Mesh(ridge,ridgeMaterial));
  }

  function batch(geometry, material, entries, shadows = true) {
    const mesh = new T.InstancedMesh(geometry, material, entries.length);
    mesh.castShadow = shadows;
    mesh.receiveShadow = true;
    for (let i = 0; i < entries.length; i++) {
      const e = entries[i];
      dummy.position.set(e.x,e.y,e.z);
      dummy.rotation.set(e.pitch || 0,e.yaw || 0,e.roll || 0);
      dummy.scale.set(e.sx,e.sy,e.sz);
      dummy.updateMatrix();
      mesh.setMatrixAt(i,dummy.matrix);
      mesh.setColorAt(i,color.set(e.color).multiplyScalar(e.luma ?? 1));
    }
    world.add(mesh);
    return mesh;
  }

  const boulders = [];
  const rockGeometry = own(new T.IcosahedronGeometry(1,1));
  const rockVertices = rockGeometry.getAttribute('position');
  for (let i = 0; i < rockVertices.count; i++) {
    const x = rockVertices.getX(i), y = rockVertices.getY(i), z = rockVertices.getZ(i);
    const scale = 1 + .16*Math.sin(x*12+y*19+z*5) + .085*Math.cos(x*24+z*15);
    rockVertices.setXYZ(i,x*scale,y*scale,z*scale);
  }
  rockGeometry.computeVertexNormals();
  for (let i = 0; i < 186; i++) {
    const x = (random()-.5)*66, z = -31 + random()*54;
    if (Math.abs(x-pathX(z)) < 2 || Math.hypot(x,z+13)<4.7) continue;
    const s = .15 + random()**4 * 1.56;
    boulders.push({x,y:groundHeight(x,z)+s*.13,z,sx:s,sy:s*(.53+random()*.43),sz:s*.79,yaw:random()*6.28,roll:random()*.34,
      color:random()<.5 ? 0x718281 : 0x696e63,luma:.65+random()*.57});
  }
  batch(rockGeometry,paint(0xffffff,{flatShading:true}),boulders);

  const slabs = [], brokenWall = [];
  for (let i = 0; i < 42; i++) {
    const z = 4.4 - .31 * i;
    const x = pathX(z) + (random()-.5)*2.4;
    slabs.push({x,y:groundHeight(x,z)+.015,z,sx:.42+random()*.48,sy:.08,sz:.38+random()*.34,
      yaw:random()*6.28,color:random()<.5?0x898475:0x76796d,luma:.8+random()*.21});
  }
  for (const [wallX, wallZ, turn, span] of [[-7.4,-13,.64,7],[7.1,-17,-.37,8],[-6,-21,.27,5]]) {
    for (let i = 0; i < span; i++) {
      for (let row = 0; row < 1 + Math.ceil(3*Math.sin((i+1)/(span+1)*Math.PI)*random()); row++) {
        const x=wallX+Math.cos(turn)*(i*.68+row*.08), z=wallZ+Math.sin(turn)*i*.68;
        brokenWall.push({x,y:groundHeight(x,z)+.16+row*.34,z,sx:.69+random()*.07,sy:.34,sz:.59,yaw:-turn+(random()-.5)*.13,
          color:row===0?0x586d59:0x848877,luma:.8+random()*.38});
      }
    }
  }
  batch(rockGeometry,paint(0xffffff,{flatShading:true}),slabs,false);
  batch(own(new T.BoxGeometry()),paint(0xffffff),brokenWall);

  const trunks = [], leaves = [];
  const tree = (x,z,height) => {
    const y=groundHeight(x,z); const dark = random()>.5 ? 0x304e45 : 0x3e5e4e;
    trunks.push({x,y:y+height*.44,z,sx:height*.054,sy:height*.91,sz:height*.055,roll:(random()-.5)*.09,color:0x604f3d});
    for (let i = 0; i < 5; i++) {
      const tier = .26+i*.135, width = height*(.255-i*.034);
      leaves.push({x:x+(random()-.5)*width*.24,y:y+height*tier,z:z+(random()-.5)*width*.24,
        sx:width,sy:height*(.4-i*.035),sz:width*.86,yaw:random()*6.28,roll:(random()-.5)*.21,
        color:dark,luma:.72+random()*.53+i*.053});
    }
  };
  tree(-7,1.4,7.6); tree(8.6,-3.5,8.3); tree(-11,-4,6);
  for (let i=0;i<190;i++) {
    const x=(random()-.5)*82, z=-12-random()*34;
    if (Math.abs(x)<10.5 && z > -27) continue;
    tree(x,z,2.2+random()**1.4*6.3);
  }
  batch(own(new T.CylinderGeometry(.44,1,1,7)),paint(0xffffff),trunks);
  const canopy = own(new T.BufferGeometry());
  const twig = [], foliageColors = [], canopyIndices = [];
  const rings=[[-.49,.43],[-.43,.97],[-.29,.77],[-.06,.53],[.18,.25],[.46,.02]];
  const segments=21;
  for(let ring=0;ring<rings.length;ring++) {
    const [y,radius]=rings[ring];
    for(let j=0;j<segments;j++) {
      const a=j/segments*Math.PI*2;
      const lobes=.85+.16*Math.cos(a*7)+.07*Math.sin(a*11+ring*.74);
      const r=radius*lobes;
      twig.push(Math.cos(a)*r,y+Math.sin(a*7)*radius*.085,Math.sin(a)*r);
      color.setRGB(.48+ring*.078,.58+ring*.072,.57+ring*.066).multiplyScalar(.86+random()*.23);
      foliageColors.push(color.r,color.g,color.b);
      if(ring>0) {
        const point=ring*segments+j;
        const next=ring*segments+(j+1)%segments;
        canopyIndices.push(point,point-segments,next-segments,point,next-segments,next);
      }
    }
  }
  canopy.setAttribute('position',new T.Float32BufferAttribute(twig,3));
  canopy.setAttribute('color',new T.Float32BufferAttribute(foliageColors,3));
  canopy.setIndex(canopyIndices);
  canopy.computeVertexNormals();
  batch(canopy,paint(0xffffff,{vertexColors:true,side:T.DoubleSide}),leaves);

  const blades=[], blooms=[];
  const bladeGeo=own(new T.BufferGeometry());
  const bladeVertices=[];
  for(let j=0;j<6;j++) {
    const a=j*2.4, dx=Math.cos(a), dz=Math.sin(a), h=.51+random()*.49;
    bladeVertices.push(dx*.19-dz*.045,0,dz*.19+dx*.045,dx*.19+dz*.045,0,dz*.19-dx*.045,dx*(.15+h*.28),h,dz*(.15+h*.28));
  }
  bladeGeo.setAttribute('position',new T.Float32BufferAttribute(bladeVertices,3));
  bladeGeo.computeVertexNormals();
  for (let i=0;i<7300;i++) {
    const x=(random()-.5)*56,z=-31+random()*48;
    const pathDistance=Math.abs(x-pathX(z));
    if (Math.hypot(x,z+13)<3.9 || (pathDistance < 1.5 && random()<.95)) continue;
    const patch = Math.sin(x*1.8+z*.75)*Math.sin(z*1.3-x*.24);
    if (patch < -.55 && random() < .72) continue;
    const h=.16+random()**2*.55;
    const y=groundHeight(x,z)-.015;
    blades.push({x,y,z,sx:.43+random()*.55,sy:h,sz:.54,yaw:random()*6.28,color:
      random()<.31?0x899268:random()<.5?0x5d7353:0x4e674e,luma:.85+random()*.32});
    if (i%18===0 && z>-21 && pathDistance>2) blooms.push({x,y:y+h*.8,z,sx:.10,sy:.061,sz:.10, color:random()>.42?0xe0d5a5:0xa8a5df});
  }
  const grass = paint(0xffffff,{ side:T.DoubleSide });
  const wind = { value:0 };
  grass.onBeforeCompile = shader => {
    shader.uniforms.fieldWind = wind;
    shader.vertexShader = 'uniform float fieldWind;\n' + shader.vertexShader
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        transformed.x += position.y*position.y*.22*sin(fieldWind*1.68+instanceMatrix[3].x*.4+instanceMatrix[3].z*.31);
        transformed.z += position.y*position.y*.13*cos(fieldWind*1.41-instanceMatrix[3].z*.38);`);
  };
  batch(bladeGeo,grass,blades,false);
  batch(own(new T.IcosahedronGeometry(1,0)),paint(0xffffff),blooms,false);
  return {
    update(time) { wind.value=time; },
    dispose() {
      scene.remove(world);
      world.traverse(object=>{if(object.isInstancedMesh) object.dispose();});
      for (const item of owned) item.dispose();
    }
  };
}
