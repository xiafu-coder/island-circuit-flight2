import { COLORS } from './config.js';
import { hslToRgb } from './math3d.js';

export function drawSky(ctx, width, height, time) {
  const gradient = ctx.createLinearGradient(0, 0, 0, height);
  
  const sunAngle = (time * 0.0001) % (Math.PI * 2);
  const sunHeight = Math.sin(sunAngle);
  const sunIntensity = Math.max(0, sunHeight);
  
  if (sunHeight > 0) {
    const skyTop = hslToRgb(220 + sunIntensity * 20, 60 - sunIntensity * 20, 20 + sunIntensity * 30);
    const skyMid = hslToRgb(30 + sunIntensity * 10, 70 + sunIntensity * 20, 50 + sunIntensity * 20);
    const skyHorizon = hslToRgb(20 + sunIntensity * 10, 80 + sunIntensity * 15, 60 + sunIntensity * 20);
    
    gradient.addColorStop(0, skyTop);
    gradient.addColorStop(0.6, skyMid);
    gradient.addColorStop(1, skyHorizon);
  } else {
    gradient.addColorStop(0, COLORS.SKY_TOP);
    gradient.addColorStop(0.6, '#4a4a6e');
    gradient.addColorStop(1, '#2a2a4e');
  }
  
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);
  
  if (sunHeight > 0) {
    drawSun(ctx, width, height, sunAngle, sunIntensity);
  }
  
  drawClouds(ctx, width, height, time);
}

function drawSun(ctx, width, height, angle, intensity) {
  const sunX = width / 2 + Math.cos(angle) * width * 0.3;
  const sunY = height - (Math.sin(angle) * height * 0.4 + 50);
  const sunRadius = 30 + intensity * 20;
  
  const sunGradient = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, sunRadius * 2);
  sunGradient.addColorStop(0, `rgba(255, 255, 255, ${0.8 + intensity * 0.2})`);
  sunGradient.addColorStop(0.3, `rgba(255, 217, 61, ${0.6 + intensity * 0.3})`);
  sunGradient.addColorStop(1, 'rgba(255, 217, 61, 0)');
  
  ctx.fillStyle = sunGradient;
  ctx.fillRect(0, 0, width, height);
  
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunRadius, 0, Math.PI * 2);
  ctx.fillStyle = COLORS.SKY_SUN;
  ctx.fill();
}

function drawClouds(ctx, width, height, time) {
  const cloudCount = 8;
  const cloudSpeed = 0.00002;
  
  for (let i = 0; i < cloudCount; i++) {
    const x = ((time * cloudSpeed + i * 0.125) % 1) * width * 1.2 - width * 0.1;
    const y = height * 0.2 + Math.sin(i * 1.7) * height * 0.1;
    const scale = 0.8 + Math.sin(i * 2.3) * 0.4;
    
    drawCloud(ctx, x, y, scale);
  }
}

function drawCloud(ctx, x, y, scale) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  
  const cloudColor = 'rgba(255, 255, 255, 0.4)';
  
  for (let i = 0; i < 5; i++) {
    const offsetX = Math.cos(i * 1.2) * 20;
    const offsetY = Math.sin(i * 0.8) * 10;
    const radius = 15 + Math.sin(i * 1.5) * 8;
    
    ctx.beginPath();
    ctx.arc(offsetX, offsetY, radius, 0, Math.PI * 2);
    ctx.fillStyle = cloudColor;
    ctx.fill();
  }
  
  ctx.restore();
}

export function drawSunGlitter(ctx, width, height, cameraPos, sunAngle) {
  const sunHeight = Math.sin(sunAngle);
  if (sunHeight <= 0) return;
  
  const glitterCount = 50;
  const glitterSize = 2;
  
  for (let i = 0; i < glitterCount; i++) {
    const x = (i * 73) % width;
    const y = height - (i * 37) % 100;
    const alpha = Math.sin((i * 0.1 + sunAngle * 2)) * 0.3 + 0.2;
    
    ctx.fillStyle = `rgba(255, 255, 255, ${alpha * sunHeight})`;
    ctx.fillRect(x, y, glitterSize, glitterSize);
  }
}