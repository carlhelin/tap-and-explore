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

export async function playAudioSequence(
  paths: string[],
  signal: AbortSignal,
  maxDurationMs?: number,
): Promise<void> {
  for (const path of paths) {
    await playAudioFile(path, signal, maxDurationMs);
  }
}
