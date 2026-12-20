export function makeAudio() {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) {
    return { ctx: null, master: null, engineGain: null, windGain: null, started: false, muted: false };
  }
  const ctx = new AudioCtx();
  const master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);

  const engineGain = ctx.createGain();
  engineGain.gain.value = 0.0001;
  const engineFilter = ctx.createBiquadFilter();
  engineFilter.type = 'lowpass';
  engineFilter.frequency.value = 400;
  engineFilter.Q.value = 2;
  engineFilter.connect(engineGain);
  engineGain.connect(master);

  const oscA = ctx.createOscillator();
  oscA.type = 'sawtooth';
  oscA.frequency.value = 70;
  oscA.detune.value = -7;
  const oscB = ctx.createOscillator();
  oscB.type = 'sawtooth';
  oscB.frequency.value = 70;
  oscB.detune.value = 7;
  oscA.connect(engineFilter);
  oscB.connect(engineFilter);
  oscA.start();
  oscB.start();

  const noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const data = noiseBuffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const noise = ctx.createBufferSource();
  noise.buffer = noiseBuffer;
  noise.loop = true;
  const windFilter = ctx.createBiquadFilter();
  windFilter.type = 'bandpass';
  windFilter.frequency.value = 600;
  windFilter.Q.value = 0.8;
  const windGain = ctx.createGain();
  windGain.gain.value = 0.0001;
  noise.connect(windFilter);
  windFilter.connect(windGain);
  windGain.connect(master);
  noise.start();

  return {
    ctx,
    master,
    engineGain,
    engineFilter,
    windGain,
    windFilter,
    oscA,
    oscB,
    started: false,
    muted: false,
  };
}

export function ensureAudio(audio) {
  if (!audio || !audio.ctx) return;
  if (audio.ctx.state === 'suspended') {
    audio.ctx.resume().catch(() => {});
  }
  audio.started = true;
}

export function updateEngine(audio, plane) {
  if (!audio || !audio.ctx) return;
  const now = audio.ctx.currentTime;
  const targetVol = audio.muted ? 0 : 0.06 + plane.throttle * 0.14;
  audio.engineGain.gain.setTargetAtTime(targetVol, now, 0.08);
  const freq = 55 + plane.throttle * 95 + (plane.speed || 0) * 0.15;
  audio.oscA.frequency.setTargetAtTime(freq, now, 0.08);
  audio.oscB.frequency.setTargetAtTime(freq * 1.01, now, 0.08);
  audio.engineFilter.frequency.setTargetAtTime(250 + plane.throttle * 1400, now, 0.08);

  const windVol = audio.muted ? 0 : 0.01 + Math.min(1, (plane.speed || 0) / 160) * 0.08;
  audio.windGain.gain.setTargetAtTime(windVol, now, 0.1);
  audio.windFilter.frequency.setTargetAtTime(400 + (plane.speed || 0) * 4, now, 0.1);
}

export function blip(audio, freq = 880, dur = 0.12) {
  if (!audio || !audio.ctx || audio.muted) return;
  const ctx = audio.ctx;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, now);
  osc.frequency.exponentialRampToValueAtTime(Math.max(80, freq * 0.6), now + dur);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.18, now + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  osc.connect(gain);
  gain.connect(audio.master);
  osc.start(now);
  osc.stop(now + dur + 0.02);
}

export function setMuted(audio, muted) {
  if (!audio) return;
  audio.muted = muted;
  if (audio.master && audio.ctx) {
    const now = audio.ctx.currentTime;
    audio.master.gain.setTargetAtTime(muted ? 0 : 0.5, now, 0.05);
  }
}
