export const SOUND_STORAGE_KEY = 'rizzume_sound_enabled';

export type SoundEffectKind =
  | 'click'
  | 'tab'
  | 'toggle'
  | 'link'
  | 'confirm'
  | 'stamp'
  | 'fix'
  | 'streak';

/**
 * Sound is strictly OFF by default. Only returns true if the user explicitly
 * toggled sound ON and saved it in localStorage.
 */
export function readInitialSoundEnabled(): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    return window.localStorage.getItem(SOUND_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function saveSoundEnabled(enabled: boolean): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(SOUND_STORAGE_KEY, enabled ? 'true' : 'false');
  } catch {
    // Ignore storage quota errors
  }
}

let audioCtx: AudioContext | null = null;
let noiseBuffer: AudioBuffer | null = null;
let lastPlayedAtMs = 0;

function ensureAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtor) return null;

  try {
    if (!audioCtx) {
      audioCtx = new AudioCtor();
    }
    if (audioCtx.state === 'suspended') {
      void audioCtx.resume();
    }
    if (!noiseBuffer) {
      const length = Math.floor(audioCtx.sampleRate * 0.08);
      const buffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) {
        data[i] = Math.random() * 2 - 1;
      }
      noiseBuffer = buffer;
    }
    return audioCtx;
  } catch {
    return null;
  }
}

function playFilteredNoise(
  ctx: AudioContext,
  now: number,
  options: { frequency: number; q: number; duration: number; gain: number; type?: BiquadFilterType },
): void {
  if (!noiseBuffer) return;
  const source = ctx.createBufferSource();
  source.buffer = noiseBuffer;

  const filter = ctx.createBiquadFilter();
  filter.type = options.type ?? 'bandpass';
  filter.frequency.setValueAtTime(options.frequency, now);
  filter.Q.setValueAtTime(options.q, now);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, now);
  env.gain.linearRampToValueAtTime(options.gain, now + 0.003);
  env.gain.exponentialRampToValueAtTime(0.0001, now + options.duration);

  source.connect(filter);
  filter.connect(env);
  env.connect(ctx.destination);

  source.start(now);
  source.stop(now + options.duration + 0.01);
}

function playTone(
  ctx: AudioContext,
  now: number,
  options: {
    type: OscillatorType;
    startFreq: number;
    endFreq?: number;
    duration: number;
    gain: number;
    delay?: number;
  },
): void {
  const startAt = now + (options.delay ?? 0);
  const osc = ctx.createOscillator();
  const env = ctx.createGain();

  osc.type = options.type;
  osc.frequency.setValueAtTime(options.startFreq, startAt);
  if (options.endFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(options.endFreq, startAt + options.duration);
  }

  env.gain.setValueAtTime(0.0001, startAt);
  env.gain.linearRampToValueAtTime(options.gain, startAt + 0.006);
  env.gain.exponentialRampToValueAtTime(0.0001, startAt + options.duration);

  osc.connect(env);
  env.connect(ctx.destination);

  osc.start(startAt);
  osc.stop(startAt + options.duration + 0.015);
}

/**
 * Plays crisp, warm, zero-asset synthesized UI and reaction sounds ONLY when
 * `enabled` is true. AudioContext is never created while sound stays off.
 */
export function playReactionSound(kind: SoundEffectKind, enabled: boolean): void {
  if (!enabled || typeof window === 'undefined') return;

  const nowMs = Date.now();
  // Prevent overlapping clicks/clipping on rapid double-taps.
  if (kind !== 'confirm' && nowMs - lastPlayedAtMs < 35) return;
  lastPlayedAtMs = nowMs;

  const ctx = ensureAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    // Slight organic pitch variation so repeated taps feel natural.
    const jitter = 0.97 + Math.random() * 0.06;

    if (kind === 'click') {
      playFilteredNoise(ctx, now, {
        frequency: 2400 * jitter,
        q: 1.6,
        duration: 0.022,
        gain: 0.045,
      });
      playTone(ctx, now, {
        type: 'triangle',
        startFreq: 360 * jitter,
        endFreq: 170 * jitter,
        duration: 0.048,
        gain: 0.07,
      });
      return;
    }

    if (kind === 'tab') {
      playFilteredNoise(ctx, now, {
        frequency: 3100 * jitter,
        q: 2.2,
        duration: 0.018,
        gain: 0.032,
      });
      playTone(ctx, now, {
        type: 'sine',
        startFreq: 520 * jitter,
        endFreq: 690 * jitter,
        duration: 0.055,
        gain: 0.065,
      });
      return;
    }

    if (kind === 'toggle') {
      playTone(ctx, now, {
        type: 'triangle',
        startFreq: 420 * jitter,
        endFreq: 580 * jitter,
        duration: 0.05,
        gain: 0.065,
      });
      playTone(ctx, now, {
        type: 'sine',
        startFreq: 840 * jitter,
        endFreq: 760 * jitter,
        duration: 0.045,
        gain: 0.035,
        delay: 0.022,
      });
      return;
    }

    if (kind === 'link') {
      playTone(ctx, now, {
        type: 'sine',
        startFreq: 700 * jitter,
        endFreq: 860 * jitter,
        duration: 0.042,
        gain: 0.045,
      });
      return;
    }

    if (kind === 'confirm') {
      playTone(ctx, now, {
        type: 'triangle',
        startFreq: 523.25, // C5
        duration: 0.11,
        gain: 0.085,
      });
      playTone(ctx, now, {
        type: 'sine',
        startFreq: 783.99, // G5
        duration: 0.18,
        gain: 0.075,
        delay: 0.06,
      });
      return;
    }

    if (kind === 'streak') {
      playTone(ctx, now, {
        type: 'triangle',
        startFreq: 523.25, // C5
        duration: 0.12,
        gain: 0.08,
      });
      playTone(ctx, now, {
        type: 'triangle',
        startFreq: 659.25, // E5
        duration: 0.14,
        gain: 0.08,
        delay: 0.07,
      });
      playTone(ctx, now, {
        type: 'sine',
        startFreq: 1046.5, // C6
        duration: 0.24,
        gain: 0.065,
        delay: 0.14,
      });
      return;
    }

    if (kind === 'fix') {
      playTone(ctx, now, {
        type: 'triangle',
        startFreq: 659.25, // E5
        duration: 0.09,
        gain: 0.075,
      });
      playTone(ctx, now, {
        type: 'sine',
        startFreq: 987.77, // B5
        duration: 0.15,
        gain: 0.06,
        delay: 0.055,
      });
      return;
    }

    // stamp — tactile rubber-stamp thump + soft paper slap
    playFilteredNoise(ctx, now, {
      frequency: 1100,
      q: 0.9,
      duration: 0.045,
      gain: 0.075,
      type: 'lowpass',
    });
    playTone(ctx, now, {
      type: 'sine',
      startFreq: 175,
      endFreq: 58,
      duration: 0.12,
      gain: 0.11,
    });
  } catch {
    // Ignore audio errors on restricted devices
  }
}
