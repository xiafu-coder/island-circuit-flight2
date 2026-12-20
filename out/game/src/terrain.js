import { WORLD_SIZE, TERRAIN_SIZE, MAX_HEIGHT, SEA_LEVEL, COLORS } from './config.js';
import { SeededPRNG, Vec3 } from './math3d.js';

export class Terrain {
  constructor(seed) {
    this.prng = new SeededPRNG(seed);
    this.heights = new Float32Array(TERRAIN_SIZE * TERRAIN_SIZE);
    // Perlin permutation table, seeded so the same seed always yields the same terrain.
    this.p = new Uint8Array(512);
    const perm = new Uint8Array(256);
    for (let i = 0; i < 256; i += 1) perm[i] = i;
    for (let i = 255; i > 0; i -= 1) {
      const j = Math.floor(this.prng.random() * (i + 1));
      const t = perm[i];
      perm[i] = perm[j];
      perm[j] = t;
    }
    for (let i = 0; i < 512; i += 1) this.p[i] = perm[i & 255];
    this.generateHeightfield();
    this.islands = this.generateIslands();
  }

  generateHeightfield() {
    const scale = 0.02;
    const octaves = 4;
    
    for (let y = 0; y < TERRAIN_SIZE; y++) {
      for (let x = 0; x < TERRAIN_SIZE; x++) {
        let height = 0;
        let amplitude = 1;
        let frequency = scale;
        
        for (let i = 0; i < octaves; i++) {
          const nx = x * frequency;
          const ny = y * frequency;
          height += this.noise(nx, ny) * amplitude;
          amplitude *= 0.5;
          frequency *= 2;
        }
        
        this.heights[y * TERRAIN_SIZE + x] = height * MAX_HEIGHT * 0.3;
      }
    }
  }

  noise(x, y) {
    const X = Math.floor(x) & 255;
    const Y = Math.floor(y) & 255;
    
    x -= Math.floor(x);
    y -= Math.floor(y);
    
    const u = this.fade(x);
    const v = this.fade(y);
    
    const a = this.p[X] + Y;
    const aa = this.p[a];
    const ab = this.p[a + 1];
    const b = this.p[X + 1] + Y;
    const ba = this.p[b];
    const bb = this.p[b + 1];
    
    return this.lerp(v,
      this.lerp(u, this.grad(this.p[aa], x, y), this.grad(this.p[ba], x - 1, y)),
      this.lerp(u, this.grad(this.p[ab], x, y - 1), this.grad(this.p[bb], x - 1, y - 1))
    );
  }

  fade(t) {
    return t * t * t * (t * (t * 6 - 15) + 10);
  }

  lerp(t, a, b) {
    return a + t * (b - a);
  }

  grad(hash, x, y) {
    const h = hash & 15;
    const u = h < 8 ? x : y;
    const v = h < 4 ? y : h === 12 || h === 14 ? x : 0;
    return ((h & 1) === 0 ? u : -u) + ((h & 2) === 0 ? v : -v);
  }

  generateIslands() {
    const islands = [];
    const islandCount = 7;

    // Island centres in WORLD coordinates, strung along the flight corridor (+z).
    for (let i = 0; i < islandCount; i++) {
      const x = this.prng.range(-520, 520);
      const z = 300 + i * 480 + this.prng.range(-140, 140);
      const radius = this.prng.range(140, 240);
      const height = this.prng.range(150, 260);

      islands.push({ x, z, radius, height });
    }

    return islands;
  }

  getHeight(x, z) {
    const GRID_STEP = WORLD_SIZE / TERRAIN_SIZE;
    const tx = Math.floor((x + WORLD_SIZE / 2) / GRID_STEP);
    const tz = Math.floor((z + WORLD_SIZE / 2) / GRID_STEP);

    if (tx < 0 || tx >= TERRAIN_SIZE || tz < 0 || tz >= TERRAIN_SIZE) {
      return SEA_LEVEL;
    }

    const height = this.heights[tz * TERRAIN_SIZE + tx];

    for (const island of this.islands) {
      const dx = x - island.x;
      const dz = z - island.z;
      const dist = Math.sqrt(dx * dx + dz * dz);

      if (dist < island.radius) {
        const islandHeight = island.height * (1 - dist / island.radius);
        return Math.max(height, islandHeight);
      }
    }

    return height;
  }

  draw(ctx, width, height, camera, time) {
    this.drawSea(ctx, width, height, camera, time);
    this.drawTerrain(ctx, width, height, camera);
  }

  drawSea(ctx, width, height, camera, time) {
    const horizonY = height * 0.6;
    
    const gradient = ctx.createLinearGradient(0, horizonY, 0, height);
    gradient.addColorStop(0, COLORS.SEA_NEAR);
    gradient.addColorStop(1, COLORS.SEA_FAR);
    
    ctx.fillStyle = gradient;
    ctx.fillRect(0, horizonY, width, height - horizonY);
    
    this.drawSeaWaves(ctx, width, height, camera, time);
  }

  drawSeaWaves(ctx, width, height, camera, time) {
    const waveCount = 20;
    const waveSpeed = 0.001;
    
    for (let i = 0; i < waveCount; i++) {
      const y = height * 0.6 + (i * 20);
      const offset = (time * waveSpeed + i * 0.1) % 1;
      
      ctx.beginPath();
      ctx.moveTo(0, y);
      
      for (let x = 0; x <= width; x += 10) {
        const waveY = y + Math.sin((x * 0.01 + offset * Math.PI * 2)) * 5;
        ctx.lineTo(x, waveY);
      }
      
      ctx.strokeStyle = `rgba(255, 255, 255, ${0.1 - i * 0.005})`;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  drawTerrain(ctx, width, height, camera) {
    const gridSize = 32;
    const startX = Math.floor(camera.x / gridSize) * gridSize;
    const endX = startX + width + gridSize;
    const startZ = Math.floor(camera.z / gridSize) * gridSize;
    const endZ = startZ + height + gridSize;
    
    for (let z = startZ; z < endZ; z += gridSize) {
      for (let x = startX; x < endX; x += gridSize) {
        this.drawTerrainQuad(ctx, x, z, gridSize);
      }
    }
  }

  drawTerrainQuad(ctx, x, z, size) {
    const corners = [
      { x: x, z: z },
      { x: x + size, z: z },
      { x: x + size, z: z + size },
      { x: x, z: z + size }
    ];
    
    const heights = corners.map(corner => this.getHeight(corner.x, corner.z));
    const avgHeight = heights.reduce((a, b) => a + b, 0) / heights.length;
    
    if (avgHeight <= SEA_LEVEL) return;
    
    const color = this.getTerrainColor(avgHeight);
    
    ctx.fillStyle = color;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    
    ctx.beginPath();
    ctx.moveTo(x - camera.x + width / 2, z - camera.z + height / 2);
    ctx.lineTo(x + size - camera.x + width / 2, z - camera.z + height / 2);
    ctx.lineTo(x + size - camera.x + width / 2, z + size - camera.z + height / 2);
    ctx.lineTo(x - camera.x + width / 2, z + size - camera.z + height / 2);
    ctx.closePath();
    
    ctx.fill();
    ctx.stroke();
  }

  getTerrainColor(height) {
    if (height < SEA_LEVEL + 5) {
      return COLORS.SAND;
    } else if (height < 50) {
      return COLORS.GRASS;
    } else {
      return COLORS.ROCK;
    }
  }

  initPermutation() {
    this.p = new Array(512);
    const permutation = [];
    
    for (let i = 0; i < 256; i++) {
      permutation[i] = i;
    }
    
    for (let i = 255; i > 0; i--) {
      const j = Math.floor(this.prng.random() * (i + 1));
      [permutation[i], permutation[j]] = [permutation[j], permutation[i]];
    }
    
    for (let i = 0; i < 512; i++) {
      this.p[i] = permutation[i & 255];
    }
  }
}