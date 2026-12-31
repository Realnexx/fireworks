import { FireworkSound } from './FireworkSound.js';
import { mediaURL } from '../media.js';

export class AudioManager {
  constructor(prefs) {
    this.prefs = prefs;
  }
  engage() {
    if (this.prefs.muted || document.hidden || this.ctx?.state === 'running') return;
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!this.ctx && Context) {
      let ctx;
      try {
        ctx = this.ctx = new Context();
      } catch {
        return;
      }
      this.master = ctx.createGain();
      this.fx = ctx.createGain();
      this.music = ctx.createGain();
      this.fx.connect(this.master);
      this.music.connect(this.master);
      const limiter = ctx.createDynamicsCompressor();
      this.master.connect(limiter).connect(ctx.destination);
      limiter.threshold.value = -10;
      limiter.knee.value = 10;
      limiter.attack.value = 0.002;
      limiter.release.value = 0.24;
      this.sound = new FireworkSound(ctx, this.fx);
      // Play one opening sound once the audio device is running. Never replay
      // missed explosions when the browser initially suspends Web Audio.
      const ready = () => {
        const running = ctx.state === 'running';
        this.onState?.(running);
        if (!running || document.hidden || this.prefs.muted) return;
        this.onReady?.();
        this.onReady = null;
      };
      ctx.onstatechange = ready;
      this.apply();
      ready();
    }
    if (this.ctx?.state === 'suspended' || this.ctx?.state === 'interrupted') {
      this.ctx.resume().catch(() => {});
      if (this.track?.paused && this.prefs.music) this.track.play().catch(() => {});
    }
  }
  apply() {
    if (!this.ctx) return;
    const ctx = this.ctx,
      p = this.prefs;
    if (!p.voice || p.muted || !p.master || !p.effects) this.silenceVoice();
    this.master.gain.setTargetAtTime(p.muted ? 0 : p.master, ctx.currentTime, 0.016);
    this.fx.gain.setTargetAtTime(p.effects, ctx.currentTime, 0.012);
    this.music.gain.setTargetAtTime(p.music, ctx.currentTime, 0.012);
    if (p.music && !p.muted) {
      if (!this.track) {
        this.track = new Audio(mediaURL('assets/audio/fiesta.mp3'));
        this.track.loop = true;
        ctx.createMediaElementSource(this.track).connect(this.music);
      }
      if (this.track.paused && !document.hidden) this.track.play().catch(() => {});
    } else this.track?.pause();
  }
  pause() {
    if (!this.ctx) return;
    this.silenceVoice();
    this.track?.pause();
    this.ctx.suspend().catch(() => {});
  }
  announce(text, whisper = false) {
    const p = this.prefs,
      synth = window.speechSynthesis;
    if (!p.voice || p.muted || !synth || synth.speaking || !p.master || !p.effects) return;
    const voices = synth.getVoices().filter((v) => v.localService);
    const voice =
      voices.find((v) => /^(fil|tl)/i.test(v.lang)) || voices.find((v) => /^en/i.test(v.lang));
    if (!voice) return;
    const line = new SpeechSynthesisUtterance(text);
    line.voice = voice;
    line.lang = voice.lang;
    line.rate = whisper ? 1.21 : 1.08;
    line.pitch = whisper ? 1.28 : 1;
    line.volume = p.master * p.effects * (whisper ? 0.42 : 0.9);
    synth.speak(line);
  }
  silenceVoice() {
    window.speechSynthesis?.cancel();
  }
  get audible() {
    // Don't queue explosions while a browser is waiting for user activation.
    return (
      this.ctx?.state === 'running' &&
      this.sound &&
      !this.prefs.muted &&
      this.prefs.master &&
      this.prefs.effects
    );
  }
  launch(...args) {
    if (this.audible) this.sound.launch(...args);
  }
  boom(...args) {
    if (this.audible) this.sound.boom(...args);
  }
  pop(...args) {
    if (this.audible) this.sound.pop(...args);
  }
  sparkle(spot, falling) {
    if (this.audible) this.sound.sparkle(spot, falling);
  }
  cue(freq, end, duration, volume) {
    if (!this.audible) return;
    const c = this.ctx,
      t = c.currentTime;
    const src = c.createOscillator(),
      gain = c.createGain();
    src.type = 'triangle';
    src.frequency.setValueAtTime(freq, t);
    src.frequency.exponentialRampToValueAtTime(end, t + duration);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(volume, t + 0.009);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    src.connect(gain).connect(this.fx);
    src.start(t);
    src.stop(t + duration);
    src.onended = () => {
      src.disconnect();
      gain.disconnect();
    };
  }
  click() {
    this.cue(545, 780, 0.085, 0.1);
  }
  combo(count) {
    this.cue(480 + Math.min(count, 100) * 8, 1100, 0.26, 0.088);
  }
  dispose() {
    this.silenceVoice();
    this.track?.pause();
    this.sound?.dispose();
    if (this.ctx) {
      this.ctx.onstatechange = null;
      this.ctx.close();
    }
  }
}
