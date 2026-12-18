import { useEffect, useRef, useState } from "react";
import { assetPath, illustrationAudioPath } from "../assetPath";
import type { TapItem } from "../types";

export type AudioSequencePlayer = (
  paths: string[],
  signal: AbortSignal,
  maxDurationMs?: number,
) => Promise<void>;

type DeckPhase = "idle" | "open";

interface UseTapAndExploreOptions {
  audioPlayer: AudioSequencePlayer;
}

export function useTapAndExplore({
  audioPlayer,
}: UseTapAndExploreOptions) {
  const [phase, setPhase] = useState<DeckPhase>("idle");
  const [selected, setSelected] = useState<TapItem>();
  const [canCollectSelected, setCanCollectSelected] = useState(false);
  const [collected, setCollected] = useState<Set<string>>(() => new Set());
  const [isPlaying, setIsPlaying] = useState(false);
  const playback = useRef<AbortController | undefined>(undefined);
  useEffect(
    () => () => {
      playback.current?.abort();
    },
    [],
  );

  const playPaths = (paths: string[], maxDurationMs?: number) => {
    playback.current?.abort();
    const controller = new AbortController();
    playback.current = controller;
    setIsPlaying(true);

    let playbackPromise: Promise<void>;
    try {
      const resolvedPaths = paths.map(assetPath);
      playbackPromise =
        maxDurationMs === undefined
          ? audioPlayer(resolvedPaths, controller.signal)
          : audioPlayer(resolvedPaths, controller.signal, maxDurationMs);
    } catch (error) {
      playbackPromise = Promise.reject(error);
    }

    void playbackPromise
      .catch((error: unknown) => {
        if (controller.signal.aborted && error instanceof DOMException) return;
        console.error("Could not play the Tap & Explore sequence.", error);
      })
      .finally(() => {
        if (playback.current === controller && !controller.signal.aborted) {
          setIsPlaying(false);
        }
      });
  };

  const reveal = (item: TapItem) => {
    setSelected(item);
    setPhase("open");
    playPaths([item.letter_audio, item.word_audio]);
  };

  const flip = (item: TapItem) => {
    setCanCollectSelected(true);
    reveal(item);
  };

  const reopen = (item: TapItem) => {
    if (!collected.has(item.object_id)) return;
    setCanCollectSelected(false);
    setSelected(item);
    setPhase("open");
    playPaths([item.word_audio]);
  };

  const close = () => {
    playback.current?.abort();
    setIsPlaying(false);
    setPhase("idle");
    setCanCollectSelected(false);
  };

  return {
    phase,
    selected,
    collected,
    canCollectSelected,
    isPlaying,
    flip,
    collect: (item: TapItem) =>
      setCollected((ids) =>
        ids.has(item.object_id) ? ids : new Set(ids).add(item.object_id),
      ),
    reopen,
    playLetter: (item: TapItem) => playPaths([item.letter_audio]),
    playWord: (item: TapItem) => playPaths([item.word_audio]),
    playIllustration: (item: TapItem) =>
      playPaths([illustrationAudioPath(item.word_audio)], 3_000),
    close,
  };
}
