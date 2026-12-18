function aborted() {
  return new DOMException("Audio playback was cancelled.", "AbortError");
}

function playAudioFile(
  source: string,
  signal: AbortSignal,
  maxDurationMs?: number,
): Promise<void> {
  if (signal.aborted) return Promise.reject(aborted());

  return new Promise((resolve, reject) => {
    const audio = new Audio(source);
    const timeout =
      maxDurationMs === undefined
        ? undefined
        : window.setTimeout(() => {
            audio.pause();
            finish();
          }, maxDurationMs);

    const cleanUp = () => {
      if (timeout !== undefined) window.clearTimeout(timeout);
      audio.removeEventListener("ended", finish);
      audio.removeEventListener("error", fail);
      signal.removeEventListener("abort", cancel);
    };
    const finish = () => {
      cleanUp();
      resolve();
    };
    const fail = () => {
      cleanUp();
      reject(new Error(`Could not play audio asset "${source}".`));
    };
    const cancel = () => {
      audio.pause();
      cleanUp();
      reject(aborted());
    };

    audio.addEventListener("ended", finish, { once: true });
    audio.addEventListener("error", fail, { once: true });
    signal.addEventListener("abort", cancel, { once: true });
    void audio.play().catch((error: unknown) => {
      cleanUp();
      reject(
        error instanceof Error
          ? error
          : new Error(`Could not play audio asset "${source}".`),
      );
    });
  });
}

interface ToneSequenceOptions {
  type: OscillatorType;
  stepSeconds: number;
  peakGain: number;
  noteSeconds: number;
  closeAfterMs: number;
}

function playToneSequence(
  frequencies: readonly number[],
  { type, stepSeconds, peakGain, noteSeconds, closeAfterMs }: ToneSequenceOptions,
): void {
  if (typeof window.AudioContext !== "function") return;
  const context = new AudioContext();
  const start = context.currentTime;

  frequencies.forEach((frequency, index) => {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const noteStart = start + index * stepSeconds;
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, noteStart);
    gain.gain.setValueAtTime(0, noteStart);
    gain.gain.linearRampToValueAtTime(peakGain, noteStart + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, noteStart + noteSeconds);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start(noteStart);
    oscillator.stop(noteStart + noteSeconds + 0.01);
  });

  window.setTimeout(() => void context.close(), closeAfterMs);
}

export function playCollectionChime(): void {
  playToneSequence([523.25, 659.25, 783.99], {
    type: "sine",
    stepSeconds: 0.09,
    peakGain: 0.09,
    noteSeconds: 0.16,
    closeAfterMs: 500,
  });
}

export function playWrongSelectionSound(): void {
  playToneSequence([220, 164.81], {
    type: "triangle",
    stepSeconds: 0.1,
    peakGain: 0.075,
    noteSeconds: 0.14,
    closeAfterMs: 450,
  });
}

export function playCardFlipSound(): void {
  if (typeof window.AudioContext !== "function") return;
  const context = new AudioContext();
  const start = context.currentTime;
  const duration = 0.14;
  const frameCount = Math.floor(context.sampleRate * duration);
  const buffer = context.createBuffer(1, frameCount, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < frameCount; i++) {
    const progress = i / frameCount;
    data[i] = (Math.random() * 2 - 1) * Math.sin(progress * Math.PI);
  }

  const noise = context.createBufferSource();
  noise.buffer = buffer;

  const filter = context.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.setValueAtTime(900, start);
  filter.frequency.exponentialRampToValueAtTime(2400, start + duration * 0.65);
  filter.frequency.exponentialRampToValueAtTime(1100, start + duration);
  filter.Q.value = 1.4;

  const gain = context.createGain();
  gain.gain.setValueAtTime(0.001, start);
  gain.gain.linearRampToValueAtTime(0.06, start + 0.03);
  gain.gain.exponentialRampToValueAtTime(0.001, start + duration);

  noise.connect(filter);
  filter.connect(gain);
  gain.connect(context.destination);
  noise.start(start);
  noise.stop(start + duration + 0.01);

  window.setTimeout(() => void context.close(), 300);
}

export async function playAudioSequence(
  paths: string[],
  signal: AbortSignal,
  maxDurationMs?: number,
): Promise<void> {
  for (const path of paths) {
    await playAudioFile(path, signal, maxDurationMs);
  }
}
