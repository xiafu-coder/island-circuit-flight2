import { COLORS } from './config.js';

export class Runway {
  constructor(x, z, heading = 0) {
    this.x = x;
    this.z = z;
    this.heading = heading;
    this.width = 40;
    this.length = 200;
    this.approachLights = [];
    this.thresholdStripes = [];
    this.generateLights();
  }

  generateLights() {
    const lightCount = 12;
    const spacing = this.length / (lightCount + 1);
    
    for (let i = 1; i <= lightCount; i++) {
      const distance = i * spacing;
      this.approachLights.push({
        distance: distance,
        offset: -this.width / 2 + 10
      });
    }
    
    for (let i = 0; i < 4; i++) {
      this.thresholdStripes.push({
        x: (i - 1.5) * this.width / 3,
        width: this.width / 6
      });
    }
  }

  checkLanding(aircraft) {
    const dx = aircraft.position.x - this.x;
    const dz = aircraft.position.z - this.z;
    const distance = Math.sqrt(dx * dx + dz * dz);
    
    if (distance > this.length / 2 + 50) {
      return { landed: false, score: 0 };
    }
    
    const aircraftSpeed = aircraft.getAirspeed();
    const aircraftAltitude = aircraft.getAltitude();
    const aircraftVerticalSpeed = aircraft.getVerticalSpeed();
    const aircraftHeading = aircraft.getHeading();
    
    const headingDiff = Math.abs(aircraftHeading - this.heading);
    const speedDiff = Math.abs(aircraftSpeed - 60);
    const altitudeDiff = Math.abs(aircraftAltitude - 10);
    const sinkRate = Math.abs(aircraftVerticalSpeed);
    
    const perfectLanding = aircraftSpeed >= 50 && aircraftSpeed <= 70 &&
                         aircraftAltitude <= 15 && sinkRate <= 2 &&
                         headingDiff <= 10 && altitudeDiff <= 5;
    
    const goodLanding = aircraftSpeed >= 40 && aircraftSpeed <= 80 &&
                       aircraftAltitude <= 25 && sinkRate <= 5 &&
                       headingDiff <= 20;
    
    if (perfectLanding) {
      return { landed: true, score: 1000 };
    } else if (goodLanding) {
      return { landed: true, score: 500 };
    } else {
      return { landed: true, score: 100 };
    }
  }

  draw(ctx, width, height, camera) {
    const screenX = this.x - camera.x + width / 2;
    const screenY = this.z - camera.z + height / 2;
    
    if (screenX < -100 || screenX > width + 100 || screenY < -100 || screenY > height + 100) {
      return;
    }
    
    ctx.save();
    ctx.translate(screenX, screenY);
    ctx.rotate(this.heading);
    
    this.drawRunwaySurface(ctx);
    this.drawApproachLights(ctx);
    this.drawThresholdStripes(ctx);
    
    ctx.restore();
  }

  drawRunwaySurface(ctx) {
    const gradient = ctx.createLinearGradient(-this.length / 2, 0, this.length / 2, 0);
    gradient.addColorStop(0, '#444');
    gradient.addColorStop(0.5, '#666');
    gradient.addColorStop(1, '#444');
    
    ctx.fillStyle = gradient;
    ctx.fillRect(-this.length / 2, -this.width / 2, this.length, this.width);
    
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.setLineDash([20, 10]);
    ctx.beginPath();
    ctx.moveTo(-this.length / 2, 0);
    ctx.lineTo(this.length / 2, 0);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  drawApproachLights(ctx) {
    ctx.fillStyle = '#ffff00';
    
    for (const light of this.approachLights) {
      const x = -this.length / 2 - light.distance;
      const y = light.offset;
      
      ctx.beginPath();
      ctx.arc(x, y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawThresholdStripes(ctx) {
    ctx.fillStyle = '#fff';
    
    for (const stripe of this.thresholdStripes) {
      const x = this.length / 2;
      const y = stripe.x;
      const width = stripe.width;
      const height = 5;
      
      ctx.fillRect(x - width / 2, y - height / 2, width, height);
    }
  }

  getDistance(aircraft) {
    const dx = aircraft.position.x - this.x;
    const dz = aircraft.position.z - this.z;
    return Math.sqrt(dx * dx + dz * dz);
  }

  isApproaching(aircraft) {
    const distance = this.getDistance(aircraft);
    const aircraftHeading = aircraft.getHeading();
    const headingDiff = Math.abs(aircraftHeading - this.heading);
    
    return distance < 300 && headingDiff < 30;
  }
}