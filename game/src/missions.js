import { AIRCRAFT, FUEL, MISSIONS, WORLD_SIZE, SEA_LEVEL } from './config.js';
import { Vec3, SeededPRNG, clamp, lerp } from './math3d.js';
import { Aircraft } from './aircraft.js';
import { Terrain } from './terrain.js';
import { RingChain } from './rings.js';
import { Runway } from './runway.js';

export function makePlane(x = 0, y = 80, z = -120, heading = 0) {
  const p = new Aircraft();
  p.position = new Vec3(x, y, z);
  p.velocity = new Vec3(Math.sin(heading) * 55, 0, Math.cos(heading) * 55);
  p.heading = heading;
  p.pitch = 0;
  p.roll = 0;
  p.throttle = 0.55;
  p.fuel = FUEL.CAPACITY;
  p.hull = 100;
  p.propRotation = 0;
  p.time = 0;
  p.speed = 55;
  p.altitude = y;
  p.verticalSpeed = 0;
  p.stalled = false;
  p.onGround = false;
  p.crashed = false;
  p.landed = false;
  p.landingScore = 0;
  return p;
}

function missionDef(type) {
  if (type === 'RING_RACE') return { type, ...MISSIONS.RING_RACE };
  if (type === 'CARGO_HAUL') return { type, ...MISSIONS.CARGO_HAUL };
  if (type === 'CANYON_RECON') return { type, ...MISSIONS.CANYON_RECON };
  return { type: 'RING_RACE', ...MISSIONS.RING_RACE };
}

export function newWorld(seed = 1, missionType = 'RING_RACE') {
  const prng = new SeededPRNG(seed);
  const terrain = new Terrain(seed);
  const chain = new RingChain(seed, missionType);
  const runwayX = 180;
  const runwayZ = 120;
  const runway = new Runway(runwayX, runwayZ, 0);
  // place cargo haul final beacon near runway
  if (missionType === 'CARGO_HAUL' && chain.rings.length > 0) {
    const last = chain.rings[chain.rings.length - 1];
    last.x = runwayX;
    last.z = runwayZ - 120;
  }
  const def = missionDef(missionType);
  const world = {
    seed,
    prng,
    terrain,
    chain,
    runway,
    missionType,
    missionName: def.name,
    missionDescription: def.description,
    time: 0,
    score: 0,
    status: 'countdown', // countdown|active|complete|failed
    countdown: 3,
    timeLimit: def.timeLimit || 0,
    message: 'Get ready',
    beaconsCleared: 0,
    flagsCleared: 0,
    ringsCleared: 0,
    landed: false,
    finished: false,
  };
  return world;
}

export function currentTarget(world) {
  const rings = world.chain.rings;
  for (let i = 0; i < rings.length; i++) {
    if (!rings[i].passed) {
      const r = rings[i];
      const label = world.missionType === 'CARGO_HAUL'
        ? (i < rings.length - 1 ? `Beacon ${i + 1}` : 'Runway approach')
        : world.missionType === 'CANYON_RECON'
          ? `Flag ${i + 1}`
          : `Ring ${i + 1}`;
      return { x: r.x, y: world.terrain.getHeight(r.x, r.z) + 40, z: r.z, radius: r.radius, index: i, label };
    }
  }
  if (world.missionType === 'CARGO_HAUL' && !world.landed) {
    return { x: world.runway.x, y: 10, z: world.runway.z, radius: 30, index: rings.length, label: 'Land on runway' };
  }
  return null;
}

function applyInput(plane, input, dt) {
  const rollInput = (input.left ? 1 : 0) - (input.right ? 1 : 0);
  const pitchInput = (input.up ? 1 : 0) - (input.down ? 1 : 0);
  const targetRoll = rollInput * 0.8;
  plane.roll = lerp(plane.roll, targetRoll, clamp(0, 1, dt * 3));
  plane.pitch += pitchInput * AIRCRAFT.PITCH_RATE * dt;
  plane.pitch = clamp(-0.5, 0.5, plane.pitch);
  // natural pitch stability
  plane.pitch = lerp(plane.pitch, plane.pitch * 0.98, clamp(0, 1, dt * 1.5));

  let throttle = plane.throttle;
  if (input.throttleUp) throttle += dt * 0.5;
  if (input.throttleDown) throttle -= dt * 0.5;
  plane.throttle = clamp(0, 1, throttle);
}

function flightModel(plane, world, dt) {
  const speedTarget = 20 + plane.throttle * (AIRCRAFT.MAX_SPEED - 20);
  const accel = (speedTarget - plane.speed) * (plane.throttle > 0.5 ? 0.8 : 0.5);
  plane.speed += accel * dt;
  plane.speed = clamp(0, AIRCRAFT.CRASH_SPEED + 10, plane.speed);

  const stall = plane.speed < AIRCRAFT.STALL_SPEED;
  plane.stalled = stall;

  // turn from bank
  const turnRate = (AIRCRAFT.TURN_RATE * plane.roll) * (plane.speed / AIRCRAFT.MAX_SPEED);
  plane.heading += turnRate * dt;

  // pitch affects vertical speed, but stall reduces climb authority
  const climbAuthority = stall ? 0.15 : 1.0;
  const targetVS = plane.pitch * plane.speed * 0.8 * climbAuthority - (stall ? 18 : 0);
  plane.verticalSpeed = lerp(plane.verticalSpeed, targetVS, clamp(0, 1, dt * 2));
  // gravity/nose drop when stalled
  if (stall) plane.verticalSpeed -= 12 * dt;

  const forwardX = Math.sin(plane.heading);
  const forwardZ = Math.cos(plane.heading);
  plane.velocity.x = forwardX * plane.speed;
  plane.velocity.z = forwardZ * plane.speed;
  plane.velocity.y = plane.verticalSpeed;

  plane.position.x += plane.velocity.x * dt;
  plane.position.y += plane.velocity.y * dt;
  plane.position.z += plane.velocity.z * dt;

  // keep in world bounds softly
  const limit = WORLD_SIZE / 2 - 20;
  plane.position.x = clamp(-limit, limit, plane.position.x);
  plane.position.z = clamp(-limit, limit, plane.position.z);

  // terrain / sea collision
  const ground = Math.max(SEA_LEVEL, world.terrain.getHeight(plane.position.x, plane.position.z));
  plane.groundHeight = ground;
  const minAlt = ground + 3;
  if (plane.position.y < minAlt) {
    const impact = Math.max(0, -plane.verticalSpeed);
    plane.position.y = minAlt;
    plane.verticalSpeed = Math.max(0, plane.verticalSpeed);
    // scrape damage
    if (impact > 2 || plane.speed > 40) {
      plane.hull -= (2 + impact * 0.3 + plane.speed * 0.01) * dt * 10;
    }
    // heavy impact
    if (impact > 15) plane.hull -= impact * 0.5;
    plane.onGround = ground >= SEA_LEVEL + 1 && impact < 3 && plane.speed < 55;
  } else {
    plane.onGround = false;
  }

  // overspeed damage
  if (plane.speed > AIRCRAFT.CRASH_SPEED) {
    plane.hull -= dt * (plane.speed - AIRCRAFT.CRASH_SPEED) * 0.8;
  }
  // stall buffet damage (mild)
  if (stall && plane.position.y > minAlt + 10) {
    plane.hull -= dt * 0.5;
  }

  // fuel burn by throttle
  const burn = FUEL.BURN_RATE + (FUEL.BURN_RATE_HIGH - FUEL.BURN_RATE) * plane.throttle;
  plane.fuel -= burn * dt;
  if (plane.fuel <= 0) {
    plane.fuel = 0;
    plane.throttle = Math.min(plane.throttle, 0.05);
  }

  plane.hull = clamp(0, 100, plane.hull);
  plane.altitude = plane.position.y;
  plane.propRotation += dt * (6 + plane.throttle * 18);
  plane.time += dt;

  if (plane.hull <= 0) {
    plane.crashed = true;
    plane.speed = 0;
  }
}

function updateMission(world, plane, dt) {
  if (world.status === 'countdown') {
    world.countdown -= dt;
    world.message = `Starting in ${Math.max(0, Math.ceil(world.countdown))}...`;
    if (world.countdown <= 0) {
      world.status = 'active';
      world.message = world.missionDescription;
    }
    return;
  }
  if (world.status !== 'active') return;

  world.time += dt;
  world.chain.update(dt);

  const progressBefore = world.chain.getProgress().passed;
  world.chain.checkPasses(plane);
  const progress = world.chain.getProgress();
  const gained = progress.passed - progressBefore;
  if (gained > 0) {
    world.score += gained * 100;
    if (world.missionType === 'RING_RACE') {
      world.ringsCleared = progress.passed;
      world.message = `Ring ${progress.passed}/${progress.total}`;
    } else if (world.missionType === 'CARGO_HAUL') {
      world.beaconsCleared = Math.min(progress.passed, MISSIONS.CARGO_HAUL.beacons);
      world.message = world.beaconsCleared >= MISSIONS.CARGO_HAUL.beacons
        ? 'Beacons clear - land on the runway'
        : `Beacon ${world.beaconsCleared}/${MISSIONS.CARGO_HAUL.beacons}`;
    } else if (world.missionType === 'CANYON_RECON') {
      world.flagsCleared = progress.passed;
      world.message = `Flag ${progress.passed}/${progress.total}`;
    }
  }

  if (world.missionType === 'RING_RACE') {
    const remaining = Math.max(0, world.timeLimit - world.time);
    if (world.chain.isComplete()) {
      world.status = 'complete';
      world.finished = true;
      world.score += Math.floor(remaining * 10);
      world.message = `Race complete! Score ${world.score}`;
    } else if (remaining <= 0) {
      world.status = 'failed';
      world.finished = true;
      world.message = 'Time up!';
    }
  } else if (world.missionType === 'CARGO_HAUL') {
    const allBeacons = world.beaconsCleared >= MISSIONS.CARGO_HAUL.beacons;
    if (allBeacons && world.runway.isApproaching(plane)) {
      world.message = 'On approach - land gently';
    }
    if (allBeacons && plane.onGround && plane.speed < 15 && world.runway.getDistance(plane) < 140) {
      const landing = world.runway.checkLanding(plane);
      world.landed = true;
      plane.landed = true;
      plane.landingScore = landing.score;
      world.score += landing.score + MISSIONS.CARGO_HAUL.landingBonus;
      world.status = 'complete';
      world.finished = true;
      world.message = `Delivered! Landing score ${landing.score}`;
    }
    if (world.time > 600) {
      world.status = 'failed';
      world.finished = true;
      world.message = 'Mission timed out';
    }
  } else if (world.missionType === 'CANYON_RECON') {
    // bonus for low altitude passes is awarded by proximity; we approximate: if near a passed flag and low, add bonus once
    if (gained > 0) {
      const agl = plane.position.y - world.terrain.getHeight(plane.position.x, plane.position.z);
      if (agl < 40) {
        world.score += MISSIONS.CANYON_RECON.altitudeBonus;
        world.message = `Low pass! Flag ${progress.passed}/${progress.total}`;
      }
    }
    if (world.chain.isComplete()) {
      world.status = 'complete';
      world.finished = true;
      world.message = `Recon complete! Score ${world.score}`;
    }
    if (world.time > 600) {
      world.status = 'failed';
      world.finished = true;
      world.message = 'Mission timed out';
    }
  }

  if (plane.crashed) {
    world.status = 'failed';
    world.finished = true;
    world.message = 'Aircraft destroyed';
  }
  if (plane.fuel <= 0 && !plane.onGround && world.status === 'active') {
    world.message = 'Out of fuel!';
  }
}

export function stepPlane(plane, world, input, dt) {
  if (world.status === 'countdown') {
    // allow gentle throttle/prop spin but no movement
    plane.propRotation += dt * (6 + plane.throttle * 18);
    plane.time += dt;
    updateMission(world, plane, dt);
    return;
  }
  if (world.status === 'complete' || world.status === 'failed') {
    // settle plane if crashed/landed
    if (!plane.landed) {
      plane.throttle = lerp(plane.throttle, 0, clamp(0, 1, dt * 0.5));
      if (!plane.onGround) {
        plane.verticalSpeed -= 9 * dt;
        plane.position.y += plane.verticalSpeed * dt;
        const ground = Math.max(SEA_LEVEL, world.terrain.getHeight(plane.position.x, plane.position.z)) + 3;
        if (plane.position.y < ground) { plane.position.y = ground; plane.verticalSpeed = 0; plane.onGround = true; }
      } else {
        plane.speed = lerp(plane.speed, 0, clamp(0, 1, dt * 0.5));
      }
    }
    plane.propRotation += dt * (2 + plane.throttle * 10);
    return;
  }

  applyInput(plane, input, dt);
  flightModel(plane, world, dt);
  updateMission(world, plane, dt);
}
