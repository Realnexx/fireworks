import { mediaURL } from '../media.js';
import { paputok } from '../data/paputok.js';

const between = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const pan = (x) => clamp((x - 0.5) * 1.68, -0.92, 0.92);

// All voices use the AudioContext clock, including the propagation delay. A
// single stereo impulse models early waterfront reflections and a diffuse tail.
export class FireworkSound {
  constructor(ctx, output) {
    this.ctx = ctx;
    this.output = output;
    this.buffers = {};
    this.active = 0;
    this.noise = ctx.createBuffer(1, Math.ceil(3 * ctx.sampleRate), ctx.sampleRate);
    const white = this.noise.getChannelData(0);
    for (let i = 0; i < white.length; i++) white[i] = Math.random() * 2 - 1;
    this.room = ctx.createConvolver();
    const impulse = ctx.createBuffer(2, Math.ceil(1.85 * ctx.sampleRate), ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const channel = impulse.getChannelData(ch);
      let low = 0;
      for (let i = 0; i < channel.length; i++) {
        const t = i / ctx.sampleRate;
        low += 0.21 * (between(-1, 1) - low);
        if (t > 0.065) channel[i] = 0.029 * low * Math.exp(-3.65 * t) * Math.min(1, (t - 0.065) * 12);
      }
      for (const [time, amp] of [
        [0.084, 0.32],
        [0.154, 0.22],
        [0.286, 0.14],
        [0.443, 0.065],
      ]) {
        channel[Math.floor((time + between(-0.019, 0.019)) * ctx.sampleRate)] = amp;
      }
    }
    this.room.normalize = false;
    this.room.buffer = impulse;
    this.room.connect(output);
    this.ready = Promise.all(
      ['lift', 'burst', 'crackle'].map(async (name) => {
        try {
          const res = await fetch(mediaURL('assets/audio/' + name + '.mp3'));
          if (!res.ok) return;
          this.buffers[name] = await ctx.decodeAudioData(await res.arrayBuffer());
        } catch {
          // The envelopes, hiss, transients and bass still work without samples.
        }
      }),
    );
  }
  // Each spatial voice owns a group of transient sources, and disconnects
  // its bus as soon as the last source ends.
  bus(spot, gain, flight = 0) {
    if (this.active >= 36) return null;
    const ctx = this.ctx;
    const distance = clamp((26 - spot.z) / 66, 0, 1);
    const time = ctx.currentTime + (flight ? 0 : 0.024 + 0.126 * distance);
    const filter = ctx.createBiquadFilter(),
      level = ctx.createGain(),
      send = ctx.createGain();
    const spatial = ctx.createStereoPanner();
    filter.type = 'lowpass';
    filter.Q.value = 0.4;
    filter.frequency.value = 14500 - 10400 * distance;
    level.gain.value = gain * (1 - 0.38 * distance) * (spot.preview ? 0.56 : 1);
    spatial.pan.setValueAtTime(pan(flight ? spot.from : spot.x), time);
    if (flight) spatial.pan.linearRampToValueAtTime(pan(spot.x), time + flight);
    send.gain.value = flight ? 0.2 : 0.32 + 0.51 * distance;
    filter.connect(level).connect(spatial).connect(this.output);
    spatial.connect(send).connect(this.room);
    let voices = 0;
    this.active++;
    function finish() {
      filter.disconnect();
      level.disconnect();
      spatial.disconnect();
      send.disconnect();
    }
    const play = (source, at, duration, envelope, offset = 0, eq = null) => {
      const start = time + at;
      const amp = ctx.createGain();
      for (const [t, volume] of envelope) {
        if (!t) amp.gain.setValueAtTime(volume, start);
        else amp.gain.exponentialRampToValueAtTime(Math.max(0.00001, volume), start + t);
      }
      const channel = eq ? source.connect(eq) : source;
      channel.connect(amp).connect(filter);
      voices++;
      source.onended = () => {
        source.disconnect();
        eq?.disconnect();
        amp.disconnect();
        if (!--voices) {
          finish();
          this.active--;
        }
      };
      if (source.buffer) source.start(start, offset);
      else source.start(start);
      source.stop(start + duration + 0.006);
    };
    const sample = (name, at, rate, volume) => {
      const buffer = this.buffers[name];
      if (!buffer) return;
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.playbackRate.value = rate;
      play(src, at, buffer.duration / rate, [[0, volume]]);
    };
    const tone = (at, duration, freq, end, volume, swell = 0.005) => {
      const src = ctx.createOscillator();
      src.frequency.setValueAtTime(freq, time + at);
      src.frequency.exponentialRampToValueAtTime(end, time + at + duration * 0.76);
      play(src, at, duration, [
        [0, 0.0001],
        [swell, volume],
        [duration, 0.00001],
      ]);
    };
    const noise = (at, duration, freq, end, volume, attack = 0.004, band = false) => {
      const src = ctx.createBufferSource();
      src.buffer = this.noise;
      const eq = ctx.createBiquadFilter();
      eq.type = band ? 'bandpass' : 'lowpass';
      eq.Q.value = band ? 1.9 : 0.78;
      eq.frequency.setValueAtTime(freq, time + at);
      eq.frequency.exponentialRampToValueAtTime(end, time + at + duration * 0.81);
      play(
        src,
        at,
        duration,
        [
          [0, 0.0001],
          [attack, volume],
          [duration * 0.41, volume * 0.17],
          [duration, 0.00001],
        ],
        between(0, 0.65),
        eq,
      );
    };
    return { sample, noise, tone };
  }
  launch(id, flight, spot, power) {
    const b = this.bus(spot, 0.63 + power * 0.15, flight);
    if (!b) return;
    const pitch = between(0.86, 1.18);
    b.sample('lift', 0, pitch, 0.51);
    b.noise(0, 0.29, 680, 127, 0.78);
    b.tone(0, 0.24, 149 * pitch, 51, 0.25);
    b.noise(0.028, flight * 0.96, 720, 5100, 0.21, flight * 0.17, true);
    const start = (425 + paputok[id].sound * 1.4) * pitch;
    b.tone(0.045, flight * 0.89, start, start * 2.76, id === 1 ? 0.054 : 0.032, flight * 0.29);
  }
  boom(id, power, spot) {
    const scale = clamp(power, 0.42, 1.46),
      pitch = between(0.91, 1.08);
    const b = this.bus(spot, Math.sqrt(scale));
    if (!b) return;
    const bass = ((51 + paputok[id].sound * 0.29) * pitch) / Math.sqrt(scale);
    b.sample('burst', 0, pitch * (id >= 6 ? 0.75 : 1), 0.89);
    b.noise(0.005, 0.17, 9700, 1300, 0.36);
    b.noise(0.009, 0.74, 1160, 108, 0.91);
    b.tone(0.012, 0.87, bass * 1.46, 32, 0.45);
    b.noise(0.038, 1.35 + 0.56 * scale, 241, 53, 1.27, 0.047);
    b.noise(0.142, 0.97, 470, 96, 0.34, 0.021);
    if (id === 1) {
      for (let i = 0; i < 3; i++) b.noise(0.052 + i * 0.115, 0.26, 6600, 2100, 0.19, 0.032, true);
    }
    const shower = id === 3 || id === 4 || id >= 6;
    b.sample('crackle', shower ? 0.46 : 0.27, between(0.83, 1.24), shower ? 0.84 : 0.42);
    const count = shower ? 8 : 4;
    for (let i = 0; i < count; i++)
      b.noise(
        between(0.21, shower ? 1.6 : 0.97),
        between(0.035, 0.096),
        between(3300, 9400),
        735,
        between(0.061, 0.18),
        0.002,
      );
  }
  // Pan a soft crackling spray along the writing, then let it fall away.
  sparkle(spot, falling) {
    const b = this.bus({ ...spot, from: falling ? 0.88 : 0.12, x: falling ? 0.12 : 0.88 }, 0.68, 1.12);
    if (!b) return;
    b.sample('crackle', 0, falling ? 0.88 : 1.34, 0.58);
    b.noise(0, 1.34, falling ? 6100 : 990, falling ? 460 : 7100, 0.43, 0.21, true);
    for (let i = 0; i < 15; i++) {
      const t = i * 0.071 + between(0, 0.047);
      const f = between(2900, 9100);
      b.noise(t, between(0.032, 0.12), f, 900, 0.22, 0.002);
      if (i % 3 === 0) b.tone(t, 0.15, f * 0.53, f * 0.49, 0.014);
    }
  }
  pop(id, spot, power) {
    if (this.active >= 25) return;
    const b = this.bus(spot, clamp(power, 0.25, 0.9));
    if (!b) return;
    b.noise(0, 0.23, between(2500, 6400), 485, 0.53);
    b.noise(0.018, 0.55, 690, 123, 0.73);
    b.tone(0.008, 0.39, paputok[id].sound * 1.6, 57, 0.22);
  }
  dispose() {
    this.room.disconnect();
  }
}
