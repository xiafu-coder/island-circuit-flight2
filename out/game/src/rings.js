import { COLORS, MISSIONS } from './config.js';
import { SeededPRNG } from './math3d.js';

export class Ring {
  constructor(x, z, index) {
    this.x = x;
    this.z = z;
    this.index = index;
    this.radius = 20;
    this.passed = false;
    this.rotation = 0;
  }

  update(dt) {
    this.rotation += dt * 2;
  }

  checkPass(aircraft) {
    const dx = aircraft.position.x - this.x;
    const dz = aircraft.position.z - this.z;
    const distance = Math.sqrt(dx * dx + dz * dz);
    
    if (distance < this.radius && !this.passed) {
      this.passed = true;
      return true;
    }
    return false;
  }

  draw(ctx, width, height, camera) {
    const screenX = this.x - camera.x + width / 2;
    const screenY = this.z - camera.z + height / 2;
    
    if (screenX < -50 || screenX > width + 50 || screenY < -50 || screenY > height + 50) {
      return;
    }
    
    ctx.save();
    ctx.translate(screenX, screenY);
    ctx.rotate(this.rotation);
    
    const distance = Math.sqrt(
      Math.pow(this.x - camera.x, 2) + 
      Math.pow(this.z - camera.z, 2)
    );
    const scale = Math.max(0.3, 1 - distance / 500);
    const size = this.radius * scale;
    
    ctx.strokeStyle = this.passed ? '#888' : COLORS.RING;
    ctx.lineWidth = 3 * scale;
    ctx.fillStyle = this.passed ? 'rgba(136, 136, 136, 0.3)' : `rgba(255, 215, 0, ${0.3 + scale * 0.4})`;
    
    ctx.beginPath();
    ctx.arc(0, 0, size, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    
    if (!this.passed) {
      ctx.fillStyle = COLORS.RING;
      ctx.font = `${12 * scale}px Arial`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(this.index + 1, 0, 0);
    }
    
    ctx.restore();
  }
}

export class RingChain {
  constructor(seed, missionType) {
    this.prng = new SeededPRNG(seed);
    this.rings = [];
    this.missionType = missionType;
    this.generateRings();
  }

  generateRings() {
    if (this.missionType === 'RING_RACE') {
      this.generateRingRace();
    } else if (this.missionType === 'CARGO_HAUL') {
      this.generateCargoHaul();
    } else if (this.missionType === 'CANYON_RECON') {
      this.generateCanyonRecon();
    }
  }

  generateRingRace() {
    // A slalom corridor running north (+z) from just ahead of the spawn point:
    // each ring wanders a little around the heading so the chain reads as a course.
    let currentX = this.prng.range(-80, 80);
    let currentZ = this.prng.range(320, 420);

    for (let i = 0; i < MISSIONS.RING_RACE.rings; i++) {
      const angle = Math.PI / 2 + this.prng.range(-0.16, 0.16);
      const distance = this.prng.range(260, 340);

      currentX += Math.cos(angle) * distance;
      currentZ += Math.sin(angle) * distance;

      this.rings.push(new Ring(currentX, currentZ, i));
    }
  }

  generateCargoHaul() {
    const startX = this.prng.range(-200, -100);
    const startZ = this.prng.range(-100, 100);
    
    let currentX = startX;
    let currentZ = startZ;
    
    for (let i = 0; i < MISSIONS.CARGO_HAUL.beacons; i++) {
      const angle = this.prng.range(0, Math.PI * 2);
      const distance = this.prng.range(120, 200);
      
      currentX += Math.cos(angle) * distance;
      currentZ += Math.sin(angle) * distance;
      
      this.rings.push(new Ring(currentX, currentZ, i));
    }
    
    const runwayX = this.prng.range(100, 200);
    const runwayZ = this.prng.range(-50, 50);
    this.rings.push(new Ring(runwayX, runwayZ, MISSIONS.CARGO_HAUL.beacons));
  }

  generateCanyonRecon() {
    const canyonStartX = this.prng.range(-150, -50);
    const canyonZ = this.prng.range(-50, 50);
    
    for (let i = 0; i < MISSIONS.CANYON_RECON.flags; i++) {
      const x = canyonStartX + (i * 40);
      const z = canyonZ + this.prng.range(-30, 30);
      
      this.rings.push(new Ring(x, z, i));
    }
  }

  update(dt) {
    for (const ring of this.rings) {
      ring.update(dt);
    }
  }

  checkPasses(aircraft) {
    let passedCount = 0;
    let consecutivePasses = 0;
    
    for (const ring of this.rings) {
      if (ring.checkPass(aircraft)) {
        passedCount++;
        consecutivePasses++;
      } else {
        consecutivePasses = 0;
      }
    }
    
    return { passedCount, consecutivePasses };
  }

  draw(ctx, width, height, camera) {
    for (const ring of this.rings) {
      ring.draw(ctx, width, height, camera);
    }
  }

  getProgress() {
    const total = this.rings.length;
    const passed = this.rings.filter(r => r.passed).length;
    return { passed, total };
  }

  isComplete() {
    return this.rings.every(r => r.passed);
  }
}