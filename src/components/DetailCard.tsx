import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
} from "react";
import { createPortal } from "react-dom";
import { assetPath } from "../assetPath";
import { playWrongSelectionSound } from "../audio";
import { trapDialogFocus } from "../dialog";
import type { TapItem } from "../types";

interface DetailCardProps {
  item: TapItem;
  choices: TapItem[];
  canCollect: boolean;
  onClose: () => void;
  onCollect: () => void;
  onPlayWord: (item: TapItem) => void;
  onPlayIllustration: (item: TapItem) => void;
  getFallbackFocus: () => HTMLElement | null;
}

const TOP_PIECE_PATH =
  "M 12,0 H 88 Q 100,0 100,12 V 100 H 64 C 59,100 59,105 62,109 C 66,116 61,126 50,126 C 39,126 34,116 38,109 C 41,105 41,100 36,100 H 0 V 12 Q 0,0 12,0 Z";

const BOTTOM_PIECE_PATH =
  "M 0,0 H 36 C 41,0 41,5 38,9 C 34,16 39,26 50,26 C 61,26 66,16 62,9 C 59,5 59,0 64,0 H 100 V 88 Q 100,100 88,100 H 12 Q 0,100 0,88 Z";

interface RevealedCardContentProps {
  item: TapItem;
  onPlayWord: (item: TapItem) => void;
  onPlayIllustration: (item: TapItem) => void;
}

function RevealedCardContent({
  item,
  onPlayWord,
  onPlayIllustration,
}: RevealedCardContentProps) {
  return (
    <>
      <button
        type="button"
        className="detail-word"
        aria-label={`Play word ${item.word}`}
        onClick={() => onPlayWord(item)}
      >
        <strong>{item.word}</strong>
      </button>
      <button
        type="button"
        aria-label={`Illustration of ${item.word.toLowerCase()}`}
        className="detail-illustration"
        style={{ backgroundImage: `url("${assetPath(item.image)}")` }}
        onClick={() => onPlayIllustration(item)}
      />
    </>
  );
}

export function DetailCard({
  item,
  choices,
  canCollect,
  onClose,
  onCollect,
  onPlayWord,
  onPlayIllustration,
  getFallbackFocus,
}: DetailCardProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const wordPieceRef = useRef<HTMLDivElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const wrongTimerRef = useRef<number | undefined>(undefined);
  const dragStart = useRef({ x: 0, y: 0 });
  const dragMoved = useRef(false);
  const [drag, setDrag] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [choiceDrag, setChoiceDrag] = useState<{
    index: number;
    x: number;
    y: number;
  }>();
  const [isDraggingChoice, setIsDraggingChoice] = useState(false);
  const [activeChoice, setActiveChoice] = useState<number>();
  const [wordDropReady, setWordDropReady] = useState(false);
  const [wrongChoice, setWrongChoice] = useState<number>();
  const [matchedChoice, setMatchedChoice] = useState<number>();
  const [matchStage, setMatchStage] = useState<
    "idle" | "connected" | "morphing" | "card"
  >("idle");
  const [morphFrom, setMorphFrom] = useState({ x: 0, y: 0 });
  const isCollecting = matchStage !== "idle";

  useEffect(() => {
    previousFocus.current =
      document.activeElement instanceof HTMLElement &&
      document.activeElement !== document.body
        ? document.activeElement
        : null;
    dialogRef.current?.focus();

    return () => {
      if (wrongTimerRef.current !== undefined) {
        window.clearTimeout(wrongTimerRef.current);
      }
      const target = previousFocus.current?.isConnected
        ? previousFocus.current
        : getFallbackFocus();
      queueMicrotask(() => target?.focus());
    };
  }, [getFallbackFocus]);

  useEffect(() => {
    if (matchStage !== "connected") return;
    const timer = window.setTimeout(() => setMatchStage("morphing"), 460);
    return () => window.clearTimeout(timer);
  }, [matchStage]);

  useEffect(() => {
    if (matchStage !== "morphing") return;
    const timer = window.setTimeout(() => {
      setMatchStage("card");
      queueMicrotask(() => dialogRef.current?.focus());
    }, 520);
    return () => window.clearTimeout(timer);
  }, [matchStage]);

  const findChoiceTarget = (clientX: number, clientY: number): HTMLElement | undefined => {
    const underPointer = document
      .elementsFromPoint(clientX, clientY)
      .find(
        (element): element is HTMLElement =>
          element instanceof HTMLElement &&
          element.dataset.choiceIndex !== undefined,
      );
    if (underPointer) return underPointer;

    const pieceRect = wordPieceRef.current?.getBoundingClientRect();
    const dialog = dialogRef.current;
    if (!pieceRect || !dialog || pieceRect.width === 0) return undefined;

    const tabCenterX = pieceRect.left + pieceRect.width / 2;
    const tabCenterY = pieceRect.bottom + pieceRect.height * 0.13;
    let best: HTMLElement | undefined;
    let bestDistance = pieceRect.width * 0.72;

    for (const candidate of dialog.querySelectorAll<HTMLElement>("[data-choice-index]")) {
      const rect = candidate.getBoundingClientRect();
      if (rect.width === 0) continue;
      const socketX = rect.left + rect.width / 2;
      const socketY = rect.top + rect.height * 0.13;
      const distance = Math.hypot(tabCenterX - socketX, tabCenterY - socketY);
      const overlaps =
        tabCenterX >= rect.left - rect.width * 0.1 &&
        tabCenterX <= rect.right + rect.width * 0.1 &&
        tabCenterY >= rect.top - rect.height * 0.25 &&
        tabCenterY <= rect.bottom;
      if (overlaps && distance < bestDistance) {
        best = candidate;
        bestDistance = distance;
      }
    }
    return best;
  };

  const isOverWordPiece = (
    clientX: number,
    clientY: number,
    choiceElement: HTMLElement,
  ): boolean => {
    const wordPiece = wordPieceRef.current;
    if (!wordPiece) return false;

    const underPointer = document
      .elementsFromPoint(clientX, clientY)
      .some((element) => wordPiece.contains(element));
    if (underPointer) return true;

    const wordRect = wordPiece.getBoundingClientRect();
    const choiceRect = choiceElement.getBoundingClientRect();
    if (wordRect.width === 0 || choiceRect.width === 0) return false;

    const tabCenterX = wordRect.left + wordRect.width / 2;
    const tabCenterY = wordRect.bottom + wordRect.height * 0.13;
    const socketX = choiceRect.left + choiceRect.width / 2;
    const socketY = choiceRect.top + choiceRect.height * 0.13;
    const distance = Math.hypot(tabCenterX - socketX, tabCenterY - socketY);
    const overlaps =
      socketX >= wordRect.left - wordRect.width * 0.1 &&
      socketX <= wordRect.right + wordRect.width * 0.1 &&
      socketY >= wordRect.top &&
      socketY <= wordRect.bottom + wordRect.height * 0.35;
    return overlaps && distance < wordRect.width * 0.72;
  };

  const startDrag = (event: PointerEvent<HTMLDivElement>) => {
    if (!canCollect || isCollecting || isDraggingChoice) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragStart.current = { x: event.clientX, y: event.clientY };
    dragMoved.current = false;
    setIsDragging(true);
  };

  const moveDrag = (event: PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    const x = event.clientX - dragStart.current.x;
    const y = event.clientY - dragStart.current.y;
    dragMoved.current =
      dragMoved.current || Math.abs(x) > 5 || Math.abs(y) > 5;
    setDrag({ x, y });
    const target = findChoiceTarget(event.clientX, event.clientY);
    setActiveChoice(
      target ? Number(target.dataset.choiceIndex) : undefined,
    );
  };

  const finishDrag = (event: PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    setIsDragging(false);
    setActiveChoice(undefined);
    const target =
      event.type === "pointerup"
        ? findChoiceTarget(event.clientX, event.clientY)
        : undefined;
    if (target) {
      const choiceIndex = Number(target.dataset.choiceIndex);
      chooseIllustration(choiceIndex, target);
      return;
    }
    setDrag({ x: 0, y: 0 });
  };

  const startChoiceDrag = (
    index: number,
    event: PointerEvent<HTMLButtonElement>,
  ) => {
    if (!canCollect || isCollecting || isDragging) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragStart.current = { x: event.clientX, y: event.clientY };
    dragMoved.current = false;
    setIsDraggingChoice(true);
    setChoiceDrag({ index, x: 0, y: 0 });
  };

  const moveChoiceDrag = (
    index: number,
    event: PointerEvent<HTMLButtonElement>,
  ) => {
    if (!isDraggingChoice || choiceDrag?.index !== index) return;
    const x = event.clientX - dragStart.current.x;
    const y = event.clientY - dragStart.current.y;
    dragMoved.current =
      dragMoved.current || Math.abs(x) > 5 || Math.abs(y) > 5;
    setChoiceDrag({ index, x, y });
    setWordDropReady(
      isOverWordPiece(event.clientX, event.clientY, event.currentTarget),
    );
  };

  const finishChoiceDrag = (
    index: number,
    event: PointerEvent<HTMLButtonElement>,
  ) => {
    if (!isDraggingChoice || choiceDrag?.index !== index) return;
    setIsDraggingChoice(false);
    setWordDropReady(false);
    if (
      event.type === "pointerup" &&
      isOverWordPiece(event.clientX, event.clientY, event.currentTarget)
    ) {
      chooseIllustration(index, event.currentTarget, true);
      return;
    }
    setChoiceDrag(undefined);
  };

  const chooseIllustration = (
    choiceIndex: number,
    target: HTMLElement,
    fromChoiceDrag = false,
  ) => {
    if (choices[choiceIndex]?.object_id !== item.object_id) {
      playWrongSelectionSound();
      setWrongChoice(choiceIndex);
      setDrag({ x: 0, y: 0 });
      setChoiceDrag(undefined);
      if (wrongTimerRef.current !== undefined) {
        window.clearTimeout(wrongTimerRef.current);
      }
      wrongTimerRef.current = window.setTimeout(
        () => setWrongChoice(undefined),
        420,
      );
      return;
    }
    const bounds = target.getBoundingClientRect();
    const pieceBounds = wordPieceRef.current?.getBoundingClientRect();
    const dialogBounds = dialogRef.current?.getBoundingClientRect();

    if (fromChoiceDrag && pieceBounds) {
      const currentX = choiceDrag?.index === choiceIndex ? choiceDrag.x : 0;
      const currentY = choiceDrag?.index === choiceIndex ? choiceDrag.y : 0;
      const choiceOriginLeft = bounds.left - currentX;
      const choiceOriginTop = bounds.top - currentY;
      setChoiceDrag({
        index: choiceIndex,
        x:
          pieceBounds.left +
          pieceBounds.width / 2 -
          (choiceOriginLeft + bounds.width / 2),
        y: pieceBounds.bottom - choiceOriginTop,
      });
      if (dialogBounds && dialogBounds.width > 0) {
        const pairCenterX = pieceBounds.left + pieceBounds.width / 2;
        const pairCenterY = pieceBounds.bottom;
        const dialogCenterX = dialogBounds.left + dialogBounds.width / 2;
        const dialogCenterY = dialogBounds.top + dialogBounds.height / 2;
        setMorphFrom({
          x: pairCenterX - dialogCenterX,
          y: pairCenterY - dialogCenterY,
        });
      } else {
        setMorphFrom({ x: 0, y: 0 });
      }
    } else {
      const originLeft = (pieceBounds?.left ?? bounds.left) - drag.x;
      const originTop = (pieceBounds?.top ?? bounds.top) - drag.y;
      const pieceWidth = pieceBounds?.width ?? bounds.width;
      const pieceHeight = pieceBounds?.height ?? bounds.height;
      setDrag({
        x: bounds.left + bounds.width / 2 - (originLeft + pieceWidth / 2),
        y: bounds.top - pieceHeight - originTop,
      });
      if (dialogBounds && dialogBounds.width > 0) {
        const pairCenterX = bounds.left + bounds.width / 2;
        const pairCenterY = bounds.top;
        const dialogCenterX = dialogBounds.left + dialogBounds.width / 2;
        const dialogCenterY = dialogBounds.top + dialogBounds.height / 2;
        setMorphFrom({
          x: pairCenterX - dialogCenterX,
          y: pairCenterY - dialogCenterY,
        });
      } else {
        setMorphFrom({ x: 0, y: 0 });
      }
    }
    setMatchedChoice(choiceIndex);
    onCollect();
    setMatchStage("connected");
  };

  const showPuzzle = canCollect && matchStage !== "card";
  const showMatchedCard =
    canCollect && (matchStage === "morphing" || matchStage === "card");

  return createPortal(
    <div
      className="detail-card-backdrop"
      onClick={matchStage === "connected" || matchStage === "morphing" ? undefined : onClose}
    >
      <div
        ref={dialogRef}
        className={`detail-layout ${showPuzzle ? "is-matching" : ""}`}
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
        {!canCollect && (
          <div className="detail-card">
            <RevealedCardContent
              item={item}
              onPlayWord={onPlayWord}
              onPlayIllustration={onPlayIllustration}
            />
          </div>
        )}
        {showPuzzle && (
          <>
            <div
              ref={wordPieceRef}
              className={`detail-card ${isDragging ? "is-dragging" : ""} ${wordDropReady ? "is-drop-ready" : ""} ${isCollecting ? "is-collecting" : ""} ${matchStage === "morphing" ? "is-fading-out" : ""}`}
              style={{ "--drag-x": `${drag.x}px`, "--drag-y": `${drag.y}px` } as CSSProperties}
              onPointerDown={startDrag}
              onPointerMove={moveDrag}
              onPointerUp={finishDrag}
              onPointerCancel={finishDrag}
              onClickCapture={(event) => {
                if (dragMoved.current) {
                  event.preventDefault();
                  event.stopPropagation();
                  dragMoved.current = false;
                }
              }}
            >
              <svg
                className="puzzle-shape puzzle-shape-top"
                viewBox="0 0 100 126"
                aria-hidden="true"
              >
                <path d={TOP_PIECE_PATH} />
              </svg>
              <button
                type="button"
                className="detail-word"
                style={{ "--word-chars": item.word.length } as CSSProperties}
                aria-label={`Play word ${item.word}`}
                onClick={() => onPlayWord(item)}
              >
                <strong>{item.word}</strong>
              </button>
            </div>
            <div className="detail-choice-grid" aria-label="Illustration choices">
              {choices.map((choice, index) => {
                const isChoiceDragged =
                  isDraggingChoice && choiceDrag?.index === index;
                const offsetX =
                  choiceDrag?.index === index ? choiceDrag.x : 0;
                const offsetY =
                  choiceDrag?.index === index ? choiceDrag.y : 0;
                return (
                  <button
                    key={`${choice.object_id}-${index}`}
                    type="button"
                    className={`detail-choice ${
                      isChoiceDragged ? "is-dragging" : ""
                    } ${wrongChoice === index ? "is-wrong" : ""} ${
                      activeChoice === index ? "is-drop-ready" : ""
                    } ${matchedChoice === index ? "is-matched" : ""} ${
                      matchedChoice === index && matchStage === "morphing"
                        ? "is-fading-out"
                        : ""
                    } ${
                      matchedChoice !== undefined && matchedChoice !== index
                        ? "is-dimmed"
                        : ""
                    }`}
                    style={
                      {
                        "--choice-drag-x": `${offsetX}px`,
                        "--choice-drag-y": `${offsetY}px`,
                      } as CSSProperties
                    }
                    aria-label={`Illustration ${index + 1}: ${choice.word}`}
                    data-choice-index={index}
                    onPointerDown={(event) => startChoiceDrag(index, event)}
                    onPointerMove={(event) => moveChoiceDrag(index, event)}
                    onPointerUp={(event) => finishChoiceDrag(index, event)}
                    onPointerCancel={(event) => finishChoiceDrag(index, event)}
                    onClick={() => {
                      if (dragMoved.current) {
                        dragMoved.current = false;
                        return;
                      }
                      onPlayIllustration(choice);
                    }}
                    onKeyDown={(event) => {
                      if (event.key !== "Enter" && event.key !== " ") return;
                      event.preventDefault();
                      chooseIllustration(index, event.currentTarget);
                    }}
                  >
                    <svg
                      className="puzzle-shape puzzle-shape-bottom"
                      viewBox="0 0 100 100"
                      aria-hidden="true"
                    >
                      <path d={BOTTOM_PIECE_PATH} />
                    </svg>
                    <span
                      className="detail-choice-art"
                      aria-hidden="true"
                      style={{
                        backgroundImage: `url("${assetPath(choice.image)}")`,
                      }}
                    />
                  </button>
                );
              })}
            </div>
          </>
        )}
        {showMatchedCard && (
          <div
            className={`detail-matched-card ${
              matchStage === "morphing" ? "is-morphing" : ""
            }`}
            style={
              {
                "--morph-from-x": `${morphFrom.x}px`,
                "--morph-from-y": `${morphFrom.y}px`,
              } as CSSProperties
            }
            aria-label={`${item.word}, matched card`}
          >
            <RevealedCardContent
              item={item}
              onPlayWord={onPlayWord}
              onPlayIllustration={onPlayIllustration}
            />
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
