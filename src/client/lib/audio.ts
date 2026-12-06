// Web Audio helpers for the Pitch test. Synthesis only, no audio files.

const VOLUME = 0.2;
const FADE_S = 0.03;

let context: AudioContext | undefined;

const getContext = (): AudioContext | undefined => {
  if (context) return context;
  if (typeof window.AudioContext === 'undefined') return undefined;
  context = new window.AudioContext();
  return context;
};

// Call from a tap. Browsers keep audio suspended until a user gesture.
export const unlockAudio = async (): Promise<boolean> => {
  const audio = getContext();
  if (!audio) return false;
  try {
    if (audio.state !== 'running') await audio.resume();
  } catch {
    return false;
  }
  return audio.state === 'running';
};

export type Voice = {
  setFrequency: (hz: number) => void;
  stop: () => void;
};

// A sine tone that keeps playing until stop() is called.
export const startVoice = (hz: number): Voice | undefined => {
  const audio = getContext();
  if (!audio) return undefined;

  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = 'sine';
  osc.frequency.value = hz;
  gain.gain.setValueAtTime(0, audio.currentTime);
  gain.gain.linearRampToValueAtTime(VOLUME, audio.currentTime + FADE_S);
  osc.connect(gain);
  gain.connect(audio.destination);
  osc.start();

  return {
    setFrequency: (next) => {
      osc.frequency.setTargetAtTime(next, audio.currentTime, 0.01);
    },
    stop: () => {
      const now = audio.currentTime;
      gain.gain.cancelScheduledValues(now);
      gain.gain.setValueAtTime(gain.gain.value, now);
      gain.gain.linearRampToValueAtTime(0, now + FADE_S);
      osc.stop(now + FADE_S + 0.02);
    },
  };
};

export const playTone = (hz: number, ms: number): Promise<void> => {
  const voice = startVoice(hz);
  if (!voice) return Promise.resolve();
  return new Promise((resolve) => {
    window.setTimeout(() => {
      voice.stop();
      resolve();
    }, ms);
  });
};