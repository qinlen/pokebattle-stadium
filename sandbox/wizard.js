import * as T from 'three';

export function createWizard(scene) {
  const root = new T.Group();
  const belt = new T.Group();
  const body = new T.Group();
  root.add(belt);
  belt.add(body);
  scene.add(root);
  const resources = new Set();
  const own = item => (resources.add(item), item);
  const material = (color, metalness=0, roughness=.84) => own(new T.MeshStandardMaterial({color,metalness,roughness}));
  const velvet=material(0x263b59), lining=material(0x1b293a);
  const leather=material(0x3b302c), gold=material(0x99794a,.57,.41);
  const skin=material(0xb9896a), scarf=material(0x713d36), wood=material(0x574538);
  const crystal=material(0x72b5c0,.27,.21);
  crystal.emissive.setHex(0x2b859a);
  crystal.emissiveIntensity=.3;
  const sphere = own(new T.SphereGeometry(1,14,10));
  const mesh = (parent, geometry, mat, x,y,z) => {
    const leaf=new T.Mesh(geometry,mat);
    leaf.position.set(x,y,z);
    leaf.castShadow=true;
    leaf.receiveShadow=true;
    parent.add(leaf);
    return leaf;
  };
  const ellipsoid=(parent,mat,x,y,z,sx,sy,sz) => {
    const leaf=mesh(parent,sphere,mat,x,y,z);
    leaf.scale.set(sx,sy,sz);
    return leaf;
  };
  const cyl=(parent,mat,x,y,z,top,bottom,h,segments=12) =>
    mesh(parent,own(new T.CylinderGeometry(top,bottom,h,segments)),mat,x,y,z);

  const hips=cyl(body,velvet,0,.7,0,.22,.33,.54,20);
  hips.scale.z=.68;
  const coat=cyl(body,velvet,0,1.18,0,.26,.216,.47,16);
  coat.scale.z=.74;
  cyl(body,gold,0,.445,0,.333,.336,.037,20).scale.z=.681;
  cyl(body,leather,0,.94,0,.247,.247,.105,18).scale.z=.75;
  const buckle=mesh(body,own(new T.BoxGeometry(.12,.09,.04)),gold,0,.94,.195);
  buckle.rotation.z=.08;
  ellipsoid(body,leather,-.24,.84,-.031,.105,.18,.12);

  const head=new T.Group();
  body.add(head);
  head.position.set(0,1.53,0);
  ellipsoid(head,velvet,0,.13,-.03,.203,.226,.189);
  ellipsoid(head,lining,0,.112,.096,.153,.172,.113);
  ellipsoid(head,skin,0,.112,.133,.127,.144,.087);
  ellipsoid(head,skin,0,.106,.214,.032,.044,.03);
  ellipsoid(head,scarf,0,-.021,.03,.185,.065,.175);
  const hoodTrim=mesh(head,own(new T.TorusGeometry(.151,.013,6,23)),gold,0,.116,.146);
  hoodTrim.scale.y=1.1;

  const legs=[];
  for (const sign of [-1,1]) {
    const pivot=new T.Group();
    pivot.position.set(sign*.147,.63,0);
    root.add(pivot);
    cyl(pivot,lining,0,-.15,0,.104,.076,.34);
    const shin=new T.Group();
    shin.position.y=-.292;
    pivot.add(shin);
    cyl(shin,leather,0,-.14,0,.083,.075,.29);
    cyl(shin,gold,0,-.023,0,.087,.087,.025);
    ellipsoid(shin,leather,0,-.288,.074,.088,.076,.161);
    legs.push({pivot,shin});
  }

  const arms=[];
  for (const sign of [-1,1]) {
    const joint=new T.Group();
    joint.position.set(sign*.229,1.37,.015);
    body.add(joint);
    ellipsoid(joint,matShoulder(sign),0,-.04,0,.139,.144,.133);
    cyl(joint,velvet,0,-.147,0,.121,.088,.289);
    const elbow=new T.Group();
    elbow.position.y=-.263;
    joint.add(elbow);
    cyl(elbow,velvet,0,-.11,0,.09,.114,.25);
    cyl(elbow,gold,0,-.227,0,.111,.117,.029);
    ellipsoid(elbow,leather,0,-.285,.013,.061,.085,.064);
    arms.push({joint,elbow});
  }
  function matShoulder(sign) { return sign > 0 ? leather : velvet; }

  const staff=new T.Group();
  staff.position.set(.016,-.296,.045);
  staff.rotation.x=Math.PI*.5;
  arms[1].elbow.add(staff);
  cyl(staff,wood,0,.29,0,.029,.045,1.26,9);
  for (const y of [-.26,.16,.27,.77,.88]) cyl(staff,gold,0,y,0,.046,.044,.042,10);
  const staffGem=mesh(staff,own(new T.OctahedronGeometry(.101)),crystal,0,1.005,0);
  staffGem.scale.set(.71,1.78,.71);
  for (let i=0;i<3;i++) {
    const arm=mesh(staff,own(new T.TorusGeometry(.092,.015,5,14,Math.PI*1.37)),gold,0,.957,0);
    arm.rotation.y=i*Math.PI/3;
    arm.rotation.z=-.3+i*.27;
  }
  const hand=new T.Object3D();
  hand.position.y=1.02;
  staff.add(hand);

  const capeGeometry=own(new T.PlaneGeometry(1,1,12,18));
  const capePosition=capeGeometry.getAttribute('position');
  const capeColor=[];
  const color=new T.Color();
  for(let row=0;row<=18;row++) {
    for(let column=0;column<=12;column++) {
      color.set(row===17 || column===1 || column===11 ? 0x9b8658 : 0x344765);
      capeColor.push(color.r,color.g,color.b);
    }
  }
  capeGeometry.setAttribute('color',new T.Float32BufferAttribute(capeColor,3));
  const cloth=own(new T.MeshStandardMaterial({color:0xffffff,side:T.DoubleSide,vertexColors:true,roughness:.97}));
  const cape=mesh(body,capeGeometry,cloth,0,0,0);
  cape.frustumCulled=false;

  let stride=0;
  let facing=0;
  const localHand=new T.Vector3();
  const lerp=T.MathUtils.lerp;
  function animate(dt,time,position,move,facingPoint,cast) {
    const speed=Math.hypot(move.x,move.z);
    const walking=Math.min(1,speed/3);
    stride+=dt*(3+speed*2.4);
    if (facingPoint || speed>.08) {
      const yaw=facingPoint ? Math.atan2(facingPoint.x-position.x,facingPoint.z-position.z) : Math.atan2(move.x,move.z);
      facing+=Math.atan2(Math.sin(yaw-facing),Math.cos(yaw-facing))*(1-Math.exp(-dt*12));
    }
    root.position.copy(position);
    root.rotation.y=facing;
    body.position.y=.019*Math.sin(stride*2)*walking;
    const u=cast ? Math.min(1,cast.phaseTime/cast.phaseDuration) : 0;
    const anticipation=cast?.phase==='anticipate' ? Math.sin(u*Math.PI*.5) : 0;
    const raised=cast?.phase==='charge' ? T.MathUtils.smootherstep(u,0,1) : 0;
    const release=cast?.phase==='flight' ? Math.exp(-u*3.2) : 0;
    const settle=cast && ['attach','tension','impact'].includes(cast.phase) ? .28*Math.exp(-cast.phaseTime*3) : 0;
    const shifting=anticipation+raised*.3;
    body.rotation.set(.077*walking+.19*anticipation-.14*raised+.13*release, -.26*shifting+.28*release, .012*Math.sin(time*2.3)+.15*shifting);
    head.rotation.x=-.12*raised-.11*release;
    const swing=Math.sin(stride);
    for(let i=0;i<2;i++) {
      const sign=i*2-1;
      legs[i].pivot.rotation.x=sign*swing*.6*walking-.17*shifting;
      legs[i].shin.rotation.x=Math.max(0,-sign*swing)*.81*walking+.22*shifting;
    }
    arms[0].joint.rotation.set(.18+swing*.32*walking-.88*raised-.46*release,0,-.18-.35*raised);
    arms[0].elbow.rotation.x=-.2-.88*raised;
    const charging=cast?.phase==='charge';
    arms[1].joint.rotation.set(-.27-swing*.22*walking+.41*anticipation-(charging?.42+raised*1.35:0)-1.37*release-.5*settle,0,.28+.54*shifting+.19*release);
    arms[1].elbow.rotation.set(-.33-.43*anticipation-.68*raised+.24*release,0,.07+.22*raised);
    staff.rotation.x=lerp(1.88,.85,Math.max(raised,release));
    crystal.emissiveIntensity=.28+2.2*raised+1.9*release;

    for(let row=0;row<=18;row++) {
      const v=row/18;
      for(let col=0;col<=12;col++) {
        const x=col/6-1;
        const fold=Math.cos(x*12-v*3+time*.88)*.045*v;
        const wind=Math.sin(time*2.6+v*5+x)*v*.069+Math.sin(stride+v*5+x)*walking*v*.11;
        capePosition.setXYZ(row*13+col,x*(.235+v*.19)+wind*v,1.41-v*1.13+Math.abs(x)*v*.12,
          -.18-v*.21+Math.abs(x)**1.6*.10+fold+wind-v*.43*walking-.25*v*release);
      }
    }
    capePosition.needsUpdate=true;
    capeGeometry.computeVertexNormals();
    root.updateMatrixWorld(true);
    hand.getWorldPosition(localHand);
  }

  return {
    animate,
    hand:localHand,
    dispose(){scene.remove(root); for(const item of resources)item.dispose();}
  };
}
