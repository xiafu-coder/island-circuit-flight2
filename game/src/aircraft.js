import { COLORS, AIRCRAFT } from './config.js';
import { Vec3, Mat4 } from './math3d.js';

export class Aircraft {
  constructor() {
    this.position = new Vec3(0, 50, 0);
    this.velocity = new Vec3(0, 0, 0);
    this.heading = 0;
    this.pitch = 0;
    this.roll = 0;
    this.throttle = 0.5;
    this.fuel = 100;
    this.hull = 100;
    this.propRotation = 0;
    this.time = 0;
  }

  update(dt, input) {
    this.time += dt;
    
    this.propRotation += dt * 10 * this.throttle;
    
    if (input.left) {
      this.roll -= dt * AIRCRAFT.ROLL_RATE;
    }
    if (input.right) {
      this.roll += dt * AIRCRAFT.ROLL_RATE;
    }
    if (input.up) {
      this.pitch -= dt * AIRCRAFT.PITCH_RATE;
    }
    if (input.down) {
      this.pitch += dt * AIRCRAFT.PITCH_RATE;
    }
    
    this.roll = Math.max(-0.5, Math.min(0.5, this.roll));
    this.pitch = Math.max(-0.3, Math.min(0.3, this.pitch));
    
    if (input.throttleUp) {
      this.throttle = Math.min(1, this.throttle + dt * 0.5);
    }
    if (input.throttleDown) {
      this.throttle = Math.max(0, this.throttle - dt * 0.5);
    }
    
    this.fly(dt);
    this.checkCollisions();
  }

  fly(dt) {
    const airspeed = this.velocity.length();
    const lift = this.calculateLift(airspeed);
    const drag = this.calculateDrag(airspeed);
    const thrust = this.throttle * AIRCRAFT.MAX_THRUST;
    
    const forward = new Vec3(Math.cos(this.heading), 0, Math.sin(this.heading));
    const right = new Vec3(-Math.sin(this.heading), 0, Math.cos(this.heading));
    const up = new Vec3(0, 1, 0);
    
    const thrustForce = forward.mul(thrust);
    const liftForce = up.mul(lift);
    const dragForce = this.velocity.mul(-drag);
    const weight = up.mul(-AIRCRAFT.MASS * 9.81);
    
    const totalForce = thrustForce.add(liftForce).add(dragForce).add(weight);
    const acceleration = totalForce.mul(1 / AIRCRAFT.MASS);
    
    this.velocity = this.velocity.add(acceleration.mul(dt));
    
    if (airspeed < AIRCRAFT.STALL_SPEED) {
      this.velocity = this.velocity.mul(0.95);
    }
    
    if (airspeed > AIRCRAFT.CRASH_SPEED) {
      this.hull -= dt * 10;
    }
    
    this.position = this.position.add(this.velocity.mul(dt));
    
    if (this.throttle > 0.7) {
      this.fuel -= dt * AIRCRAFT.BURN_RATE_HIGH;
    } else {
      this.fuel -= dt * AIRCRAFT.BURN_RATE;
    }
    
    this.fuel = Math.max(0, this.fuel);
    
    if (this.fuel <= 0) {
      this.throttle = 0;
    }
    
    this.heading += this.roll * dt * AIRCRAFT.TURN_RATE * (airspeed / AIRCRAFT.MAX_SPEED);
    
    if (Math.abs(this.roll) < 0.1) {
      this.roll *= 0.9;
    }
  }

  calculateLift(airspeed) {
    if (airspeed < AIRCRAFT.STALL_SPEED) {
      return 0;
    }
    return 0.5 * 1.225 * airspeed * airspeed * AIRCRAFT.WING_AREA * AIRCRAFT.LIFT_COEFF * Math.cos(this.pitch);
  }

  calculateDrag(airspeed) {
    return 0.5 * 1.225 * airspeed * airspeed * AIRCRAFT.WING_AREA * AIRCRAFT.DRAG_COEFF;
  }

  checkCollisions() {
    const terrainHeight = this.getTerrainHeight();
    if (this.position.y < terrainHeight + 5) {
      this.hull -= dt * 20;
      this.position.y = terrainHeight + 5;
      this.velocity.y = Math.max(0, this.velocity.y);
    }
  }

  getTerrainHeight() {
    return 0;
  }

  draw(ctx, width, height, camera) {
    const screenX = width / 2;
    const screenY = height / 2;
    
    ctx.save();
    ctx.translate(screenX, screenY);
    
    this.drawFuselage(ctx);
    this.drawWings(ctx);
    this.drawTail(ctx);
    this.drawPropeller(ctx);
    
    ctx.restore();
  }

  drawFuselage(ctx) {
    ctx.fillStyle = COLORS.AIRCRAFT;
    ctx.strokeStyle = '#999';
    ctx.lineWidth = 1;
    
    ctx.beginPath();
    ctx.moveTo(0, -15);
    ctx.lineTo(8, 0);
    ctx.lineTo(0, 15);
    ctx.lineTo(-8, 0);
    ctx.closePath();
    
    ctx.fill();
    ctx.stroke();
  }

  drawWings(ctx) {
    ctx.fillStyle = COLORS.AIRCRAFT;
    ctx.strokeStyle = '#999';
    ctx.lineWidth = 1;
    
    ctx.beginPath();
    ctx.moveTo(-30, 0);
    ctx.lineTo(-20, -3);
    ctx.lineTo(20, -3);
    ctx.lineTo(30, 0);
    ctx.lineTo(20, 3);
    ctx.lineTo(-20, 3);
    ctx.closePath();
    
    ctx.fill();
    ctx.stroke();
  }

  drawTail(ctx) {
    ctx.fillStyle = COLORS.AIRCRAFT;
    ctx.strokeStyle = '#999';
    ctx.lineWidth = 1;
    
    ctx.beginPath();
    ctx.moveTo(-5, -10);
    ctx.lineTo(-3, -20);
    ctx.lineTo(-1, -10);
    ctx.closePath();
    
    ctx.fill();
    ctx.stroke();
    
    ctx.beginPath();
    ctx.moveTo(5, -10);
    ctx.lineTo(3, -20);
    ctx.lineTo(1, -10);
    ctx.closePath();
    
    ctx.fill();
    ctx.stroke();
  }

  drawPropeller(ctx) {
    ctx.save();
    ctx.translate(0, -15);
    ctx.rotate(this.propRotation);
    
    ctx.fillStyle = '#666';
    ctx.strokeStyle = '#333';
    ctx.lineWidth = 1;
    
    for (let i = 0; i < 3; i++) {
      ctx.save();
      ctx.rotate((i * 120) * Math.PI / 180);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(12, 0);
      ctx.strokeStyle = '#333';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }
    
    ctx.restore();
  }

  getAirspeed() {
    return this.velocity.length();
  }

  getAltitude() {
    return this.position.y;
  }

  getHeading() {
    return this.heading * 180 / Math.PI;
  }

  getVerticalSpeed() {
    return this.velocity.y;
  }

  isCrashed() {
    return this.hull <= 0;
  }

  isStalled() {
    return this.getAirspeed() < AIRCRAFT.STALL_SPEED;
  }
}