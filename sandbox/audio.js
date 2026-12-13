const VOLUME_DEFAULT = .72;
const VOICE_LIMIT = 48;
const SILENT = .0001;

function seededNoise(context) {
  const buffer = context.createBuffer(1, context.sampleRate * 3, context.sampleRate);
  const output = buffer.getChannelData(0);
  let seed = 151261;
  let inertia = 0;
  for (let index = 0; index < output.length; index++) {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    const white = (seed >>> 0) / 2147483648 - 1;
    inertia = .8 * inertia + .2 * white;
    output[index] = .65 * white + .35 * inertia;
  }
  return buffer;
}

function mixGain(slider) {
  return .82 * slider ** 2;
}

export function createThunderAudio() {
  const voices = new Set();
  let context;
  let compressor;
  let master;
  let capture;
  let noiseBuffer;
  let volume = VOLUME_DEFAULT;
  let lastStone = -Infinity;
  let lastFracture = -Infinity;
  let noiseOffset = 0;
  let disposed = false;

  function unlock() {
    if (disposed || !globalThis.AudioContext) return Promise.resolve(false);
    if (!context) {
      context = new AudioContext({ latencyHint: 'interactive' });
      compressor = context.createDynamicsCompressor();
      compressor.threshold.value = -17;
      compressor.knee.value = 14;
      compressor.ratio.value = 12;
      compressor.attack.value = .001;
      compressor.release.value = .18;
      master = context.createGain();
      master.gain.value = mixGain(volume);
      capture = context.createMediaStreamDestination();
      compressor.connect(master);
      master.connect(context.destination);
      master.connect(capture);
      noiseBuffer = seededNoise(context);
    }
    return context.resume().then(() => true, () => false);
  }

  function setVolume(value) {
    if (!Number.isFinite(value)) return;
    volume = Math.min(1, Math.max(0, value));
    master?.gain.setTargetAtTime(mixGain(volume), context.currentTime, .02);
  }

  function schedule(source, filter, start, lifetime, level, attack, hold, pan, offset = 0) {
    const envelope = context.createGain();
    const stereo = context.createStereoPanner();
    stereo.pan.value = pan;
    const peak = Math.min(lifetime * .8, attack);
    envelope.gain.setValueAtTime(SILENT, start);
    envelope.gain.exponentialRampToValueAtTime(level, start + peak);
    if (hold > peak && hold < lifetime) envelope.gain.setValueAtTime(level, start + hold);
    envelope.gain.exponentialRampToValueAtTime(SILENT, start + lifetime);
    source.connect(filter ?? envelope);
    filter?.connect(envelope);
    envelope.connect(stereo).connect(compressor);
    voices.add(source);
    source.onended = () => {
      voices.delete(source);
      source.disconnect();
      filter?.disconnect();
      envelope.disconnect();
      stereo.disconnect();
    };
    source.start(start, offset);
    source.stop(start + lifetime + .012);
  }

  function tone(start, lifetime, from, to, level, type = 'sine', attack = .008, pan = 0) {
    if (voices.size >= VOICE_LIMIT) return;
    const osc = context.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(from, start);
    osc.frequency.exponentialRampToValueAtTime(to, start + lifetime * .8);
    schedule(osc, null, start, lifetime, level, attack, 0, pan);
  }

  function noise(start, lifetime, from, to, level, options = {}) {
    if (voices.size >= VOICE_LIMIT) return;
    const { type = 'bandpass', q = .8, attack = .006, hold = 0, pan = 0 } = options;
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    source.buffer = noiseBuffer;
    source.loop = true;
    filter.type = type;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(from, start);
    filter.frequency.exponentialRampToValueAtTime(to, start + lifetime * .82);
    noiseOffset = (noiseOffset + .417) % noiseBuffer.duration;
    schedule(source, filter, start, lifetime, level, attack, hold, pan, noiseOffset);
  }

  function crack(start, weight, pitch, pan) {
    noise(start, .081, 5300 * pitch, 880 * pitch, .36 * weight, { q: 1.1, attack: .002, pan });
  }

  function phase(name, cast = {}) {
    if (!context || disposed) return;
    const time = context.currentTime + .008;
    const dur = Math.max(.12, Math.min(8, cast.phaseDuration || .6));
    const seed = Math.abs(cast.seed ?? 17);
    const bend = .92 + (seed % 17) * .01;
    const pan = ((seed % 11) - 5) * .035;
    switch (name) {
      case 'anticipate':
        tone(time, dur, 74 * bend, 110 * bend, .12, 'sine', dur * .46);
        noise(time, dur, 160, 530, .11, { q: 1.5, attack: dur * .61, pan });
        break;
      case 'charge':
        tone(time, dur, 105 * bend, 220 * bend, .16, 'triangle', dur * .61, pan);
        tone(time, dur, 157 * bend, 331 * bend, .08, 'sine', dur * .72, -pan);
        noise(time, dur, 430, 3650, .15, { q: 1.05, attack: dur * .74, hold: dur * .9 });
        for (let index = 1; index < 6; index++) {
          crack(time + dur * (1 - .81 ** index), .17 + index * .073, bend, index % 2 ? -.3 : .28);
        }
        break;
      case 'flight':
        noise(time, dur, 3600, 410, .33, { q: 1.55, attack: .015, pan });
        tone(time, dur, 330 * bend, 91 * bend, .2, 'triangle', .011, pan);
        crack(time, .77, bend, pan);
        break;
      case 'attach':
        crack(time, .91, bend, pan);
        tone(time, .18, 90, 53, .22, 'sine');
        break;
      case 'tension':
        tone(time, dur, 45, 76, .15, 'triangle', dur * .64);
        noise(time, dur, 510, 5300, .2, { q: .87, attack: dur * .7, hold: dur * .92 });
        for (let index = 1; index < 7; index++) {
          crack(time + dur * (1 - .72 ** index), .25 + index * .084, bend, index % 2 ? .31 : -.34);
        }
        break;
      case 'impact':
        noise(time, .17, 6320, 580, .69, { q: .75, attack: .0015 });
        noise(time + .016, 1.16, 1280, 83, .53, { type: 'lowpass', attack: .028 });
        tone(time, .82, 67, 32, .68, 'sine', .008);
        tone(time + .017, .48, 119, 42, .27, 'triangle');
        noise(time + .145, .82, 290, 72, .29, { q: .65, attack: .14, pan: -.22 });
        crack(time + .024, 1.45, bend, .18);
        break;
      case 'aftermath':
        noise(time, Math.min(dur, 2.6), 250, 93, .11, { q: .9, attack: .12 });
        for (let index = 1; index <= 5; index++) {
          crack(time + dur * ((index / 6) ** 1.6) * .78, .51 / index, bend, index % 2 ? -.21 : .24);
        }
        break;
      default:
        break;
    }
  }

  function stone(speed, fracture = false) {
    if (!context || disposed || !Number.isFinite(speed) || speed <= 0) return;
    const time = context.currentTime;
    if (fracture) {
      if (time - lastFracture < .13) return;
      lastFracture = time;
    } else {
      if (time - lastStone < .085) return;
      lastStone = time;
    }
    const force = Math.min(1, speed * .077);
    const pitch = 1 + (noiseOffset - 1.5) * .14;
    const pan = (noiseOffset - 1.5) * .24;
    if (fracture) {
      crack(time, .33 + force * .42, pitch * .55, pan);
      noise(time, .57, 610 * pitch, 74, .29 + force * .17, { q: .67, pan });
    } else {
      noise(time, .14 + force * .16, 490 * pitch, 108, .074 + force * .31, { q: 1.14, pan });
    }
    tone(time, .12 + force * .22, 88 * pitch, 44, .05 + force * .13, 'sine', .004, pan);
  }

  function reset() {
    lastStone = -Infinity;
    lastFracture = -Infinity;
    for (const source of voices) source.stop();
  }

  return {
    unlock,
    setVolume,
    phase,
    stone,
    reset,
    captureStream: () => capture?.stream ?? null,
    dispose() {
      if (disposed) return;
      disposed = true;
      reset();
      for (const track of capture?.stream.getTracks() ?? []) track.stop();
      if (context && context.state !== 'closed') void context.close();
    },
  };
}
