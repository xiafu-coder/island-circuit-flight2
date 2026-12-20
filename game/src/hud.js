import { COLORS, HUD, AIRCRAFT, FUEL } from './config.js';

function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function fmt(n, digits = 0) {
  return Number(n).toFixed(digits);
}

function headingDeg(rad) {
  let d = (rad * 180 / Math.PI) % 360;
  if (d < 0) d += 360;
  return d;
}

function cardinalLabel(deg) {
  const dirs = [
    [0, 'N'], [45, 'NE'], [90, 'E'], [135, 'SE'],
    [180, 'S'], [225, 'SW'], [270, 'W'], [315, 'NW'], [360, 'N']
  ];
  let best = 'N';
  let bestDist = 999;
  for (const [a, label] of dirs) {
    const dist = Math.abs(((deg - a + 540) % 360) - 180);
    if (dist < bestDist) { bestDist = dist; best = label; }
  }
  return best;
}

function drawPanel(ctx, x, y, w, h, alpha = 0.55) {
  ctx.save();
  ctx.fillStyle = `rgba(10, 18, 28, ${alpha})`;
  ctx.strokeStyle = 'rgba(140, 200, 230, 0.45)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.fill();
  ctx.stroke();
  // inner accent
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.strokeRect(x + 2, y + 2, w - 4, h - 4);
  ctx.restore();
}

function drawTape(ctx, x, y, w, h, value, minV, maxV, major, minor, label, unit, opts = {}) {
  drawPanel(ctx, x, y, w, h, 0.6);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  const midY = y + h / 2;
  const pxPerUnit = opts.pxPerUnit || 3;
  const v = clamp(value, minV - major, maxV + major);

  // ticks
  const start = Math.floor((v - h / pxPerUnit / 2) / minor) * minor;
  const end = Math.ceil((v + h / pxPerUnit / 2) / minor) * minor;
  ctx.font = '10px monospace';
  ctx.textBaseline = 'middle';
  for (let t = start; t <= end; t += minor) {
    if (t < minV - minor || t > maxV + minor) continue;
    const ty = midY - (t - v) * pxPerUnit;
    if (ty < y - 10 || ty > y + h + 10) continue;
    const isMajor = Math.abs((t / major) - Math.round(t / major)) < 0.001;
    const tickLen = isMajor ? w * 0.35 : w * 0.18;
    const tx = opts.ticksRight ? x + w - tickLen : x;
    ctx.strokeStyle = isMajor ? 'rgba(220,240,255,0.8)' : 'rgba(180,210,230,0.35)';
    ctx.lineWidth = isMajor ? 1.5 : 1;
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.lineTo(tx + tickLen, ty);
    ctx.stroke();
    if (isMajor) {
      ctx.fillStyle = 'rgba(235,245,255,0.9)';
      ctx.textAlign = opts.ticksRight ? 'left' : 'right';
      const lx = opts.ticksRight ? x + 6 : x + w - 6;
      ctx.fillText(String(Math.round(t)), lx, ty);
    }
  }

  // radar altitude / reference line
  if (opts.refValue !== undefined && opts.refValue !== null) {
    const ry = midY - (opts.refValue - v) * pxPerUnit;
    if (ry >= y && ry <= y + h) {
      ctx.strokeStyle = opts.refColor || '#7CFC90';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(x + 2, ry);
      ctx.lineTo(x + w - 2, ry);
      ctx.stroke();
      ctx.setLineDash([]);
      if (opts.refLabel) {
        ctx.fillStyle = opts.refColor || '#7CFC90';
        ctx.font = '9px monospace';
        ctx.textAlign = 'left';
        ctx.fillText(opts.refLabel, x + 4, ry - 6);
      }
    }
  }

  ctx.restore();

  // needle / value box
  const boxW = w + 10;
  const boxH = 26;
  const boxX = opts.ticksRight ? x - 6 : x - 4;
  const boxY = midY - boxH / 2;
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.75)';
  ctx.strokeStyle = 'rgba(255,220,120,0.9)';
  ctx.lineWidth = 1.5;
  ctx.fillRect(boxX, boxY, boxW, boxH);
  ctx.strokeRect(boxX, boxY, boxW, boxH);
  // pointer
  ctx.beginPath();
  if (opts.ticksRight) {
    const px = boxX + boxW;
    ctx.moveTo(px, midY);
    ctx.lineTo(px + 7, midY - 6);
    ctx.lineTo(px + 7, midY + 6);
  } else {
    const px = boxX;
    ctx.moveTo(px, midY);
    ctx.lineTo(px - 7, midY - 6);
    ctx.lineTo(px - 7, midY + 6);
  }
  ctx.closePath();
  ctx.fillStyle = 'rgba(255,220,120,0.9)';
  ctx.fill();

  ctx.fillStyle = '#f4fbff';
  ctx.font = 'bold 14px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(Math.round(value)), boxX + boxW / 2, midY + 1);
  ctx.restore();

  // label
  ctx.save();
  ctx.fillStyle = 'rgba(190,220,240,0.9)';
  ctx.font = '10px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.fillText(label, x + w / 2, y - 3);
  ctx.textBaseline = 'top';
  ctx.fillStyle = 'rgba(160,190,210,0.8)';
  ctx.fillText(unit, x + w / 2, y + h + 3);
  ctx.restore();
}

function drawHeadingRibbon(ctx, x, y, w, h, heading) {
  drawPanel(ctx, x, y, w, h, 0.6);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  const hdg = headingDeg(heading);
  const midX = x + w / 2;
  const pxPerDeg = w / 120; // visible 120 degrees
  const start = Math.floor((hdg - 70) / 5) * 5;
  const end = Math.ceil((hdg + 70) / 5) * 5;
  for (let d = start; d <= end; d += 5) {
    let dd = ((d % 360) + 360) % 360;
    const dx = midX + (d - hdg) * pxPerDeg;
    if (dx < x - 20 || dx > x + w + 20) continue;
    const isMajor = d % 10 === 0;
    const isCardinal = dd % 45 === 0;
    const tickH = isMajor ? 10 : 6;
    ctx.strokeStyle = isCardinal ? 'rgba(255,230,140,0.9)' : 'rgba(200,225,240,0.7)';
    ctx.lineWidth = isCardinal ? 1.5 : 1;
    ctx.beginPath();
    ctx.moveTo(dx, y + h);
    ctx.lineTo(dx, y + h - tickH);
    ctx.stroke();
    if (isMajor) {
      ctx.fillStyle = isCardinal ? '#ffe28a' : 'rgba(230,242,255,0.9)';
      ctx.font = isCardinal ? 'bold 12px sans-serif' : '10px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      const labels = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
      const text = labels[dd] !== undefined ? labels[dd] : String(dd / 10);
      ctx.fillText(text, dx, y + 4);
    }
  }
  ctx.restore();
  // center marker
  ctx.save();
  ctx.strokeStyle = 'rgba(255,220,120,0.95)';
  ctx.fillStyle = 'rgba(255,220,120,0.95)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(midX, y + h + 1);
  ctx.lineTo(midX - 6, y + h + 8);
  ctx.lineTo(midX + 6, y + h + 8);
  ctx.closePath();
  ctx.fill();
  // current heading box
  const bw = 54;
  const bh = 20;
  ctx.fillStyle = 'rgba(0,0,0,0.75)';
  ctx.strokeStyle = 'rgba(255,220,120,0.9)';
  ctx.fillRect(midX - bw / 2, y - 10, bw, bh);
  ctx.strokeRect(midX - bw / 2, y - 10, bw, bh);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 12px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(Math.round(hdg)).padStart(3, '0') + '°', midX, y);
  ctx.restore();
}

function drawHud(ctx, width, height, plane, world, target) {
  const knots = plane.speed * 1.9438;
  drawTape(ctx, 24, height * 0.28, 46, height * 0.44, knots, 0, 320, 40, 20, 'IAS', 'KT');
  drawTape(ctx, width - 70, height * 0.28, 46, height * 0.44, plane.altitude * 3.28084, 0, 6000, 500, 100, 'ALT', 'FT');
  drawHeadingRibbon(ctx, width / 2 - 160, 14, 320, 34, plane.heading);

  drawPanel(ctx, width / 2 - 190, height - 74, 380, 56);
  ctx.save();
  ctx.font = '10px monospace';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  const barY = height - 58;
  const barW = 110;
  const barH = 8;
  const items = [
    { label: 'THR', value: clamp(plane.throttle, 0, 1), color: 'rgba(255,178,64,0.95)', x: width / 2 - 170 },
    { label: 'FUEL', value: clamp(plane.fuel / 100, 0, 1), color: 'rgba(150,222,140,0.95)', x: width / 2 - 50 },
    { label: 'HULL', value: clamp(plane.hull / 100, 0, 1), color: 'rgba(120,190,235,0.95)', x: width / 2 + 70 }
  ];
  for (const it of items) {
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillText(it.label, it.x, barY - 10);
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(it.x, barY, barW, barH);
    ctx.fillStyle = it.color;
    ctx.fillRect(it.x, barY, barW * it.value, barH);
  }
  ctx.restore();

  drawPanel(ctx, 150, 90, 200, 64);
  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.font = 'bold 13px monospace';
  ctx.fillStyle = 'rgba(255,178,64,0.95)';
  ctx.fillText(String(world.missionName || ''), 160, 100);
  ctx.font = '12px monospace';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`SCORE ${Math.round(world.score || 0)}`, 160, 124);
  ctx.restore();
}

export { drawHud };
