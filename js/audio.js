window.Game = window.Game || {};

window.Game.Audio = (function () {
  let ctx = null;
  let masterGain = null;
  let muted = false;
  let volume = 0.8;

  function ensureContext() {
    if (muted) return null;
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        ctx = new AudioCtx();
        masterGain = ctx.createGain();
        masterGain.gain.value = volume;
        masterGain.connect(ctx.destination);
      }
    }
    if (ctx && ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function tone(freq, endFreq, duration, type = "sine", vol = 0.12, delay = 0) {
    const c = ensureContext();
    if (!c || !masterGain) return;
    const now = c.currentTime + delay;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(masterGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  return {
    unlock() {
      ensureContext();
    },
    isMuted() {
      return muted;
    },
    getVolume() {
      return volume;
    },
    setVolume(v) {
      volume = Math.max(0, Math.min(1, Number(v)));
      if (masterGain && ctx) {
        masterGain.gain.setTargetAtTime(muted ? 0 : volume, ctx.currentTime, 0.02);
      }
      return volume;
    },
    toggleMute() {
      muted = !muted;
      if (masterGain && ctx) {
        masterGain.gain.setTargetAtTime(muted ? 0 : volume, ctx.currentTime, 0.02);
      }
      return muted;
    },
    jump() {
      tone(290, 560, 0.13, "triangle", 0.11);
    },
    spring() {
      tone(240, 820, 0.24, "sine", 0.14);
      tone(480, 960, 0.18, "triangle", 0.08, 0.04);
    },
    spore() {
      tone(740, 1080, 0.11, "sine", 0.1);
      tone(1080, 1480, 0.14, "sine", 0.08, 0.06);
    },
    checkpoint() {
      tone(440, 440, 0.12, "triangle", 0.11);
      tone(554, 554, 0.12, "triangle", 0.11, 0.09);
      tone(659, 659, 0.22, "triangle", 0.12, 0.18);
    },
    hurt() {
      tone(210, 75, 0.26, "sawtooth", 0.1);
    },
    stomp() {
      tone(340, 110, 0.12, "square", 0.09);
    },
    solenoid() {
      tone(180, 420, 0.14, "sawtooth", 0.08);
      tone(520, 680, 0.16, "triangle", 0.09, 0.06);
    },
    unlock() {
      tone(392, 587, 0.12, "triangle", 0.11);
      tone(587, 880, 0.2, "sine", 0.12, 0.08);
    },
    levelComplete() {
      tone(523, 523, 0.14, "triangle", 0.12, 0);
      tone(659, 659, 0.14, "triangle", 0.12, 0.11);
      tone(784, 784, 0.16, "triangle", 0.12, 0.22);
      tone(1046, 1046, 0.34, "sine", 0.14, 0.34);
    },
    victory() {
      const notes = [523, 659, 784, 1046, 784, 1046, 1318];
      notes.forEach((n, i) => {
        tone(n, n, i === notes.length - 1 ? 0.5 : 0.14, "triangle", 0.12, i * 0.1);
      });
    },
  };
})();
