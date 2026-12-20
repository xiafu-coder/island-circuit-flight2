// The frame compositor for Island Circuit: a chase-view renderer that walks the
// world far to near — golden-hour sky, sun glitter on the sea, island heightfield,
// the coastal airstrip, the ring chain, the aircraft — then the instrument panel.
// render.js owns the chase camera; the mission modules own the state it shows.

import { CAMERA, COLORS, SEA_LEVEL } from './config.js';
import { drawSky, drawSunGlitter } from './sky.js';
import { drawHud } from './hud.js';

const SKY_TOP = [26, 34, 74];
const SKY_MID = [232, 138, 86];
const SKY_LOW = [252, 196, 118];
const HAZE = [247, 178, 102];
const SEA_DEEP = [14, 52, 82];
const SEA_MID = [45, 90, 135];

function css(c, a = 1) {
  return a >= 1 ? `rgb(${c[0]},${c[1]},${c[2]})` : `rgba(${c[0]},${c[1]},${c[2]},${a})`;
}
function mix(a, b, t) {
  return [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t),
  ];
}
function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}
function mulberry(seed) {
  let s = seed >>> 0;
  return function () {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Fixed shoreline sparkle so the sea texture is identical every frame.
const GLITTER = [];
{
  const r = mulberry(777);
  for (let i = 0; i < 130; i += 1) {
    GLITTER.push({
      x: (r() * 2 - 1) * 6000,
      z: 300 + r() * 16000,
      w: 24 + r() * 110,
      a: 0.08 + r() * 0.3,
    });
  }
}
// Fixed cloud billboards along the corridor.
const CLOUDS = [];
{
  const r = mulberry(4242);
  for (let i = 0; i < 20; i += 1) {
    CLOUDS.push({
      x: (r() * 2 - 1) * 5000,
      y: 700 + r() * 420,
      z: 1200 + i * 800 + r() * 400,
      w: 700 + r() * 1100,
      h: 170 + r() * 200,
      alpha: 0.4 + r() * 0.26,
    });
  }
}

const camState = { x: 0, y: 120, z: 0, yaw: 0, pitch: -0.1, ready: false };

/** Smoothed chase camera: eases toward the point behind and above the aircraft. */
function updateCamera(plane, dt) {
  const back = CAMERA.DISTANCE + 22, up = CAMERA.HEIGHT + 9;
  const cosH = Math.cos(plane.heading), sinH = Math.sin(plane.heading);
  const wx = plane.position.x - sinH * back;
  const wy = plane.position.y + up;
  const wz = plane.position.z - cosH * back;
  if (!camState.ready) {
    Object.assign(camState, { x: wx, y: wy, z: wz, yaw: plane.heading, pitch: -0.12, ready: true });
  } else {
    const k = 1 - Math.exp(-4.5 * Math.max(dt, 1 / 120));
    camState.x += (wx - camState.x) * k;
    camState.y += (wy - camState.y) * k;
    camState.z += (wz - camState.z) * k;
    let dy = plane.heading - camState.yaw;
    while (dy > Math.PI) dy -= Math.PI * 2;
    while (dy < -Math.PI) dy += Math.PI * 2;
    camState.yaw += dy * k;
    camState.pitch += (-0.12 + plane.pitch * 0.4 - camState.pitch) * k;
  }
  return camState;
}

/** World point to screen; null when behind the near plane. */
function makeProjector(cam, focal, width, height) {
  const cy = Math.cos(-cam.yaw), sy = Math.sin(-cam.yaw);
  const cp = Math.cos(-cam.pitch), sp = Math.sin(-cam.pitch);
  return function project(x, y, z) {
    const dx = x - cam.x, dy2 = y - cam.y, dz = z - cam.z;
    const x1 = dx * cy - dz * sy;
    const z1 = dx * sy + dz * cy;
    const y2 = dy2 * cp - z1 * sp;
    const z2 = dy2 * sp + z1 * cp;
    if (z2 < 2) return null;
    return { sx: width * 0.5 + (x1 * focal) / z2, sy: height * 0.5 - (y2 * focal) / z2, z: z2 };
  };
}

/** Island surface quads from a perspective-spaced grid, far rows first. */
function drawIslands(ctx, width, height, project, cam, terrain) {
  const rows = 34, cols = 26;
  for (let r = rows - 1; r >= 0; r -= 1) {
    const t0 = r / rows, t1 = (r + 1) / rows;
    const z0 = 180 + 7800 * Math.pow(t0, 2.2);
    const z1 = 180 + 7800 * Math.pow(t1, 2.2);
    const spreadN = 240 + z0 * 1.3, spreadF = 240 + z1 * 1.3;
    const n = Math.max(6, cols - Math.floor(r * 0.5));
    for (let c = 0; c < n; c += 1) {
      const u0 = c / n - 0.5, u1 = (c + 1) / n - 0.5;
      const xN0 = cam.x + u0 * 2 * spreadN, xN1 = cam.x + u1 * 2 * spreadN;
      const xF0 = cam.x + u0 * 2 * spreadF, xF1 = cam.x + u1 * 2 * spreadF;
      const zN = cam.z + z0, zF = cam.z + z1;
      const hN0 = terrain.getHeight(xN0, zN), hN1 = terrain.getHeight(xN1, zN);
      const hF0 = terrain.getHeight(xF0, zF), hF1 = terrain.getHeight(xF1, zF);
      // also sample the cell centre: far cells are huge and islands can hide between corners
      const hMid = terrain.getHeight((xN0 + xN1) / 2, (zN + zF) / 2);
      const peak = Math.max(hN0, hN1, hF0, hF1, hMid);
      if (peak < 6) continue;
      const avg = (hN0 + hN1 + hF0 + hF1 + 2 * hMid) / 6;
      const p0 = project(xN0, hN0, zN), p1 = project(xN1, hN1, zN);
      const p2 = project(xF1, hF1, zF), p3 = project(xF0, hF0, zF);
      if (!p0 || !p1 || !p2 || !p3) continue;
      const slope = (hN0 + hN1) / 2 - (hF0 + hF1) / 2;
      const dist = z0;
      let base;
      if (avg > 170) base = hexToRgb(COLORS.ROCK);
      else if (avg > 55) base = hexToRgb(COLORS.GRASS);
      else if (avg > 14) base = [104, 122, 74];
      else base = hexToRgb(COLORS.SAND);
      const lit = mix(base, [255, 214, 146], 0.32 * Math.max(0, slope / 900));
      const shaded = mix(lit, [56, 58, 80], 0.34 * Math.max(0, -slope / 900));
      const hazeT = Math.min(1, dist / 8000);
      const fill = css(mix(shaded, HAZE, hazeT * 0.7));
      ctx.fillStyle = fill;
      ctx.strokeStyle = fill;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(p0.sx, p0.sy);
      ctx.lineTo(p1.sx, p1.sy);
      ctx.lineTo(p2.sx, p2.sy);
      ctx.lineTo(p3.sx, p3.sy);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (avg < 34) {
        ctx.strokeStyle = 'rgba(244,250,244,0.55)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(p0.sx, p0.sy);
        ctx.lineTo(p1.sx, p1.sy);
        ctx.stroke();
      }
    }
  }
}

const RGB_CACHE = {};
function hexToRgb(hex) {
  if (RGB_CACHE[hex]) return RGB_CACHE[hex];
  const v = parseInt(hex.slice(1), 16);
  const out = [(v >> 16) & 255, (v >> 8) & 255, v & 255];
  RGB_CACHE[hex] = out;
  return out;
}

/** The coastal airstrip in perspective: pad, threshold stripes, PAPI lights. */
function drawAirstrip(ctx, width, height, project, cam, runway, time) {
  const hw = 17, len = 380;
  const ex = Math.max(SEA_LEVEL + 4, 8);
  const cosH = Math.cos(runway.heading), sinH = Math.sin(runway.heading);
  const local = (side, along) => ({
    x: runway.x + side * hw * cosH + along * sinH,
    z: runway.z - side * hw * sinH + along * cosH,
  });
  const corners = [
    project(local(-1, -len / 2).x, ex, local(-1, -len / 2).z),
    project(local(1, -len / 2).x, ex, local(1, -len / 2).z),
    project(local(1, len / 2).x, ex, local(1, len / 2).z),
    project(local(-1, len / 2).x, ex, local(-1, len / 2).z),
  ];
  if (corners.some((p) => !p)) return;
  ctx.fillStyle = '#20262E';
  ctx.strokeStyle = '#20262E';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(corners[0].sx, corners[0].sy);
  corners.slice(1).forEach((p) => ctx.lineTo(p.sx, p.sy));
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // white threshold/center dashes along runway
  for (let i = 0; i < 8; i += 1) {
    const along = -len / 2 + 28 + i * 42;
    const a = project(local(0, along).x, ex + 0.25, local(0, along).z);
    const b = project(local(0, along + 18).x, ex + 0.25, local(0, along + 18).z);
    if (!a || !b) continue;
    ctx.strokeStyle = 'rgba(245,242,232,0.95)';
    ctx.lineWidth = Math.max(1.5, 2.6 * (focalHint / Math.max(60, a.z)));
    ctx.beginPath();
    ctx.moveTo(a.sx, a.sy);
    ctx.lineTo(b.sx, b.sy);
    ctx.stroke();
  }
  // threshold stripes near start
  for (let i = 0; i < 6; i += 1) {
    const side = i % 2 === 0 ? -1 : 1;
    const a = project(local(side * 0.48, -len / 2 + 10 + i * 16).x, ex + 0.3, local(side * 0.48, -len / 2 + 10 + i * 16).z);
    const b = project(local(side * 0.48, -len / 2 + 10 + i * 16 + 10).x, ex + 0.3, local(side * 0.48, -len / 2 + 10 + i * 16 + 10).z);
    if (!a || !b) continue;
    ctx.strokeStyle = 'rgba(240,238,228,0.92)';
    ctx.lineWidth = Math.max(1.2, 2.2 * (focalHint / Math.max(60, a.z)));
    ctx.beginPath();
    ctx.moveTo(a.sx, a.sy);
    ctx.lineTo(b.sx, b.sy);
    ctx.stroke();
  }
  // warm edge light dots on both sides
  for (let i = 0; i < 10; i += 1) {
    const along = -len / 2 + 20 + i * 38;
    for (const side of [-1, 1]) {
      const p = project(local(side * 0.96, along).x, ex + 0.6, local(side * 0.96, along).z);
      if (!p) continue;
      const r = Math.max(1.2, 2.2 * (focalHint / Math.max(60, p.z)) * 0.35);
      ctx.fillStyle = 'rgba(255,225,160,0.95)';
      ctx.beginPath();
      ctx.arc(p.sx, p.sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // PAPI + approach strobes at the threshold
  const th = local(0, -len / 2 - 12);
  for (let i = 0; i < 4; i += 1) {
    const p = project(th.x + (i - 1.5) * 5, ex + 1.5, th.z);
    if (!p) continue;
    ctx.fillStyle = i < 2 ? 'rgba(255,80,60,0.95)' : 'rgba(255,235,235,0.9)';
    ctx.beginPath();
    ctx.arc(p.sx, p.sy, Math.max(1.8, 3 * (focalHint / p.z) * 0.35), 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 1; i <= 5; i += 1) {
    const p = project(th.x, ex + 2, th.z - i * 60);
    if (!p) continue;
    const flash = (Math.floor(time * 2.4) + i) % 4 === 0;
    ctx.fillStyle = flash ? 'rgba(255,255,220,1)' : 'rgba(255,240,180,0.45)';
    ctx.beginPath();
    ctx.arc(p.sx, p.sy, Math.max(1.8, 4 * (focalHint / p.z) * 0.35), 0, Math.PI * 2);
    ctx.fill();
  }
}

let focalHint = 570;

/** The aircraft: a small polygon model at the chase offset, per-face shading. */
function drawAircraftChase(ctx, width, height, focal, plane) {
  const V = [
    [-5.2, 0.62, -1.0], [-1.0, 0.28, -1.0], [-1.0, 0.28, 2.6], [-3.2, 0.5, 2.6],
    [5.2, 0.62, -1.0], [1.0, 0.28, -1.0], [1.0, 0.28, 2.6], [3.2, 0.5, 2.6],
    [0, 0.55, -4.6], [-0.85, 0.62, -2.4], [0.85, 0.62, -2.4], [0, 1.06, -2.4],
    [-0.95, 0.66, 1.4], [0.95, 0.66, 1.4], [0, 1.18, 1.4],
    [-0.6, 0.62, 5.2], [0.6, 0.62, 5.2], [0, 1.05, 5.2], [0, 0.34, 4.9],
    [-1.5, 1.85, 4.6], [1.5, 1.85, 4.6], [0, 1.95, 5.15],
    [-2.3, 0.85, 4.85], [2.3, 0.85, 4.85],
    [-0.9, 0.35, -3.3], [0.9, 0.35, -3.3], [0, 1.3, -3.9],
  ];
  const F = [
    { v: [8, 10, 11], c: [178, 44, 44] }, { v: [8, 11, 9], c: [178, 44, 44] },
    { v: [9, 11, 14, 12], c: [242, 226, 196] }, { v: [10, 13, 14, 11], c: [242, 226, 196] },
    { v: [9, 12, 16, 15], c: [242, 226, 196] }, { v: [10, 16, 13], c: [242, 226, 196] },
    { v: [11, 17, 14], c: [242, 226, 196] }, { v: [12, 14, 17, 16], c: [232, 128, 44] },
    { v: [24, 26, 25], c: [96, 148, 178], g: true }, { v: [24, 11, 26], c: [96, 148, 178], g: true },
    { v: [25, 26, 11], c: [96, 148, 178], g: true },
    { v: [0, 1, 2, 3], c: [246, 234, 210] }, { v: [4, 7, 6, 5], c: [246, 234, 210] },
    { v: [0, 3, 2, 1], c: [210, 190, 160] }, { v: [4, 5, 6, 7], c: [210, 190, 160] },
    { v: [15, 17, 21, 19], c: [178, 44, 44] }, { v: [16, 20, 21, 17], c: [178, 44, 44] },
    { v: [15, 16, 18], c: [242, 226, 196] },
    { v: [22, 17, 18], c: [246, 234, 210] }, { v: [23, 18, 17], c: [246, 234, 210] },
  ];
  const roll = plane.roll || 0, pitch = plane.pitch || 0;
  const cr = Math.cos(roll), sr = Math.sin(roll), cp = Math.cos(pitch), sp = Math.sin(pitch);
  const baseSx = width * 0.5, baseSy = height * 0.5 + focal * 0.085;
  const DEPTH = 46;
  const drawn = [];
  for (const f of F) {
    const pts = [];
    let zs = 0;
    for (const i of f.v) {
      const [x, y, z] = V[i];
      const y1 = y * cp - z * sp, z1 = y * sp + z * cp;
      const x2 = x * cr - y1 * sr, y2 = x * sr + y1 * cr;
      const zz = DEPTH - z1;
      const k = focal / Math.max(10, zz);
      pts.push([baseSx + x2 * k, baseSy - y2 * k, zz]);
      zs += zz;
    }
    drawn.push({ pts, z: zs / pts.length, f });
  }
  drawn.sort((a, b) => b.z - a.z);
  for (const d of drawn) {
    ctx.fillStyle = css(d.f.c);
    ctx.strokeStyle = 'rgba(52,38,34,0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(d.pts[0][0], d.pts[0][1]);
    for (let i = 1; i < d.pts.length; i += 1) ctx.lineTo(d.pts[i][0], d.pts[i][1]);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    if (d.f.g) {
      ctx.strokeStyle = 'rgba(210,236,255,0.9)';
      ctx.lineWidth = 1.3;
      ctx.stroke();
    } else {
      ctx.strokeStyle = 'rgba(255,255,255,0.8)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }
  // spinning prop disc driven by sim time for deterministic frames
  const k = focal / Math.max(10, DEPTH + 4.9);
  const r = 1.35 * k;
  if (r >= 3) {
    const alpha = 0.08 + 0.22 * (plane.throttle ?? 0.5);
    ctx.save();
    ctx.translate(baseSx + Math.sin(roll) * -0.4 * k, baseSy - Math.cos(roll) * 0.45 * k);
    ctx.fillStyle = `rgba(240,238,232,${alpha * 0.5})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.35, r, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `rgba(255,255,255,${alpha})`;
    ctx.lineWidth = Math.max(1, r * 0.1);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.35, r, 0.35 * Math.sin((plane.time ?? 0) * 26), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

/** Golden rings with the active one pulsing; pennants mark every fourth ring. */
function drawRings(ctx, width, height, project, focal, world, time) {
  const chain = world.chain;
  if (!chain || !chain.rings) return;
  const active = world.currentTargetIndex ?? -1;
  const ordered = chain.rings.map((ring, i) => {
    const y = ring.y !== undefined ? ring.y : (world.terrain ? world.terrain.getHeight(ring.x, ring.z) + 40 : 120);
    return { ring, i, p: project(ring.x, y, ring.z) };
  }).filter((e) => e.p).sort((a, b) => b.p.z - a.p.z);
  for (const { ring, i, p } of ordered) {
    const rx = (ring.radius || 14) * (focal / p.z);
    if (rx < 2 || rx > width * 0.85) continue;
    const haze = Math.min(1, p.z / 6500);
    if (!ring.passed) {
      // outer soft glow (additive) before the ring stroke
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const glowR = rx * 1.8;
      const grad = ctx.createRadialGradient(p.sx, p.sy, glowR * 0.25, p.sx, p.sy, glowR);
      grad.addColorStop(0, 'rgba(255,196,64,0.55)');
      grad.addColorStop(1, 'rgba(255,196,64,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(p.sx, p.sy, glowR, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    if (i === active && !ring.passed) {
      const pulse = 0.62 + 0.38 * Math.sin(time * 3.4);
      ctx.strokeStyle = `rgba(255,215,94,${0.98 * (1 - haze * 0.45)})`;
      ctx.lineWidth = Math.max(2.5, rx * 0.08);
      ctx.beginPath();
      ctx.ellipse(p.sx, p.sy, rx, rx, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = `rgba(255,244,180,${pulse * 0.85})`;
      ctx.lineWidth = Math.max(1.2, rx * 0.032);
      ctx.beginPath();
      ctx.ellipse(p.sx, p.sy, rx * 1.12, rx * 1.12, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = `rgba(255,235,170,${0.55 * (1 - haze * 0.5)})`;
      ctx.lineWidth = Math.max(1, rx * 0.025);
      ctx.beginPath();
      ctx.ellipse(p.sx, p.sy, rx * 0.82, rx * 0.82, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (!ring.passed) {
      ctx.strokeStyle = `rgba(255,215,94,${0.88 * (1 - haze * 0.5)})`;
      ctx.lineWidth = Math.max(1.8, rx * 0.06);
      ctx.beginPath();
      ctx.ellipse(p.sx, p.sy, rx, rx, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = `rgba(255,235,170,${0.35 * (1 - haze * 0.5)})`;
      ctx.lineWidth = Math.max(0.8, rx * 0.022);
      ctx.beginPath();
      ctx.ellipse(p.sx, p.sy, rx * 0.82, rx * 0.82, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.strokeStyle = `rgba(240,240,240,${0.35 * (1 - haze * 0.6)})`;
      ctx.lineWidth = Math.max(1.2, rx * 0.04);
      ctx.beginPath();
      ctx.ellipse(p.sx, p.sy, rx * 0.92, rx * 0.92, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

/** The one entry point the game loop and the screenshot scenes call. */
export function renderFrame(ctx, width, height, plane, world, target, dt, showHud = true) {
  const time = world.time ?? plane.time ?? 0;
  const cam = updateCamera(plane, dt);
  const focal = (height * 0.5) / Math.tan((CAMERA.FOV * Math.PI / 180) * 0.5);
  focalHint = focal;
  const project = makeProjector(cam, focal, width, height);
  const horizonY = clamp(height * 0.5 + Math.tan(-cam.pitch) * focal, 40, height - 40);

  drawSky(ctx, width, height, time);
  // warm haze sitting on the horizon
  const haze = ctx.createLinearGradient(0, horizonY - 120, 0, horizonY + 4);
  haze.addColorStop(0, css(HAZE, 0));
  haze.addColorStop(1, css(HAZE, 0.8));
  ctx.fillStyle = haze;
  ctx.fillRect(0, horizonY - 120, width, 124);
  const sunAngle = (time * 0.0001) % (Math.PI * 2);
  drawSunGlitter(ctx, width, height, { x: cam.x, y: cam.y, z: cam.z }, sunAngle);

  // sea
  const sea = ctx.createLinearGradient(0, horizonY, 0, height);
  sea.addColorStop(0, css(mix(SEA_DEEP, HAZE, 0.5)));
  sea.addColorStop(0.4, css(SEA_MID));
  sea.addColorStop(1, css(SEA_DEEP));
  ctx.fillStyle = sea;
  ctx.fillRect(0, horizonY, width, height - horizonY);
  // warm glow where the sea meets the sky
  const glow = ctx.createLinearGradient(0, horizonY - 4, 0, horizonY + 26);
  glow.addColorStop(0, 'rgba(255,196,120,0.55)');
  glow.addColorStop(1, 'rgba(255,196,120,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, horizonY - 4, width, 30);

  // islands and the airstrip, then rings, then the aircraft
  if (world.terrain) drawIslands(ctx, width, height, project, cam, world.terrain);
  if (world.runway) drawAirstrip(ctx, width, height, project, cam, world.runway, time);
  drawRings(ctx, width, height, project, focal, world, time);
  drawAircraftChase(ctx, width, height, focal, plane);

  if (showHud) {
    try {
      drawHud(ctx, width, height, plane, world, target);
    } catch (err) {
      // the panel must never take the frame down
    }
  }
  // banking vignette
  const bank = Math.abs(plane.roll || 0);
  if (bank > 0.08) {
    const g = ctx.createRadialGradient(width / 2, height / 2, height * 0.34, width / 2, height / 2, height * 0.78);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, `rgba(20,10,6,${Math.min(0.38, bank * 0.4)})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, width, height);
  }
}
