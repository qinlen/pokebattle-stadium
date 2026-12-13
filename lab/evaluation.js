import * as T from 'three';
import { noise, random } from '../vfx/primitives.js';

export function weatheredStone(color, scale, slab = false) {
  const material = new T.MeshStandardMaterial({color, roughness:.84, metalness:.07, flatShading:true});
  material.customProgramCacheKey=()=>`evaluation-stone-${scale}-${slab}`;
  material.onBeforeCompile=(s)=>{
    s.vertexShader=s.vertexShader.replace('#include <common>',`#include <common>
      varying vec3 vMineralWorld;
      varying vec3 vMineralLocal;`)
      .replace('#include <project_vertex>',`
        vec4 rockPoint=vec4(transformed,1.0);
        #ifdef USE_INSTANCING
          rockPoint=instanceMatrix*rockPoint;
        #endif
        vMineralWorld=(modelMatrix*rockPoint).xyz;
        vMineralLocal=position;
        #include <project_vertex>`);
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
      varying vec3 vMineralWorld;
      varying vec3 vMineralLocal;
      ${noise.replaceAll('hash','stoneHash').replaceAll('noise','stoneNoise')}`)
      .replace('#include <color_fragment>',`#include <color_fragment>
        vec2 stoneAt=(vMineralWorld.xz+vec2(vMineralWorld.y*.55,vMineralWorld.y*1.48))*${scale.toFixed(2)};
        vec2 belt=vec2(stoneNoise(stoneAt*.27),stoneNoise(stoneAt*.291+41.0))-.5;
        vec2 worn=stoneAt+belt*.86;
        float bedrock=stoneNoise(worn*.88);
        float fine=stoneNoise(worn*7.1+125.0);
        float grain=stoneNoise(worn*24.0);
        float veins=.74+.26*sin(worn.y*3.1+4.7*bedrock+worn.x*.82);
        float pit=smoothstep(.13,.61,fine*.48+grain*.52);
        float mineral=bedrock*.55+pit*.24+veins*.16+grain*.05;
        float tileEdge=max(abs(vMineralLocal.x),abs(vMineralLocal.z));
        float ao=${slab ? '1.0-smoothstep(.33,.53,tileEdge)*(.29+.13*bedrock)' : '1.0'};
        diffuseColor.rgb*=mix(vec3(.55,.59,.64),vec3(1.21,1.17,1.08),mineral)*ao;
        float relief=(mineral*.011+fine*.003+grain*.0014)*${(.62/scale).toFixed(3)};`)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        roughnessFactor=clamp(roughnessFactor + .26*(pit-.57)-.22*smoothstep(.61,.84,bedrock),.42,.96);`)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        vec3 edgeX=dFdx(-vViewPosition),edgeY=dFdy(-vViewPosition);
        vec3 slopeX=cross(edgeY,normal),slopeY=cross(normal,edgeX);
        float determinant=dot(edgeX,slopeX);
        vec3 gradient=sign(determinant)*(dFdx(relief)*slopeX+dFdy(relief)*slopeY);
        normal=normalize(abs(determinant)*normal-gradient+normal*.0000003);`);
  };
  return material;
}

function terraceSky(horizon) {
  const geometry=new T.SphereGeometry(60,24,16);
  const material=new T.ShaderMaterial({
    uniforms:{uHorizon:{value:horizon}},
    side:T.BackSide,depthWrite:false,
    vertexShader:`varying vec3 vSky;void main(){vSky=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
    fragmentShader:/* glsl */`
      uniform vec3 uHorizon;
      varying vec3 vSky;
      ${noise}
      void main(){
        vec3 d=normalize(vSky);
        vec2 p=d.xy/(.48+abs(d.z));
        float w=noise(p*8.0+vec2(1,1))* .57+noise(p*19.1)*.27+noise(p*44.0)*.16;
        vec3 dark=vec3(.068,.085,.112);
        vec3 pale=vec3(.326,.356,.383);
        float h=1.0-smoothstep(.08,.79,d.y);
        float key=pow(max(0.0,dot(d,normalize(vec3(-.71,.29,-1.0)))),10.0);
        vec3 sky=mix(dark,pale,h*.48+w*.51)+key*vec3(.13,.101,.073);
        gl_FragColor=vec4(mix(uHorizon,sky,smoothstep(-.073,.18,d.y)),1.0);
        #include <colorspace_fragment>
      }`,
  });
  const mesh=new T.Mesh(geometry,material);
  mesh.renderOrder=-9;
  return mesh;
}

function slabGeometry() {
  const shape=new T.Shape();
  for (const [i,p] of [[-.48,-.38],[-.36,-.49],[.40,-.49],[.49,-.38],[.49,.41],
    [.37,.49],[-.40,.48],[-.49,.35]].entries()) shape[i===0?'moveTo':'lineTo'](...p);
  shape.closePath();
  const g=new T.ExtrudeGeometry(shape,{steps:1,depth:.82,bevelEnabled:true,bevelThickness:.042,bevelSize:.023,bevelSegments:1,curveSegments:1});
  g.rotateX(-Math.PI*.5);
  g.translate(0,-.41,0);
  return g;
}

function anchoredOcclusion(x,z,rx,rz) {
  const geometry=new T.PlaneGeometry(2,2);
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`varying vec2 vP;void main(){vP=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
    fragmentShader:/* glsl */`
      varying vec2 vP;
      void main(){
        float a=exp(-dot(vP,vP)*4.6)*(1.0-smoothstep(.74,1.0,length(vP)));
        gl_FragColor=vec4(.010,.011,.015,a*.42);
        #include <colorspace_fragment>
      }`,
  });
  const mesh=new T.Mesh(geometry,material);
  mesh.rotation.x=-Math.PI/2;
  mesh.position.set(x,.017,z);
  mesh.scale.set(rx,rz,1);
  mesh.renderOrder=2;
  return mesh;
}

export function createEvaluation(scene, origin, target) {
  const stage=new T.Group();
  stage.visible=false;
  const fogColor=new T.Color(0x758296);
  stage.add(terraceSky(fogColor));
  scene.add(stage);
  const key=new T.DirectionalLight(0xffe7ca,2.52);
  key.position.set(-5.9,9,-3.1);
  key.castShadow=true;
  key.shadow.camera.left=key.shadow.camera.bottom=-10;
  key.shadow.camera.right=key.shadow.camera.top=10;
  key.shadow.camera.near=.35;
  key.shadow.camera.far=24;
  key.shadow.mapSize.set(1024,1024);
  key.shadow.normalBias=.024;
  key.shadow.bias=-.00038;
  key.shadow.radius=3;
  const fill=new T.HemisphereLight(0xbbcbe4,0x70655d,1.07);
  scene.add(key,fill);
  key.visible=fill.visible=false;

  const ground=new T.Mesh(new T.BoxGeometry(106,.28,106),weatheredStone(0x696969,1.9));
  ground.position.set(0,-.263,-10);
  ground.receiveShadow=true;
  stage.add(ground);

  const rng=random(5891);
  const pose=new T.Object3D(), tint=new T.Color();
  const tiles=new T.InstancedMesh(slabGeometry(),weatheredStone(0x938d84,2.1,true),16*16);
  let n=0;
  for(let z=0;z<16;z++){
    for(let x=0;x<16;x++){
      const px=(x-8)*1.27+(z%2)*.64,pz=(z-10)*1.02;
      const outside=Math.hypot(px/9,pz/11);
      if((outside>.88 && rng()<.67) || rng()<.054)continue;
      const shade=.69+rng()*.34;
      pose.position.set(px+(rng()-.5)*.052,-.058-rng()*.018,pz+(rng()-.5)*.036);
      pose.rotation.set((rng()-.5)*.025,(rng()-.5)*.073,(rng()-.5)*.026);
      pose.scale.set(1.18+rng()*.047,.124+rng()*.022,.940+rng()*.06);
      pose.updateMatrix();
      tiles.setMatrixAt(n,pose.matrix);
      tiles.setColorAt(n++,tint.setRGB(shade*(.91+rng()*.16),shade,shade*(.91+rng()*.15)));
    }
  }
  tiles.count=n;
  tiles.receiveShadow=true;
  stage.add(tiles);

  const rockGeometry=new T.DodecahedronGeometry(1,0);
  const cliffs=new T.InstancedMesh(rockGeometry,weatheredStone(0x788796,1.3),82);
  for(let i=0;i<cliffs.count;i++){
    const distance=i<39?14:26;
    const x=(rng()-.5)*(i<39?48:69);
    const height=(i<39?1.1:2.7)+rng()*(i<39?2.8:6.2);
    const ridge=Math.sin(x*.21)*1.3+Math.cos(x*.47)*1.06;
    pose.position.set(x,height*.25+ridge,-distance+rng()*-7.0);
    pose.rotation.set(rng()*.42,rng()*6.28,rng()*.36);
    pose.scale.set(1.3+rng()*3.5,height,.94+rng()*2.2);
    pose.updateMatrix();
    cliffs.setMatrixAt(i,pose.matrix);
    cliffs.setColorAt(i,tint.setScalar(.60+rng()*.38));
  }
  stage.add(cliffs);
  const chips=new T.InstancedMesh(rockGeometry,weatheredStone(0x7a736c,2.8),74);
  for(let i=0;i<chips.count;i++){
    const az=i*2.399, d=4.9+rng()*6.4;
    const scale=.056+rng()*.26, near=i%5===0;
    pose.position.set(Math.cos(az)*d,(near?.7:.42)*scale,Math.sin(az)*d*.75-1.8);
    pose.rotation.set(rng()*.7,rng()*6.28,rng()*.55);
    pose.scale.set(scale*(near?2.2:1.35),scale*(near?1.03:.58),scale*1.64);
    pose.updateMatrix();
    chips.setMatrixAt(i,pose.matrix);
    chips.setColorAt(i,tint.setScalar(.72+rng()*.26));
  }
  chips.castShadow=chips.receiveShadow=true;
  stage.add(chips);
  stage.add(anchoredOcclusion(origin.x,origin.z,1.92,1.73),anchoredOcclusion(target.x,target.z,1.55,1.43));

  return {stage,key,fill,fogColor};
}

