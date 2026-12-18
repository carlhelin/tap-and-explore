import type { CSSProperties } from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { playCardFlipSound } from "../audio";
import timberCardBack from "../media/images/timber-card-back.svg";
import timberCardUsed from "../media/images/timber-card-used.svg";
import type { DrawPool } from "../drawPool";
import {
  advanceDrawPool,
  createDrawPool,
  refillDrawPool,
} from "../drawPool";
import { shuffle } from "../random";
import type { TapItem } from "../types";
import { CarouselControls } from "./CarouselControls";
import { DetailCard } from "./DetailCard";
import { CAROUSEL_MOTION } from "./carouselMotion";

const MAX_SLOT_COUNT = 26;

interface SpinCardProps {
  items: TapItem[];
  random: () => number;
  item: TapItem | undefined;
  phase: "idle" | "open";
  collectionComplete: boolean;
  isPlaying: boolean;
  canCollect: boolean;
  onFlip: (item: TapItem) => void;
  onCollect: (item: TapItem) => void;
  onPlayWord: (item: TapItem) => void;
  onPlayIllustration: (item: TapItem) => void;
  onClose: () => void;
}

function ringSlotClassName(
  isFront: boolean,
  isOpen: boolean,
  offset: number,
  isExhausted: boolean,
  isResetting: boolean,
  isJustFlipped: boolean,
): string {
  return [
    "ring-slot",
    isFront && "ring-slot-front",
    Math.abs(offset) === 1 && "ring-slot-neighbor",
    Math.abs(offset) === 2 && "ring-slot-rear",
    Math.abs(offset) >= 10 && "ring-slot-backside",
    isFront && isOpen && "is-open",
    isExhausted && "is-exhausted",
    isResetting && "is-resetting",
    isJustFlipped && "is-just-flipped",
  ]
    .filter(Boolean)
    .join(" ");
}

export function SpinCard({
  items,
  random,
  item,
  phase,
  collectionComplete,
  isPlaying,
  canCollect,
  onFlip,
  onCollect,
  onPlayWord,
  onPlayIllustration,
  onClose,
}: SpinCardProps) {
  const [ringIndex, setRingIndex] = useState(0);
  const [drawPool, setDrawPool] = useState(() =>
    createDrawPool(items, MAX_SLOT_COUNT),
  );
  const [dragRotation, setDragRotation] = useState<number>();
  const [isSpinning, setIsSpinning] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [justFlippedSlot, setJustFlippedSlot] = useState<number>();
  const [replacementPhase, setReplacementPhase] = useState<
    "leaving" | "entering"
  >();
  const dragStart = useRef({ x: 0, rotation: 0 });
  const dragged = useRef(false);
  const pointerCaptured = useRef(false);
  const openedFromRing = useRef(false);
  const pendingReset = useRef<DrawPool | null>(null);
  const pendingFlipSlot = useRef<number | null>(null);
  const frontCardRef = useRef<HTMLButtonElement>(null);
  const carouselRef = useRef<HTMLDivElement>(null);
  const getFallbackFocus = useCallback(
    () => {
      if (!openedFromRing.current) return null;
      return frontCardRef.current?.disabled
        ? carouselRef.current
        : frontCardRef.current;
    },
    [],
  );
  const slotCount = drawPool.slots.length;
  const theta = 360 / slotCount;
  const settledRotation = -ringIndex * theta;
  const rotation = dragRotation ?? settledRotation;
  const displayIndex =
    dragRotation === undefined ? ringIndex : Math.round(-dragRotation / theta);
  const selectedIndex = ((displayIndex % slotCount) + slotCount) % slotCount;
  const isOpen = phase === "open";
  const choices = useMemo(() => {
    if (!item) return [];
    const distractors = shuffle(
      items.filter((candidate) => candidate.object_id !== item.object_id),
      random,
    ).slice(0, 2);
    while (distractors.length < 2) distractors.push(item);
    return shuffle([item, ...distractors], random);
  }, [item, items, random]);
  useEffect(() => {
    if (!isResetting || isOpen) return;
    const timeout = window.setTimeout(
      () => setIsResetting(false),
      CAROUSEL_MOTION.reset,
    );
    return () => window.clearTimeout(timeout);
  }, [isOpen, isResetting]);
  useEffect(() => {
    if (phase !== "idle") return;
    openedFromRing.current = false;
    if (pendingFlipSlot.current === null || pendingReset.current) return;
    const flipped = pendingFlipSlot.current;
    pendingFlipSlot.current = null;
    setJustFlippedSlot(flipped);
    playCardFlipSound();
    const timer = window.setTimeout(() => setJustFlippedSlot(undefined), 760);
    return () => window.clearTimeout(timer);
  }, [phase]);
  useEffect(() => {
    if (!replacementPhase) return;
    const timeout = window.setTimeout(() => {
      if (replacementPhase === "leaving") {
        setDrawPool((current) => advanceDrawPool(current));
        setRingIndex(0);
        setReplacementPhase("entering");
      } else {
        setReplacementPhase(undefined);
      }
    }, replacementPhase === "leaving"
      ? CAROUSEL_MOTION.leaveTotal
      : CAROUSEL_MOTION.enterTotal);
    return () => window.clearTimeout(timeout);
  }, [replacementPhase]);
  useEffect(() => {
    if (phase !== "idle" || !pendingReset.current || collectionComplete) return;
    setDrawPool(pendingReset.current);
    pendingReset.current = null;
    setRingIndex(0);
    setIsResetting(true);
  }, [collectionComplete, phase]);
  const moveRing = (event: React.PointerEvent<HTMLDivElement>) => {
    if (dragRotation === undefined) return;
    const delta = event.clientX - dragStart.current.x;
    dragged.current = dragged.current || Math.abs(delta) > 4;
    if (dragged.current && !pointerCaptured.current) {
      event.currentTarget.setPointerCapture(event.pointerId);
      pointerCaptured.current = true;
    }
    setDragRotation(dragStart.current.rotation + delta * theta * 0.02);
  };

  const finishDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    if (dragRotation === undefined) return;
    if (
      pointerCaptured.current &&
      event.currentTarget.hasPointerCapture?.(event.pointerId)
    ) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    pointerCaptured.current = false;
    const nextIndex = Math.round(-dragRotation / theta);
    setRingIndex(nextIndex);
    setDragRotation(undefined);
  };

  const startDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    if (isOpen || isSpinning || isResetting || replacementPhase) return;
    dragged.current = false;
    pointerCaptured.current = false;
    dragStart.current = { x: event.clientX, rotation: settledRotation };
    setDragRotation(settledRotation);
  };
  const availableSlots = drawPool.slots
    .map((_, index) => index)
    .filter((index) => !drawPool.exhaustedSlots.includes(index));
  const canSpin =
    !isOpen &&
    !isSpinning &&
    !isResetting &&
    !replacementPhase &&
    !collectionComplete &&
    availableSlots.length > 0;
  const canShowFreshCards =
    !isOpen &&
    !isSpinning &&
    !isResetting &&
    !replacementPhase &&
    drawPool.remaining.length > 0;

  const spin = () => {
    if (!canSpin) return;
    const randomValue = Math.min(1 - Number.EPSILON, Math.max(0, random()));
    const targetIndex =
      availableSlots[Math.floor(randomValue * availableSlots.length)];
    const currentIndex = ((ringIndex % slotCount) + slotCount) % slotCount;
    const forwardSlots = (targetIndex - currentIndex + slotCount) % slotCount;
    setIsSpinning(true);
    setRingIndex(ringIndex + slotCount * 2 + forwardSlots);
  };

  const showFreshCards = () => {
    if (!canShowFreshCards) return;
    setReplacementPhase("leaving");
  };

  return (
    <section
      className="spin-stage relative flex-1 text-center"
      style={{
        "--spin-duration": `${CAROUSEL_MOTION.spin}ms`,
        "--leave-duration": `${CAROUSEL_MOTION.leave}ms`,
        "--enter-duration": `${CAROUSEL_MOTION.enter}ms`,
        "--reset-duration": `${CAROUSEL_MOTION.reset}ms`,
      } as CSSProperties}
    >
      <div
        ref={carouselRef}
        className="card-scene"
        role="group"
        aria-label="Letter carousel"
        tabIndex={-1}
        onPointerDown={startDrag}
        onPointerMove={moveRing}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
      >
        <div
          className={`card-ring ${dragRotation === undefined ? "is-settled" : ""} ${isSpinning ? "is-spinning" : ""} ${
            replacementPhase ? `is-replacing-${replacementPhase}` : ""
          }`}
          style={{
            "--ring-rotation": `${rotation}deg`,
          } as CSSProperties}
          onTransitionEnd={(event) => {
            if (event.propertyName === "transform") setIsSpinning(false);
          }}
        >
          {drawPool.slots.map((playable, index) => {
            const isFront = index === selectedIndex;
            const isExhausted =
              collectionComplete || drawPool.exhaustedSlots.includes(index);
            const cardOffset =
              ((index - selectedIndex + slotCount / 2 + slotCount) %
                slotCount) -
              slotCount / 2;
            return (
              <button
                ref={isFront ? frontCardRef : undefined}
                key={`${playable.object_id}-${index}`}
                type="button"
                disabled={
                  !isFront ||
                  isOpen ||
                  replacementPhase !== undefined ||
                  isExhausted
                }
                onClick={() => {
                  if (dragged.current) return;
                  openedFromRing.current = true;
                  playCardFlipSound();
                  onFlip(playable);
                }}
                className={ringSlotClassName(
                  isFront,
                  isOpen,
                  cardOffset,
                  isExhausted,
                  isResetting && !isOpen,
                  justFlippedSlot === index && !isOpen,
                )}
                style={{
                  "--slot-angle": `${index * theta}deg`,
                  "--slot-index": index,
                } as CSSProperties}
                aria-label={
                  !isFront
                    ? undefined
                    : isOpen && item
                      ? `${item.character} card, revealed`
                      : isExhausted
                        ? `${playable.character} card, complete`
                        : "Open mystery card"
                }
                aria-hidden={!isFront || isOpen}
                tabIndex={
                  isFront && !isOpen && !replacementPhase && !isExhausted
                    ? 0
                    : -1
                }
              >
                <span className="flip-card-inner">
                  <span className="flip-card-face card-back">
                    <img
                      src={timberCardBack}
                      alt=""
                      aria-hidden="true"
                      className="card-back-art"
                      draggable={false}
                    />
                  </span>
                  <span className="flip-card-face card-used" aria-hidden="true">
                    <img
                      src={timberCardUsed}
                      alt=""
                      aria-hidden="true"
                      className="card-back-art"
                      draggable={false}
                    />
                    <span className="card-used-letter">
                      {playable.character}
                    </span>
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="carousel-footer">
        <span className="swipe-hint" aria-hidden="true">↔</span>

        <CarouselControls
          canSpin={canSpin}
          canShowFreshCards={canShowFreshCards}
          onSpin={spin}
          onShowFreshCards={showFreshCards}
        />

        <span className="sound-pulse mt-3 h-5 text-xl text-amber-200" aria-live="polite">
          {isPlaying ? "♪  ♫  ♪" : ""}
        </span>
      </div>

      {isOpen && item && (
        <DetailCard
          item={item}
          choices={choices}
          canCollect={canCollect}
          onClose={onClose}
          onCollect={() => {
            onCollect(item);
            const slotIndex = drawPool.slots.findIndex(
              (playable) => playable.object_id === item.object_id,
            );
            if (slotIndex < 0) return;
            const result = refillDrawPool(drawPool, slotIndex);
            if (result.completedCycle) {
              pendingFlipSlot.current = null;
              pendingReset.current = result.pool;
              setDrawPool({
                ...drawPool,
                exhaustedSlots: drawPool.slots.map((_, index) => index),
              });
            } else {
              pendingFlipSlot.current = slotIndex;
              setDrawPool(result.pool);
            }
          }}
          onPlayWord={onPlayWord}
          onPlayIllustration={onPlayIllustration}
          getFallbackFocus={getFallbackFocus}
        />
      )}
    </section>
  );
}
