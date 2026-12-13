import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { groundHeight } from './terrain.js';

const TOWER_Z = -13;
const STEP = 1 / 60;
const WORLD_EDGE = 42;
const IDENTITY = new THREE.Quaternion();
const Z_AXIS = new THREE.Vector3(0, 0, 1);
const PALETTE = [0x877a64, 0xa2977e, 0x928975, 0xa99b80, 0x7a7463, 0x96907c, 0xb2a284];
let rapierReady;

function random(seed) {
  let state = seed >>> 0;
  return () => {
    state = Math.imul(state, 1664525) + 1013904223 >>> 0;
    return state / 4294967296;
  };
}

function towerPlan() {
  const stones = [];
  const rng = random(24123);
  const add = (x, y, z, width, height, depth, course, type = 'wall', angle = 0) => {
    const color = new THREE.Color(PALETTE[Math.floor(rng() * PALETTE.length)]);
    if (type === 'dressing') color.lerp(new THREE.Color(0xc2af8c), .56);
    if (course === 0) color.multiplyScalar(.80);
    stones.push({ position: new THREE.Vector3(x, y, z), scale: new THREE.Vector3(width, height, depth), course,
      type, rotation: new THREE.Quaternion().setFromAxisAngle(Z_AXIS, angle), color });
  };
  const span = (start, end, length, stagger, place) => {
    const edges = [start];
    for (let edge = start + length * (stagger ? .60 : 1); edge < end - length * .40; edge += length) {
      edges.push(edge + (rng() - .5) * .10);
    }
    edges.push(end);
    for (let i = 1; i < edges.length; i++) place((edges[i - 1] + edges[i]) * .5, edges[i] - edges[i - 1] - .026);
  };
  let y = 0;
  for (let row = 0; row <= 10; row++) {
    const height = row === 0 ? .47 : row === 10 ? .28 : .64;
    const midY = y + height * .5;
    const stagger = row % 2;
    const cornice = row === 10;
    const thickness = row === 0 || cornice ? .87 : .71;
    const edge = 2.22 + thickness * .5;
    const interval = cornice ? .73 : .84;
    const gate = [.99, .99, .99, .82, .43][row] ?? 0;
    const opening = gate || (row === 6 || row === 7 ? .35 : 0);
    const front = (x, width) => add(x, midY, TOWER_Z + 2.22, width, height - .025, thickness, row);
    if (opening) {
      span(-edge, -opening, interval, stagger, front);
      span(opening, edge, interval, stagger, front);
    } else span(-edge, edge, interval, stagger, front);
    span(-edge, edge, interval, !stagger, (x, width) => {
      add(x, midY, TOWER_Z - 2.22, width, height - .025, thickness, row);
    });
    for (const side of [-1, 1]) {
      const inner = 2.22 - thickness * .5 - .01;
      const place = (z, depth) => add(side * 2.22, midY, TOWER_Z + z, thickness, height - .025, depth, row);
      const slit = (row === 5 || row === 6) && side === -1;
      if (slit) {
        span(-inner, -.30, interval, stagger, place);
        span(.30, inner, interval, stagger, place);
      } else span(-inner, inner, interval, stagger, place);
    }
    y += height;
  }
  for (const side of [-1, 1]) {
    for (const x of [-2.18, -.74, .74, 2.18]) {
      add(x, y + .36, TOWER_Z + side * 2.24, .72, .72, .74, 11, 'dressing');
      add(x, y + .79, TOWER_Z + side * 2.24, .80, .14, .80, 12, 'dressing');
    }
    for (const z of [-.76, .76]) {
      add(side * 2.22, y + .36, TOWER_Z + z, .74, .72, .72, 11, 'dressing');
      add(side * 2.22, y + .79, TOWER_Z + z, .80, .14, .80, 12, 'dressing');
    }
    for (const midY of [.27, .79, 1.31]) add(side * 1.075, midY, TOWER_Z + 2.72, .28, .49, .35, 1, 'trim');
  }
  for (let index = 0; index < 9; index++) {
    const angle = (index + .5) * Math.PI / 9;
    add(Math.cos(angle) * 1.06, 1.58 + Math.sin(angle) * 1.06, TOWER_Z + 2.72,
      .345, index === 4 ? .36 : .29, .36, 3, 'trim', angle - Math.PI / 2);
  }
  add(0, 4.85, TOWER_Z + 2.66, 1.13, .18, .42, 7, 'trim');
  add(0, 3.47, TOWER_Z + 2.66, 1.01, .18, .45, 5, 'trim');
  return stones;
}

function stoneModel() {
  const shape = new THREE.Shape();
  shape.moveTo(-.42, -.33);
  shape.lineTo(-.32, -.42);
  shape.lineTo(.30, -.42);
  shape.lineTo(.42, -.31);
  shape.lineTo(.42, .29);
  shape.lineTo(.33, .42);
  shape.lineTo(-.29, .42);
  shape.lineTo(-.42, .32);
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: .84, bevelEnabled: true, bevelSegments: 1,
    bevelSize: .08, bevelThickness: .08, steps: 1, curveSegments: 1 });
  geometry.translate(0, 0, -.42);
  const positions = geometry.getAttribute('position');
  const uvs = geometry.getAttribute('uv');
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i), y = positions.getY(i), z = positions.getZ(i);
    const grain = Math.sin(x * 74 + y * 65 + z * 120) * .018;
    positions.setXYZ(i, x + grain, y + grain * .70, z + grain * .53);
    uvs.setXY(i, uvs.getX(i) + .5, uvs.getY(i) + .5);
  }
  geometry.computeVertexNormals();
  return geometry;
}

function stoneTexture() {
  const size = 128;
  const pixels = new Uint8Array(size * size * 4);
  const rng = random(988);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size * Math.PI * 2;
      const v = y / size * Math.PI * 2;
      const layers = Math.sin(v * 13 + Math.sin(u * 3 + v) * 1.9 + Math.sin(u * 10) * .74);
      const mineral = Math.sin(u * 5 + Math.sin(v * 4) * 2) * Math.sin(v * 7 + u * 3);
      const pit = rng() < .075 ? 46 * rng() : 0;
      const value = Math.max(0, Math.min(255, 213 + 15 * mineral + 10 * layers + 39 * (rng() - .5) - pit));
      pixels.set([value, value, value, 255], (y * size + x) * 4);
    }
  }
  const texture = new THREE.DataTexture(pixels, size, size);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

function terrainCollider() {
  const cells = WORLD_EDGE * 2;
  const stride = cells + 1;
  const positions = new Float32Array(stride * stride * 3);
  const indices = new Uint32Array(cells * cells * 6);
  let count = 0;
  for (let z = 0; z <= cells; z++) {
    for (let x = 0; x <= cells; x++) {
      const px = x - WORLD_EDGE;
      const pz = z - WORLD_EDGE - 9;
      positions.set([px, groundHeight(px, pz), pz], 3 * (x + z * stride));
      if (x < cells && z < cells) {
        const i = x + z * stride;
        indices.set([i, i + stride, i + 1, i + 1, i + stride, i + stride + 1], count);
        count += 6;
      }
    }
  }
  return RAPIER.ColliderDesc.trimesh(positions, indices).setFriction(.91).setRestitution(.06);
}

function touches(a, b) {
  const x = (a.scale.x + b.scale.x) * .5 - Math.abs(a.position.x - b.position.x);
  const y = (a.scale.y + b.scale.y) * .5 - Math.abs(a.position.y - b.position.y);
  const z = (a.scale.z + b.scale.z) * .5 - Math.abs(a.position.z - b.position.z);
  return x > -.095 && y > -.085 && z > -.095 &&
    Number(x > .105) + Number(y > .105) + Number(z > .105) >= 2;
}

export async function createPhysics(scene, { onContact = () => {}, onFracture = () => {} } = {}) {
  await (rapierReady ??= RAPIER.init());
  const plan = towerPlan();
  const geometry = stoneModel();
  const texture = stoneTexture();
  texture.colorSpace = THREE.SRGBColorSpace;
  const bump = texture.clone();
  bump.colorSpace = THREE.NoColorSpace;
  bump.needsUpdate = true;
  const material = new THREE.MeshStandardMaterial({ map: texture, bumpMap: bump, bumpScale: .075, roughness: .92 });
  const stones = new THREE.InstancedMesh(geometry, material, plan.length);
  stones.name = 'Gatewatch tower masonry';
  stones.castShadow = stones.receiveShadow = true;
  stones.frustumCulled = false;
  stones.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  plan.forEach((stone, i) => stones.setColorAt(i, stone.color));
  scene.add(stones);

  const transform = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const rotation = new THREE.Quaternion();
  const center = new THREE.Vector3(0, 0, TOWER_Z);
  const events = new RAPIER.EventQueue(true);
  let world, ground, controller, player, playerCollider;
  let pieces, links, byCollider, byBody, clock, accumulator, generation;
  let broken, dislodged, active, contacts, timing, moving, impacts;

  function connect(a, b, rng) {
    if (a.fixed && b.fixed) return;
    const mid = a.position.clone().lerp(b.position, .5);
    const invA = a.rotation.clone().invert();
    const invB = b.rotation.clone().invert();
    const params = RAPIER.JointData.fixed(mid.clone().sub(a.position).applyQuaternion(invA), invA,
      mid.clone().sub(b.position).applyQuaternion(invB), invB);
    const joint = world.createImpulseJoint(params, a.body, b.body, false);
    joint.setContactsEnabled(false);
    const strength = .32 + rng() * .24 + (a.fixed || b.fixed ? .16 : 0);
    const link = { joint, a, b, strength, wear: 0 };
    links.push(link);
    a.links.push(link);
    b.links.push(link);
  }

  function reset() {
    if (world) world.free();
    events.clear();
    world = new RAPIER.World({ x: 0, y: -10.8, z: 0 });
    world.timestep = STEP;
    world.numSolverIterations = 6;
    world.maxCcdSubsteps = 2;
    ground = world.createCollider(terrainCollider());
    controller = world.createCharacterController(.045);
    controller.enableAutostep(.33, .24, true);
    controller.enableSnapToGround(.44);
    controller.setApplyImpulsesToDynamicBodies(true);
    controller.setCharacterMass(2.4);
    player = playerCollider = null;
    clock = accumulator = broken = dislodged = active = contacts = timing = impacts = 0;
    generation = (generation ?? 0) + 1;
    links = [];
    byBody = new Map();
    byCollider = new Map();
    moving = new Set();
    pieces = plan.map((stone, i) => {
      const fixed = stone.course === 0;
      const desc = fixed ? RAPIER.RigidBodyDesc.fixed() : RAPIER.RigidBodyDesc.dynamic()
        .setSleeping(true).setLinearDamping(.65).setAngularDamping(.92);
      const p = stone.position;
      const body = world.createRigidBody(desc.setTranslation(p.x, p.y, p.z).setRotation(stone.rotation));
      const size = stone.scale;
      const rounded = .035;
      const colliderDesc = RAPIER.ColliderDesc.roundCuboid(size.x * .5 - rounded, size.y * .5 - rounded,
        size.z * .5 - rounded, rounded).setFriction(.84).setRestitution(.10).setDensity(2.8);
      if (!fixed) colliderDesc.setActiveEvents(RAPIER.ActiveEvents.CONTACT_FORCE_EVENTS).setContactForceEventThreshold(13);
      const collider = world.createCollider(colliderDesc, body);
      const piece = { ...stone, i, body, collider, fixed, links: [], speed: 0, lastContact: -60, displaced: false };
      transform.compose(stone.position, stone.rotation, stone.scale);
      stones.setMatrixAt(i, transform);
      byBody.set(body.handle, piece);
      byCollider.set(collider.handle, piece);
      return piece;
    });
    const rng = random(55656);
    const core = pieces.filter(piece => piece.type !== 'trim');
    for (let i = 0; i < core.length; i++) {
      for (let j = i + 1; j < core.length; j++) if (touches(core[i], core[j])) connect(core[i], core[j], rng);
    }
    for (const trim of pieces.filter(piece => piece.type === 'trim')) {
      const supports = core.filter(piece => piece.position.z > TOWER_Z + 1.7)
        .sort((a, b) => trim.position.distanceToSquared(a.position) - trim.position.distanceToSquared(b.position));
      for (const support of supports.slice(0, 2)) connect(trim, support, rng);
    }
    world.step(events);
    stones.instanceMatrix.needsUpdate = true;
  }

  function cut(link) {
    if (!link.joint) return 0;
    world.removeImpulseJoint(link.joint, true);
    link.joint = null;
    broken++;
    for (const piece of [link.a, link.b]) {
      if (!piece.fixed) {
        moving.add(piece);
        piece.body.enableCcd(true);
        piece.body.wakeUp();
      }
    }
    return 1;
  }

  function strike(point, seed = 0, { radius = 2.90, power = 1, normal } = {}) {
    const rng = random(seed);
    const axis = normal ? new THREE.Vector3().copy(normal) : point.clone().sub(center).setY(0);
    if (axis.lengthSq() < .01) axis.set(0, 0, 1);
    axis.normalize();
    const kick = new THREE.Vector3();
    let amount = 0;
    let affected = 0;
    for (const link of links) {
      if (!link.joint) continue;
      const a = link.a.body.translation();
      const b = link.b.body.translation();
      position.set((a.x + b.x) * .5, (a.y + b.y) * .5, (a.z + b.z) * .5);
      const falloff = Math.max(0, 1 - position.distanceTo(point) / radius);
      link.wear += Math.pow(falloff, 1.18) * power * 1.43;
      if (link.wear >= link.strength) amount += cut(link);
    }
    for (const piece of pieces) {
      if (piece.fixed) continue;
      position.copy(piece.body.translation());
      const falloff = Math.max(0, 1 - position.distanceTo(point) / radius);
      if (!falloff) continue;
      const mass = piece.body.mass();
      kick.copy(position).sub(point).normalize().multiplyScalar(5.1);
      kick.addScaledVector(axis, -2.1);
      kick.x += (rng() - .5) * 2.5;
      kick.y += 4.3 + rng() * 2.0;
      kick.z += (rng() - .5) * 2.5;
      kick.multiplyScalar(mass * Math.pow(falloff, .68) * power);
      piece.body.applyImpulse(kick, true);
      const torque = .20 * falloff * mass * power;
      piece.body.applyTorqueImpulse({ x: (rng() - .5) * torque, y: (rng() - .5) * torque, z: (rng() - .5) * torque }, true);
      affected++;
    }
    if (amount) onFracture({ point: point.clone(), amount, intensity: Math.min(power, 1.8), seed });
    impacts++;
    return { amount, affected };
  }

  function contactsAndStress() {
    const hardContacts = [];
    events.drainContactForceEvents(event => {
      const a = byCollider.get(event.collider1());
      const b = byCollider.get(event.collider2());
      const speed = Math.max(a?.speed ?? 0, b?.speed ?? 0);
      const lead = (a?.speed ?? 0) >= (b?.speed ?? 0) ? a : b;
      if (!lead || lead.fixed || speed < 1.65) return;
      const force = event.totalForceMagnitude();
      const intensity = Math.min(1.2, force * STEP / Math.max(.15, lead.body.mass()) * .19);
      if (intensity < .17) return;
      const other = lead === a ? b : a;
      if (other && intensity > .45) {
        for (const link of other.links) if (link.joint) link.wear += (intensity - .45) * .092;
      }
      if (clock - lead.lastContact < .12) return;
      lead.lastContact = clock;
      const direction = event.maxForceDirection();
      hardContacts.push({ lead, other, direction, force, intensity });
    });
    hardContacts.sort((a, b) => b.force - a.force);
    for (const { lead, other, direction, force, intensity } of hardContacts.slice(0, 7)) {
      const point = new THREE.Vector3().copy(lead.body.translation());
      let found = false;
      world.contactPair(lead.collider, other?.collider ?? ground, manifold => {
        if (!found && manifold.numSolverContacts()) {
          point.copy(manifold.solverContactPoint(0));
          found = true;
        }
      });
      const normal = new THREE.Vector3().copy(direction);
      if (normal.y < 0) normal.negate();
      contacts++;
      onContact({ point, normal, intensity, force });
    }
    let amount = 0;
    const point = new THREE.Vector3();
    for (const link of links) {
      if (link.joint && link.wear >= link.strength) {
        point.add(link.a.body.translation()).add(link.b.body.translation());
        amount += cut(link);
      }
    }
    if (amount) onFracture({ point: point.multiplyScalar(.5 / amount), amount, intensity: .42, seed: broken });
  }

  function step(dt) {
    const start = performance.now();
    accumulator += Math.min(dt, STEP * 4);
    let ticks = 0;
    while (accumulator + 1e-8 >= STEP) {
      accumulator -= STEP;
      clock += STEP;
      for (const piece of pieces) {
        if (piece.fixed || piece.body.isSleeping()) {
          piece.speed = 0;
        } else {
          const v = piece.body.linvel();
          piece.speed = Math.hypot(v.x, v.y, v.z);
        }
      }
      world.step(events);
      contactsAndStress();
      ticks++;
    }
    if (ticks) {
      let changed = false;
      active = 0;
      for (const piece of pieces) {
        if (piece.fixed) continue;
        const awake = !piece.body.isSleeping();
        if (awake) active++;
        if (!awake && !moving.has(piece)) continue;
        if (awake) moving.add(piece);
        else moving.delete(piece);
        position.copy(piece.body.translation());
        rotation.copy(piece.body.rotation());
        if (!piece.displaced && (position.distanceToSquared(piece.position) > .12 ** 2 ||
          rotation.angleTo(piece.rotation) > .23)) {
          dislodged++;
          piece.displaced = true;
        }
        transform.compose(position, rotation, piece.scale);
        stones.setMatrixAt(piece.i, transform);
        changed = true;
      }
      if (changed) stones.instanceMatrix.needsUpdate = true;
    }
    timing = performance.now() - start;
  }

  function castRay(origin, direction, maxDistance = 100, { stoneOnly = false } = {}) {
    const hit = world.castRayAndGetNormal(new RAPIER.Ray(origin, direction), maxDistance, true,
      undefined, undefined, playerCollider ?? undefined, undefined,
      stoneOnly ? collider => byCollider.has(collider.handle) : undefined);
    if (!hit) return null;
    return { point: new THREE.Vector3().copy(origin).addScaledVector(direction, hit.timeOfImpact),
      normal: new THREE.Vector3().copy(hit.normal), distance: hit.timeOfImpact, body: hit.collider.parent(),
      stone: byCollider.has(hit.collider.handle) };
  }

  function attach(hit) {
    const base = hit.point.clone();
    const body = hit.body;
    const attachedGeneration = generation;
    if (!body || !byBody.has(body.handle)) return (out = new THREE.Vector3()) => out.copy(base);
    const initial = new THREE.Quaternion().copy(body.rotation()).invert();
    const offset = base.clone().sub(body.translation()).applyQuaternion(initial);
    return (out = new THREE.Vector3()) => {
      if (generation !== attachedGeneration) return out.copy(base);
      rotation.copy(body.rotation());
      return out.copy(offset).applyQuaternion(rotation).add(body.translation());
    };
  }

  function playerMove(foot, delta) {
    const height = .94;
    if (!player) {
      player = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased()
        .setTranslation(foot.x, foot.y + height, foot.z));
      playerCollider = world.createCollider(RAPIER.ColliderDesc.capsule(.60, .31), player);
    }
    const desired = { x: delta.x, y: delta.y || -.12, z: delta.z };
    controller.computeColliderMovement(playerCollider, desired);
    foot.add(controller.computedMovement());
    foot.y = Math.max(foot.y, groundHeight(foot.x, foot.z));
    player.setTranslation({ x: foot.x, y: foot.y + height, z: foot.z }, true);
    player.setNextKinematicTranslation({ x: foot.x, y: foot.y + height, z: foot.z });
    world.propagateModifiedBodyPositionsToColliders();
    return foot;
  }

  function stats() {
    const fixed = pieces.reduce((count, piece) => count + Number(piece.fixed), 0);
    return { bodies: pieces.length, pieces: pieces.length, active, sleeping: pieces.length - fixed - active,
      fixed, joints: links.length - broken, broken, dislodged, contacts, impacts, ms: timing };
  }

  function dispose() {
    generation++;
    world.free();
    events.free();
    stones.removeFromParent();
    stones.dispose();
    geometry.dispose();
    material.dispose();
    texture.dispose();
    bump.dispose();
  }

  reset();
  return { reset, step, strike, castRay, attach, playerMove, surfaceAt: groundHeight, stats, dispose };
}
