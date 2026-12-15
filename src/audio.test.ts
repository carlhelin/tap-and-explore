import { describe, expect, it, vi } from "vitest";
import { playAudioSequence } from "./audio";

class FakeAudio extends EventTarget {
  static instances: FakeAudio[] = [];

  readonly src: string;
  readonly play = vi.fn(() => Promise.resolve());
  readonly pause = vi.fn();

  constructor(src: string) {
    super();
    this.src = src;
    FakeAudio.instances.push(this);
  }
}

describe("audio sequence", () => {
  it("plays each asset in order", async () => {
    FakeAudio.instances = [];
    vi.stubGlobal("Audio", FakeAudio);

    const playback = playAudioSequence(
      ["letter.mp3", "word.mp3"],
      new AbortController().signal,
    );

    expect(FakeAudio.instances.map((audio) => audio.src)).toEqual(["letter.mp3"]);
    FakeAudio.instances[0].dispatchEvent(new Event("ended"));
    await Promise.resolve();
    expect(FakeAudio.instances.map((audio) => audio.src)).toEqual([
      "letter.mp3",
      "word.mp3",
    ]);
    FakeAudio.instances[1].dispatchEvent(new Event("ended"));

    await playback;
  });

  it("pauses active audio when aborted", async () => {
    FakeAudio.instances = [];
    vi.stubGlobal("Audio", FakeAudio);
    const controller = new AbortController();
    const playback = playAudioSequence(["letter.wav"], controller.signal);

    controller.abort();

    await expect(playback).rejects.toMatchObject({ name: "AbortError" });
    expect(FakeAudio.instances[0].pause).toHaveBeenCalledOnce();
  });

  it("stops playback at the maximum duration", async () => {
    vi.useFakeTimers();
    FakeAudio.instances = [];
    vi.stubGlobal("Audio", FakeAudio);
    const playback = playAudioSequence(
      ["illustration.wav"],
      new AbortController().signal,
      3_000,
    );

    await vi.advanceTimersByTimeAsync(3_000);

    await playback;
    expect(FakeAudio.instances[0].pause).toHaveBeenCalledOnce();
    vi.useRealTimers();
  });
});
