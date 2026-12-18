import { useEffect, useMemo, useRef, useState } from "react";
import { playAudioSequence, playCollectionChime } from "./audio";
import { CollectionDock } from "./components/CollectionDock";
import { SpinCard } from "./components/SpinCard";
import englishContent from "./data/english.json";
import { buildDisplay, parseGameData } from "./data";
import type { AudioSequencePlayer } from "./hooks/useTapAndExplore";
import { useTapAndExplore } from "./hooks/useTapAndExplore";
import type { TapItem } from "./types";

interface AppProps {
  data?: unknown;
  random?: () => number;
  audioPlayer?: AudioSequencePlayer;
}

export default function App({
  data = englishContent,
  random = Math.random,
  audioPlayer = playAudioSequence,
}: AppProps) {
  const prepared = useMemo(() => {
    try {
      const parsed = parseGameData(data);
      return {
        language: parsed.language,
        objects: buildDisplay(parsed, random).objects,
      };
    } catch (error) {
      console.error("Could not prepare Tap & Explore content.", error);
    }
  }, [data, random]);

  if (!prepared) {
    return (
      <main className="flex min-h-dvh items-center justify-center p-6">
        <section
          className="max-w-md rounded-3xl bg-white p-8 text-center shadow-xl"
          role="alert"
        >
          <h1 className="text-3xl font-black text-slate-900">Game could not start</h1>
          <p className="mt-3 text-slate-600">The letters and words could not be loaded.</p>
        </section>
      </main>
    );
  }

  return (
    <TapAndExplore
      language={prepared.language}
      objects={prepared.objects}
      random={random}
      audioPlayer={audioPlayer}
    />
  );
}

interface TapAndExploreProps {
  language: string;
  objects: TapItem[];
  random: () => number;
  audioPlayer: AudioSequencePlayer;
}

function TapAndExplore({
  language,
  objects,
  random,
  audioPlayer,
}: TapAndExploreProps) {
  const [recentCollection, setRecentCollection] = useState<TapItem>();
  const feedbackTimer = useRef<number | undefined>(undefined);
  const pendingFeedback = useRef<TapItem | undefined>(undefined);
  const game = useTapAndExplore({
    audioPlayer,
  });

  const clearFeedbackTimer = () => {
    if (feedbackTimer.current !== undefined) {
      window.clearTimeout(feedbackTimer.current);
      feedbackTimer.current = undefined;
    }
  };

  useEffect(() => clearFeedbackTimer, []);

  return (
    <main
      className="mx-auto flex min-h-dvh w-full max-w-4xl flex-col gap-3 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-[max(0.75rem,env(safe-area-inset-top))]"
      lang={language}
    >
      <CollectionDock
        items={objects}
        collected={game.collected}
        recentCollection={recentCollection}
        onOpen={game.reopen}
        onPlayLetter={game.playLetter}
      />

      <SpinCard
        items={objects}
        random={random}
        item={game.selected}
        phase={game.phase}
        collectionComplete={game.collected.size === objects.length}
        isPlaying={game.isPlaying}
        canCollect={game.canCollectSelected}
        onFlip={game.flip}
        onCollect={(item) => {
          if (!game.canCollectSelected || game.collected.has(item.object_id)) return;
          setRecentCollection(undefined);
          game.collect(item);
          playCollectionChime();
          pendingFeedback.current = item;
        }}
        onPlayWord={game.playWord}
        onPlayIllustration={game.playIllustration}
        onClose={() => {
          game.close();
          const pendingItem = pendingFeedback.current;
          pendingFeedback.current = undefined;
          if (!pendingItem) return;
          clearFeedbackTimer();
          feedbackTimer.current = window.setTimeout(() => {
            setRecentCollection(pendingItem);
            feedbackTimer.current = window.setTimeout(
              () => setRecentCollection(undefined),
              1100,
            );
          }, 150);
        }}
      />
    </main>
  );
}
