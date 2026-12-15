import type { CSSProperties } from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { assetPath } from "../assetPath";
import { trapDialogFocus } from "../dialog";
import type { DrawPool } from "../drawPool";
import {
  advanceDrawPool,
  createDrawPool,
  refillDrawPool,
} from "../drawPool";
import type { TapItem } from "../types";

const MAX_SLOT_COUNT = 26;

interface SpinCardProps {
  items: TapItem[];
  random: () => number;
  item: TapItem | undefined;
  phase: "idle" | "open";
  collectionComplete: boolean;
  isPlaying: boolean;
  onFlip: (item: TapItem) => void;
  onPlayWord: (item: TapItem) => void;
  onPlayIllustration: (item: TapItem) => void;
  onClose: () => void;
}

function DetailCard({
  item,
  onClose,
  onPlayWord,
  onPlayIllustration,
  getFallbackFocus,
}: {
  item: TapItem;
  onClose: () => void;
  onPlayWord: (item: TapItem) => void;
  onPlayIllustration: (item: TapItem) => void;
  getFallbackFocus: () => HTMLElement | null;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);

  useEffect(() => {
    previousFocus.current =
      document.activeElement instanceof HTMLElement &&
      document.activeElement !== document.body
        ? document.activeElement
        : null;
    closeRef.current?.focus();
    return () => {
      const target = previousFocus.current?.isConnected
        ? previousFocus.current
        : getFallbackFocus();
      queueMicrotask(() => target?.focus());
    };
  }, [getFallbackFocus]);

  return createPortal(
    <div className="detail-card-backdrop" onClick={onClose}>
      <div
        ref={dialogRef}
        className="detail-card"
        aria-label={`${item.character} card, revealed`}
        aria-modal="true"
        role="dialog"
        tabIndex={-1}
        onClick={(event) => event.stopPropagation()}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.preventDefault();
            onClose();
            return;
          }
          if (dialogRef.current) trapDialogFocus(event, dialogRef.current);
        }}
      >
        <button
          ref={closeRef}
          type="button"
          className="detail-card-close"
          aria-label="Close card"
          onClick={onClose}
        >
          ×
        </button>
        <button
          type="button"
          aria-label={`Illustration of ${item.word.toLowerCase()}`}
          className="detail-illustration"
          style={{ backgroundImage: `url("${assetPath(item.image)}")` }}
          onClick={() => onPlayIllustration(item)}
        />
        <button
          type="button"
          className="detail-word"
          aria-label={`Play word ${item.word}`}
          onClick={() => onPlayWord(item)}
        >
          <strong>{item.word}</strong>
        </button>
      </div>
    </div>,
    document.body,
  );
}

function ringSlotClassName(
  isFront: boolean,
  isOpen: boolean,
  offset: number,
  isExhausted: boolean,
  isResetting: boolean,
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
  onFlip,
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
  const [replacementPhase, setReplacementPhase] = useState<
    "leaving" | "entering"
  >();
  const dragStart = useRef({ x: 0, rotation: 0 });
  const dragged = useRef(false);
  const pointerCaptured = useRef(false);
  const openedFromRing = useRef(false);
  const pendingReset = useRef<DrawPool | null>(null);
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
  useEffect(() => {
    if (!isResetting || isOpen) return;
    const timeout = window.setTimeout(() => setIsResetting(false), 1250);
    return () => window.clearTimeout(timeout);
  }, [isOpen, isResetting]);
  useEffect(() => {
    if (phase === "idle") openedFromRing.current = false;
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
    }, replacementPhase === "leaving" ? 1_400 : 1_500);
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
    if (isOpen || replacementPhase) return;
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
    !replacementPhase &&
    !collectionComplete &&
    availableSlots.length > 0;
  const canShowFreshCards =
    !isOpen &&
    !isResetting &&
    !replacementPhase &&
    drawPool.remaining.length > 0;

  const spin = () => {
    if (!canSpin) return;
    const randomValue = Math.min(
      0.999999999999,
      Math.max(0, random()),
    );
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
    <section className="spin-stage relative flex flex-1 flex-col items-center justify-center overflow-hidden rounded-[2rem] border-2 border-white/70 bg-gradient-to-br from-sky-100/90 via-white/80 to-violet-200/80 p-4 text-center shadow-2xl shadow-violet-950/15">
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
                  const result = refillDrawPool(drawPool, index);
                  if (result.completedCycle) {
                    pendingReset.current = result.pool;
                    setDrawPool({
                      ...drawPool,
                      exhaustedSlots: drawPool.slots.map(
                        (_, slotIndex) => slotIndex,
                      ),
                    });
                  } else {
                    setDrawPool(result.pool);
                  }
                  onFlip(playable);
                }}
                className={ringSlotClassName(
                  isFront,
                  isOpen,
                  cardOffset,
                  isExhausted,
                  isResetting && !isOpen,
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
                    <span className="card-star">✦</span>
                    <span className="text-4xl font-black">
                      {isExhausted ? "✓" : "?"}
                    </span>
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <span className="swipe-hint" aria-hidden="true">↔</span>

      <div className="carousel-controls" aria-label="Carousel controls">
        <button
          type="button"
          className="carousel-control carousel-spin"
          aria-label="Spin carousel"
          onClick={spin}
          disabled={!canSpin}
        >
          <svg viewBox="0 0 64 64" aria-hidden="true">
            <circle cx="32" cy="32" r="18" />
            <circle cx="32" cy="32" r="4" />
            <path d="M32 14v18M50 32H32M32 50V32M14 32h18" />
            <path d="M46 8a27 27 0 0 1 11 27" />
            <path d="m51 13-5-6-6 5" />
            <path d="M18 56A27 27 0 0 1 7 29" />
            <path d="m13 51 5 6 6-5" />
          </svg>
        </button>
        <button
          type="button"
          className="carousel-control carousel-fresh"
          aria-label="Fresh cards"
          onClick={showFreshCards}
          disabled={!canShowFreshCards}
        >
          <svg viewBox="0 0 64 64" aria-hidden="true">
            <rect x="9" y="14" width="25" height="34" rx="5" />
            <rect x="21" y="9" width="25" height="34" rx="5" />
            <path d="M38 47c7 0 13-4 15-10" />
            <path d="m47 35 7 1-1 7" />
          </svg>
        </button>
      </div>

      <span className="sound-pulse mt-3 h-5 text-xl text-violet-700" aria-live="polite">
        {isPlaying ? "♪  ♫  ♪" : ""}
      </span>

      {isOpen && item && (
        <DetailCard
          item={item}
          onClose={onClose}
          onPlayWord={onPlayWord}
          onPlayIllustration={onPlayIllustration}
          getFallbackFocus={getFallbackFocus}
        />
      )}
    </section>
  );
}
