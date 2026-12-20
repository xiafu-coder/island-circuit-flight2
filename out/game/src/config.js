export const WORLD_SIZE = 2048;
export const TERRAIN_SIZE = 512;
export const SEA_LEVEL = 0;
export const MAX_HEIGHT = 256;

export const CAMERA = {
  DISTANCE: 40,
  HEIGHT: 15,
  PITCH: -0.1,
  FOV: 60,
  FAR: 1000
};

export const AIRCRAFT = {
  MASS: 1000,
  WING_AREA: 20,
  LIFT_COEFF: 1.2,
  DRAG_COEFF: 0.05,
  MAX_THRUST: 5000,
  STALL_SPEED: 40,
  MAX_SPEED: 150,
  CRASH_SPEED: 180,
  TURN_RATE: 1.5,
  PITCH_RATE: 1.0,
  ROLL_RATE: 1.2
};

export const FUEL = {
  CAPACITY: 100,
  BURN_RATE: 0.5,
  BURN_RATE_HIGH: 2.0
};

export const HUD = {
  WIDTH: 800,
  HEIGHT: 600,
  PANEL_HEIGHT: 150,
  TAPE_WIDTH: 40,
  NEEDLE_LENGTH: 30
};

export const COLORS = {
  SKY_TOP: '#1a1a2e',
  SKY_HORIZON: '#ff6b6b',
  SKY_SUN: '#ffd93d',
  SEA_NEAR: '#2d5a87',
  SEA_FAR: '#1e3a5f',
  SAND: '#f4e4c1',
  GRASS: '#4a7c59',
  ROCK: '#8b7355',
  AIRCRAFT: '#e0e0e0',
  RING: '#ffd700',
  BEACON: '#ff4444',
  FLAG: '#00ff00'
};

export const MISSIONS = {
  RING_RACE: {
    name: 'Ring Race',
    description: 'Fly through 14 golden rings in order',
    rings: 14,
    timeLimit: 300,
    targetDistance: 200
  },
  CARGO_HAUL: {
    name: 'Cargo Haul',
    description: 'Cross 4 cargo beacons then land',
    beacons: 4,
    landingBonus: 1000,
    targetDistance: 150
  },
  CANYON_RECON: {
    name: 'Canyon Recon',
    description: 'Fly low past 6 recon flags',
    flags: 6,
    altitudeBonus: 500,
    targetDistance: 100
  }
};