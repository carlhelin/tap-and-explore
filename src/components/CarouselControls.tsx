interface CarouselControlsProps {
  canSpin: boolean;
  canShowFreshCards: boolean;
  onSpin: () => void;
  onShowFreshCards: () => void;
}

export function CarouselControls({
  canSpin,
  canShowFreshCards,
  onSpin,
  onShowFreshCards,
}: CarouselControlsProps) {
  return (
    <div className="carousel-controls" aria-label="Carousel controls">
      <button
        type="button"
        className="carousel-control carousel-spin"
        aria-label="Spin carousel"
        onClick={onSpin}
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
        onClick={onShowFreshCards}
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
  );
}
