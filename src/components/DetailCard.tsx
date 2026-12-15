import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { assetPath } from "../assetPath";
import { trapDialogFocus } from "../dialog";
import type { TapItem } from "../types";

interface DetailCardProps {
  item: TapItem;
  onClose: () => void;
  onPlayWord: (item: TapItem) => void;
  onPlayIllustration: (item: TapItem) => void;
  getFallbackFocus: () => HTMLElement | null;
}

export function DetailCard({
  item,
  onClose,
  onPlayWord,
  onPlayIllustration,
  getFallbackFocus,
}: DetailCardProps) {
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
