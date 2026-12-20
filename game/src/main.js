import { HUD } from './config.js';
import { makeInput, attachInput } from './input.js';
import { makeAudio, ensureAudio, updateEngine, blip, setMuted } from './audio.js';
import { makePlane, newWorld, stepPlane, currentTarget } from './missions.js';
import { renderFrame } from './render.js';
import { renderShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = HUD.WIDTH;
canvas.height = HUD.HEIGHT;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');

function clear() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
}

if (shot) {
  const seed = Number(params.get('seed') || 1);
  renderShot(ctx, canvas.width, canvas.height, shot, seed);
} else {
  bootGame();
}

function bootGame() {
  const input = makeInput();
  attachInput(canvas, input);
  const audio = makeAudio();

  const missions = [
    { key: '1', type: 'RING_RACE', name: 'Ring Race', desc: 'Fly through 14 golden rings in order.' },
    { key: '2', type: 'CARGO_HAUL', name: 'Cargo Haul', desc: 'Cross 4 beacons, then land on the runway.' },
    { key: '3', type: 'CANYON_RECON', name: 'Canyon Recon', desc: 'Fly low past 6 recon flags.' },
  ];

  let screen = 'title'; // title | playing
  let world = null;
  let plane = null;
  let last = 0;
  let acc = 0;
  const FIXED_DT = 1 / 60;
  let prevRingsPassed = 0;
  let prevStatus = '';

  function startMission(type) {
    world = newWorld(1, type);
    plane = makePlane(0, 90, -180, 0);
    screen = 'playing';
    prevRingsPassed = 0;
    prevStatus = world.status;
    ensureAudio(audio);
  }

  function drawTitle() {
    clear();
    ctx.fillStyle = '#0f1e2e';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // simple sky band
    const g = ctx.createLinearGradient(0, 0, 0, canvas.height);
    g.addColorStop(0, '#1a1a2e');
    g.addColorStop(0.55, '#ff6b6b');
    g.addColorStop(0.56, '#2d5a87');
    g.addColorStop(1, '#16324a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = '#f6f1e7';
    ctx.textAlign = 'center';
    ctx.font = 'bold 52px Georgia, serif';
    ctx.fillText('ISLAND CIRCUIT', canvas.width / 2, 120);
    ctx.font = '18px Georgia, serif';
    ctx.fillStyle = '#ffdca8';
    ctx.fillText('A tiny 3D flight sim over volcanic islands', canvas.width / 2, 152);

    ctx.font = '16px monospace';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('Choose a mission:', canvas.width / 2, 220);

    const startY = 270;
    missions.forEach((m, i) => {
      const y = startY + i * 78;
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(160, y - 32, 480, 60);
      ctx.strokeStyle = '#ffd93d';
      ctx.lineWidth = 2;
      ctx.strokeRect(160, y - 32, 480, 60);
      ctx.fillStyle = '#ffd93d';
      ctx.font = 'bold 22px monospace';
      ctx.textAlign = 'left';
      ctx.fillText(`[${m.key}] ${m.name}`, 185, y);
      ctx.fillStyle = '#e8eef5';
      ctx.font = '14px monospace';
      ctx.fillText(m.desc, 185, y + 22);
    });

    ctx.textAlign = 'center';
    ctx.fillStyle = '#d7e6f5';
    ctx.font = '14px monospace';
    ctx.fillText('Controls: WASD/Arrows bank & pitch  |  Shift/Ctrl or Wheel throttle  |  M mute', canvas.width / 2, 530);
    ctx.fillText('Press 1, 2, or 3 to fly', canvas.width / 2, 555);
  }

  function handleTitleInput() {
    if (input.mutePressed) {
      setMuted(audio, input.mute);
      input.mutePressed = false;
    }
    // Poll keys via keydown state by listening once; simpler: use keyboard events directly.
  }

  window.addEventListener('keydown', (e) => {
    if (screen !== 'title') {
      if (e.code === 'Escape') {
        screen = 'title';
        e.preventDefault();
      }
      return;
    }
    if (e.code === 'Digit1' || e.code === 'Numpad1') { startMission('RING_RACE'); e.preventDefault(); }
    if (e.code === 'Digit2' || e.code === 'Numpad2') { startMission('CARGO_HAUL'); e.preventDefault(); }
    if (e.code === 'Digit3' || e.code === 'Numpad3') { startMission('CANYON_RECON'); e.preventDefault(); }
  });

  // Unlock audio on first gesture.
  const unlock = () => { ensureAudio(audio); window.removeEventListener('keydown', unlock); window.removeEventListener('pointerdown', unlock); };
  window.addEventListener('keydown', unlock);
  window.addEventListener('pointerdown', unlock);

  function frame(ts) {
    requestAnimationFrame(frame);
    if (screen === 'title') {
      if (input.mutePressed) { setMuted(audio, input.mute); input.mutePressed = false; }
      drawTitle();
      return;
    }

    if (!last) last = ts;
    const delta = Math.min(0.05, (ts - last) / 1000);
    last = ts;
    acc += delta;

    if (input.mutePressed) {
      setMuted(audio, input.mute);
      input.mutePressed = false;
    }

    // fixed-step simulation
    while (acc >= FIXED_DT) {
      stepPlane(plane, world, input, FIXED_DT);
      acc -= FIXED_DT;
    }

    // audio cues
    const passed = world.chain ? world.chain.getProgress().passed : 0;
    if (passed > prevRingsPassed) {
      blip(audio, 880, 0.12);
      prevRingsPassed = passed;
    }
    if (world.status !== prevStatus) {
      if (world.status === 'complete') blip(audio, 660, 0.25);
      if (world.status === 'failed') blip(audio, 160, 0.35);
      prevStatus = world.status;
    }
    updateEngine(audio, plane);

    const target = currentTarget(world);
    renderFrame(ctx, canvas.width, canvas.height, plane, world, target, FIXED_DT, true);

    if (world.finished) {
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(0, canvas.height - 60, canvas.width, 60);
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.font = '16px monospace';
      ctx.fillText('Press ESC for mission select', canvas.width / 2, canvas.height - 24);
    }
  }

  requestAnimationFrame(frame);
}
