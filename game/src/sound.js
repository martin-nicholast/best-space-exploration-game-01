// Small synthesised blips, no audio files: a scan chirp, a collect chime, an alarm.
// Everything is guarded: with no gesture yet, or no audio device, the game stays silent.
export function createSound() {
  let context = null;

  function ensure() {
    if (context) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
    } catch {
      context = null;
    }
    return context;
  }

  function blip(freq, seconds, type, gainValue, when = 0) {
    const ac = ensure();
    if (!ac) return;
    try {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(gainValue, ac.currentTime + when);
      gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + when + seconds);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(ac.currentTime + when);
      osc.stop(ac.currentTime + when + seconds);
    } catch {
      // Silence is always acceptable.
    }
  }

  return {
    unlock() { ensure(); },
    scan() { blip(880, 0.12, 'sine', 0.08); blip(1320, 0.16, 'sine', 0.06, 0.1); },
    collect() { blip(660, 0.1, 'triangle', 0.09); blip(990, 0.14, 'triangle', 0.09, 0.09); blip(1320, 0.2, 'triangle', 0.07, 0.18); },
    alarm() { blip(220, 0.25, 'square', 0.05); blip(180, 0.3, 'square', 0.05, 0.2); },
    click() { blip(1200, 0.05, 'sine', 0.05); },
    complete() { [523, 659, 784, 1047].forEach((f, i) => blip(f, 0.22, 'triangle', 0.08, i * 0.12)); },
  };
}
