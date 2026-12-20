import { CAMERA } from './config.js';

export class Vec3 {
  constructor(x = 0, y = 0, z = 0) {
    this.x = x;
    this.y = y;
    this.z = z;
  }

  add(v) {
    return new Vec3(this.x + v.x, this.y + v.y, this.z + v.z);
  }

  sub(v) {
    return new Vec3(this.x - v.x, this.y - v.y, this.z - v.z);
  }

  mul(s) {
    return new Vec3(this.x * s, this.y * s, this.z * s);
  }

  dot(v) {
    return this.x * v.x + this.y * v.y + this.z * v.z;
  }

  cross(v) {
    return new Vec3(
      this.y * v.z - this.z * v.y,
      this.z * v.x - this.x * v.z,
      this.x * v.y - this.y * v.x
    );
  }

  length() {
    return Math.sqrt(this.x * this.x + this.y * this.y + this.z * this.z);
  }

  normalize() {
    const len = this.length();
    return len > 0 ? this.mul(1 / len) : new Vec3();
  }
}

export class Mat4 {
  constructor() {
    this.m = new Float32Array(16);
    this.identity();
  }

  identity() {
    this.m.fill(0);
    this.m[0] = this.m[5] = this.m[10] = this.m[15] = 1;
    return this;
  }

  lookAt(eye, target, up) {
    const z = eye.sub(target).normalize();
    const x = up.cross(z).normalize();
    const y = z.cross(x);
    
    this.m[0] = x.x; this.m[1] = y.x; this.m[2] = z.x; this.m[3] = 0;
    this.m[4] = x.y; this.m[5] = y.y; this.m[6] = z.y; this.m[7] = 0;
    this.m[8] = x.z; this.m[9] = y.z; this.m[10] = z.z; this.m[11] = 0;
    this.m[12] = -x.dot(eye); this.m[13] = -y.dot(eye); this.m[14] = -z.dot(eye); this.m[15] = 1;
    return this;
  }

  perspective(fov, aspect, near, far) {
    const f = 1 / Math.tan(fov * Math.PI / 360);
    const nf = 1 / (near - far);
    
    this.m.fill(0);
    this.m[0] = f / aspect;
    this.m[5] = f;
    this.m[10] = (far + near) * nf;
    this.m[11] = -1;
    this.m[14] = 2 * far * near * nf;
    return this;
  }

  project(point, width, height) {
    const x = (point.x + this.m[12]) * width / 2 + width / 2;
    const y = (-point.y - this.m[13]) * height / 2 + height / 2;
    const z = point.z;
    return { x, y, z };
  }
}

export function createCamera(position, target, up) {
  const view = new Mat4();
  const proj = new Mat4();
  
  view.lookAt(position, target, up);
  proj.perspective(CAMERA.FOV, 1, 0.1, CAMERA.FAR);
  
  return { view, proj };
}

export class SeededPRNG {
  constructor(seed) {
    this.seed = seed;
  }

  random() {
    this.seed |= 0;
    this.seed = (this.seed + 0x6d2b79f5) | 0;
    const t = Math.imul(this.seed ^ this.seed >>> 15, 1 | this.seed);
    const t2 = (t + Math.imul(t ^ t >>> 7, 61 | t)) ^ t;
    return ((t2 ^ t2 >>> 14) >>> 0) / 4294967296;
  }

  range(min, max) {
    return min + this.random() * (max - min);
  }

  int(min, max) {
    return Math.floor(this.range(min, max + 1));
  }
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function clamp(min, max, value) {
  return Math.max(min, Math.min(max, value));
}

export function mixColors(color1, color2, t) {
  const r1 = parseInt(color1.slice(1, 3), 16);
  const g1 = parseInt(color1.slice(3, 5), 16);
  const b1 = parseInt(color1.slice(5, 7), 16);
  const r2 = parseInt(color2.slice(1, 3), 16);
  const g2 = parseInt(color2.slice(3, 5), 16);
  const b2 = parseInt(color2.slice(5, 7), 16);
  
  const r = Math.floor(lerp(r1, r2, t));
  const g = Math.floor(lerp(g1, g2, t));
  const b = Math.floor(lerp(b1, b2, t));
  
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

export function hslToRgb(h, s, l) {
  // callers pass h in degrees and s/l as percentages; normalise to standard ranges
  h = ((h % 360) + 360) % 360;
  s = s > 1 ? s / 100 : s;
  l = l > 1 ? l / 100 : l;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs((h / 60) % 2 - 1));
  const m = l - c / 2;
  let r, g, b;
  
  if (h < 60) { r = c; g = x; b = 0; }
  else if (h < 120) { r = x; g = c; b = 0; }
  else if (h < 180) { r = 0; g = c; b = x; }
  else if (h < 240) { r = 0; g = x; b = c; }
  else if (h < 300) { r = x; g = 0; b = c; }
  else { r = c; g = 0; b = x; }
  
  return `#${Math.floor((r + m) * 255).toString(16).padStart(2, '0')}${Math.floor((g + m) * 255).toString(16).padStart(2, '0')}${Math.floor((b + m) * 255).toString(16).padStart(2, '0')}`;
}