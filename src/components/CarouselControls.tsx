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
        <svg
          viewBox="0 0 64 64"
          className="carousel-icon-relief"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="brass-relief" x1="0" y1="0" x2="0.4" y2="1">
              <stop offset="0%" stopColor="#fff4cf" />
              <stop offset="48%" stopColor="#dfb067" />
              <stop offset="100%" stopColor="#8b551e" />
            </linearGradient>
          </defs>
          {/* Upper counterclockwise arc + solid arrowhead */}
          <path
            d="M49.5 28A18 18 0 0 0 18.8 19.6l-3.6-3.6-1.8 13.8 13.8-1.8-3.6-3.6A11.5 11.5 0 0 1 43 28Z"
            fill="url(#brass-relief)"
            stroke="#3a1e08"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {/* Lower counterclockwise arc + solid arrowhead */}
          <path
            d="M14.5 36A18 18 0 0 0 45.2 44.4l3.6 3.6 1.8-13.8-13.8 1.8 3.6 3.6A11.5 11.5 0 0 1 21 36Z"
            fill="url(#brass-relief)"
            stroke="#3a1e08"
            strokeWidth="2"
            strokeLinejoin="round"
          />
        </svg>
      </button>
      <button
        type="button"
        className="carousel-control carousel-fresh"
        aria-label="Fresh cards"
        onClick={onShowFreshCards}
        disabled={!canShowFreshCards}
      >
        <svg
          viewBox="0 0 64 64"
          className="carousel-icon-relief"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="steel-back" x1="0" y1="0" x2="0.4" y2="1">
              <stop offset="0%" stopColor="#cfd7e0" />
              <stop offset="52%" stopColor="#8b95a0" />
              <stop offset="100%" stopColor="#4f5862" />
            </linearGradient>
            <linearGradient id="steel-front" x1="0" y1="0" x2="0.35" y2="1">
              <stop offset="0%" stopColor="#f4f8fc" />
              <stop offset="48%" stopColor="#c0cad4" />
              <stop offset="100%" stopColor="#6f7a85" />
            </linearGradient>
            <linearGradient id="gleam-brass" x1="0" y1="0" x2="0.5" y2="1">
              <stop offset="0%" stopColor="#fff7d6" />
              <stop offset="50%" stopColor="#e5b468" />
              <stop offset="100%" stopColor="#9a5e22" />
            </linearGradient>
          </defs>
          {/* Left fanned card */}
          <rect
            x="16"
            y="18"
            width="20"
            height="30"
            rx="3.5"
            transform="rotate(-18 26 44)"
            fill="url(#steel-back)"
            stroke="#1f252b"
            strokeWidth="2"
          />
          {/* Right fanned card */}
          <rect
            x="28"
            y="18"
            width="20"
            height="30"
            rx="3.5"
            transform="rotate(18 38 44)"
            fill="url(#steel-back)"
            stroke="#1f252b"
            strokeWidth="2"
          />
          {/* Center front card */}
          <rect
            x="22"
            y="16"
            width="20"
            height="31"
            rx="3.5"
            fill="url(#steel-front)"
            stroke="#1b2026"
            strokeWidth="2.2"
          />
          <rect
            x="25.5"
            y="19.5"
            width="13"
            height="24"
            rx="1.5"
            fill="none"
            stroke="#4c555f"
            strokeOpacity="0.65"
            strokeWidth="1.4"
          />
          {/* 4-point burnished brass gleam */}
          <path
            d="M50 7l2.2 6.8L59 16l-6.8 2.2L50 25l-2.2-6.8L41 16l6.8-2.2Z"
            fill="url(#gleam-brass)"
            stroke="#3a1e08"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
        </svg>
      </button>
    </div>
  );
}
