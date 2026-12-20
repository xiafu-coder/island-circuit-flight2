import { MISSIONS } from './config.js';
import { clamp } from './math3d.js';
import { makePlane, newWorld, stepPlane, currentTarget } from './missions.js';
import { renderFrame } from './render.js';

const DT = 1 / 60;

function shotConfig(shot) {
  switch (shot) {
    case 'slalom':
      return { mission: 'RING_RACE', steps: 80, label: 'Ring Race' };
    case 'approach':
      return { mission: 'CARGO_HAUL', steps: 30, label: 'Cargo Haul' };
    case 'recon':
      return { mission: 'CANYON_RECON', steps: 150, label: 'Canyon Recon' };
    case 'chase':
    default:
      return { mission: 'RING_RACE', steps: 22, label: 'Chase' };
  }
}

function makeAutopilot() {
  return { left: false, right: false, up: false, down: false, throttleUp: false, throttleDown: false, mute: true };
}

function steerToward(plane, world, input, shot) {
  const target = currentTarget(world);
  input.left = false;
  input.right = false;
  input.up = false;
  input.down = false;
  input.throttleUp = false;
  input.throttleDown = false;

  if (!target) {
    // hold gentle cruise
    input.throttleUp = plane.throttle < 0.45;
    input.throttleDown = plane.throttle > 0.5;
    input.up = plane.pitch < -0.02;
    return;
  }

  const dx = target.x - plane.position.x;
  const dz = target.z - plane.position.z;
  const dy = target.y - plane.position.y;
  const dist = Math.sqrt(dx * dx + dz * dz) || 1;
  const desiredHeading = Math.atan2(dx, dz);
  let err = desiredHeading - plane.heading;
  while (err > Math.PI) err -= Math.PI * 2;
  while (err < -Math.PI) err += Math.PI * 2;

  const desiredRoll = clamp(-0.45, 0.45, err * 0.6);
  if (plane.roll < desiredRoll - 0.04) { input.right = true; }
  else if (plane.roll > desiredRoll + 0.04) { input.left = true; }

  const desiredPitch = clamp(-0.12, 0.12, (dy / dist) * 0.45);
  if (plane.pitch < desiredPitch - 0.02) { input.up = true; }
  else if (plane.pitch > desiredPitch + 0.02) { input.down = true; }

  let desiredThrottle = 0.62;
  if (world.missionType === 'CANYON_RECON') desiredThrottle = 0.58;
  if (world.missionType === 'CARGO_HAUL') {
    const isLanding = world.beaconsCleared >= MISSIONS.CARGO_HAUL.beacons;
    desiredThrottle = isLanding ? 0.32 : 0.6;
    if (isLanding) {
      // ease down on final
      if (plane.altitude > target.y + 8) { input.down = true; input.up = false; }
      if (plane.altitude < target.y - 2) { input.up = true; input.down = false; }
    }
  }
  if (shot === 'chase') desiredThrottle = 0.68;
  if (plane.throttle < desiredThrottle - 0.02) input.throttleUp = true;
  if (plane.throttle > desiredThrottle + 0.02) input.throttleDown = true;
}

function placePlane(world, shot) {
  const t = currentTarget(world);
  if (!t) return makePlane(0, 320, -180, 0);
  const rings = world.chain.rings;

  // Approach direction: from previous ring / start toward target.
  let fromX = 0, fromZ = -250;
  if (t.index > 0 && rings[t.index - 1]) {
    fromX = rings[t.index - 1].x;
    fromZ = rings[t.index - 1].z;
  }
  const dx = t.x - fromX;
  const dz = t.z - fromZ;
  const len = Math.sqrt(dx * dx + dz * dz) || 1;
  const nx = dx / len;
  const nz = dz / len;

  // Spawn behind the target so the ring stays ahead in frame for short runs.
  let back = 155;
  let throttle = 0.5;
  if (shot === 'slalom') { back = 165; throttle = 0.5; }
  if (shot === 'approach') { back = 240; throttle = 0.3; }
  if (shot === 'recon') { back = 250; throttle = 0.5; }
  if (shot === 'chase') { back = 155; throttle = 0.5; }

  const px = t.x - nx * back;
  const pz = t.z - nz * back;
  const ground = world.terrain ? world.terrain.getHeight(px, pz) : 0;

  // Lock altitude to the current target for level short-run shots.
  let py;
  if (shot === 'chase') py = t.y + 4;
  else if (shot === 'slalom') py = t.y + 12;
  else if (shot === 'recon') py = t.y + 14;
  else if (shot === 'approach') py = ground + 42;
  else py = t.y + 6;

  const pyMin = ground + 34;
  const heading = Math.atan2(nx, nz);
  const plane = makePlane(px, Math.max(py, pyMin), pz, heading);
  plane.pitch = 0;
  plane.throttle = throttle;
  plane.speed = 20 + plane.throttle * (150 - 20);
  plane.velocity.x = Math.sin(plane.heading) * plane.speed;
  plane.velocity.y = 0;
  plane.velocity.z = Math.cos(plane.heading) * plane.speed;
  return plane;
}

export function renderShot(ctx, width, height, shot, seed) {
  const cfg = shotConfig(shot);
  const world = newWorld(seed, cfg.mission);
  const plane = placePlane(world, shot);
  const input = makeAutopilot();

  // Skip countdown so the shot shows action.
  world.status = 'active';
  world.countdown = 0;
  world.message = world.missionDescription;

  for (let i = 0; i < cfg.steps; i++) {
    steerToward(plane, world, input, shot);
    stepPlane(plane, world, input, DT);
  }

  const target = currentTarget(world);
  renderFrame(ctx, width, height, plane, world, target, DT, true);
}
