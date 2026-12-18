import {
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { assetPath } from "../assetPath";
import { trapDialogFocus } from "../dialog";
import rustPlateFigures from "../media/images/rust-plate-figures.svg";
import rustPlateLetters from "../media/images/rust-plate-letters.svg";
import type { TapItem } from "../types";

type CollectionKind = "letters" | "figures";

interface CollectionDockProps {
  items: TapItem[];
  collected: Set<string>;
  recentCollection?: TapItem;
  onOpen: (item: TapItem) => void;
  onPlayLetter: (item: TapItem) => void;
}

interface FigureCardProps {
  item: TapItem;
  collected: boolean;
  label: string;
  onOpen: (item: TapItem) => void;
}

function FigureCard({
  item,
  collected,
  label,
  onOpen,
}: FigureCardProps) {
  return (
    <button
      type="button"
      className={`collected-card collection-figure ${
        collected ? "is-collected" : "is-locked"
      }`}
      disabled={!collected}
      aria-label={collected ? label : `${item.word}, not collected`}
      onClick={() => onOpen(item)}
    >
      <span
        className="collected-illustration"
        style={{ backgroundImage: `url("${assetPath(item.image)}")` }}
        aria-hidden="true"
      />
    </button>
  );
}

export function CollectionDock({
  items,
  collected,
  recentCollection,
  onOpen,
  onPlayLetter,
}: CollectionDockProps) {
  const [activeKind, setActiveKind] = useState<CollectionKind>();
  const [selectedCharacter, setSelectedCharacter] = useState<string>();
  const panelRef = useRef<HTMLElement>(null);
  const detailRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const letterTriggerRef = useRef<HTMLButtonElement>(null);
  const figureTriggerRef = useRef<HTMLButtonElement>(null);
  const backRef = useRef<HTMLButtonElement>(null);
  const selectedLetterRef = useRef<HTMLButtonElement | null>(null);
  const { characters, itemsByCharacter, sortedItems } = useMemo(() => {
    const grouped = new Map<string, TapItem[]>();
    for (const item of items) {
      const character = item.character.toUpperCase();
      const group = grouped.get(character);
      if (group) group.push(item);
      else grouped.set(character, [item]);
    }

    return {
      characters: [...grouped.keys()].sort((left, right) =>
        left.localeCompare(right),
      ),
      itemsByCharacter: grouped,
      sortedItems: items.toSorted(
        (left, right) =>
          left.character.localeCompare(right.character) ||
          left.word.localeCompare(right.word),
      ),
    };
  }, [items]);
  const collectedCharacters = useMemo(
    () =>
      new Set(
        items
          .filter((item) => collected.has(item.object_id))
          .map((item) => item.character.toUpperCase()),
      ),
    [collected, items],
  );
  const letterProgress = `${collectedCharacters.size}/${characters.length}`;
  const figureProgress = `${collected.size}/${items.length}`;
  const selectedItems = selectedCharacter
    ? (itemsByCharacter.get(selectedCharacter) ?? [])
    : [];
  const newLetter =
    recentCollection !== undefined &&
    collected.has(recentCollection.object_id) &&
    items.filter(
      (item) =>
        collected.has(item.object_id) &&
        item.character === recentCollection.character,
    ).length === 1;

  useEffect(() => {
    closeRef.current?.focus();
  }, [activeKind]);

  useEffect(() => {
    if (selectedCharacter) backRef.current?.focus();
  }, [selectedCharacter]);

  const closeCollection = () => {
    const trigger =
      activeKind === "letters"
        ? letterTriggerRef.current
        : figureTriggerRef.current;
    setActiveKind(undefined);
    setSelectedCharacter(undefined);
    trigger?.focus();
  };
  const closeLetter = () => {
    setSelectedCharacter(undefined);
    selectedLetterRef.current?.focus();
  };
  const toggleKind = (kind: CollectionKind) => {
    if (activeKind === kind) {
      closeCollection();
      return;
    }
    setActiveKind(kind);
    setSelectedCharacter(undefined);
  };

  return (
    <div className="collection-dock">
      <div className="collection-actions">
        <button
          ref={letterTriggerRef}
          type="button"
          aria-label="Open letter collection"
          aria-pressed={activeKind === "letters"}
          onClick={() => toggleKind("letters")}
          className="collection-button collection-letters"
        >
          <img
            src={rustPlateLetters}
            alt=""
            aria-hidden="true"
            className="collection-plaque-art"
            draggable={false}
          />
          <span className="collection-button-icon" aria-hidden="true">
            ABC
          </span>
          <span className="collection-button-copy">
            <span className="collection-button-label" aria-hidden="true">
              Letters
            </span>
            <span className="collection-count">{letterProgress}</span>
            {newLetter && (
              <span
                key={`letter-${recentCollection.object_id}`}
                className="collection-plus-one"
                aria-hidden="true"
              >
                +1
              </span>
            )}
          </span>
        </button>
        <button
          ref={figureTriggerRef}
          type="button"
          aria-label="Open figure collection"
          aria-pressed={activeKind === "figures"}
          onClick={() => toggleKind("figures")}
          className="collection-button collection-figures"
        >
          <img
            src={rustPlateFigures}
            alt=""
            aria-hidden="true"
            className="collection-plaque-art"
            draggable={false}
          />
          <span className="collection-button-icon" aria-hidden="true">
            <svg viewBox="0 0 48 48">
              <circle cx="15" cy="15" r="9" fill="currentColor" />
              <rect
                x="26"
                y="7"
                width="15"
                height="15"
                rx="3"
                fill="currentColor"
              />
              <path d="m24 25 11 19H13Z" fill="currentColor" />
            </svg>
          </span>
          <span className="collection-button-copy">
            <span className="collection-button-label" aria-hidden="true">
              Figures
            </span>
            <span className="collection-count">{figureProgress}</span>
            {recentCollection && (
              <span
                key={`figure-${recentCollection.object_id}`}
                className="collection-plus-one"
                aria-hidden="true"
              >
                +1
              </span>
            )}
          </span>
        </button>
      </div>

      {activeKind && (
        <div
          className="collection-overlay"
          role="presentation"
          onClick={(event) => {
            if (event.target === event.currentTarget) closeCollection();
          }}
        >
          <section
            ref={panelRef}
            className={`collection-panel collection-panel-${activeKind}`}
            aria-label={
              activeKind === "letters"
                ? "Collected letters"
                : "Collected figures"
            }
            role="dialog"
            aria-modal="true"
            tabIndex={-1}
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                event.preventDefault();
                if (selectedCharacter) closeLetter();
                else closeCollection();
                return;
              }
              const container = selectedCharacter
                ? detailRef.current
                : panelRef.current;
              if (container) trapDialogFocus(event, container);
            }}
          >
            <header className="collection-header">
              <div>
                <h2>
                  {activeKind === "letters"
                    ? "Letter collection"
                    : "Figure collection"}
                </h2>
                <p>
                  {activeKind === "letters"
                    ? `${letterProgress} letters found`
                    : `${figureProgress} figures found`}
                </p>
              </div>
              <button
                ref={closeRef}
                type="button"
                className="collection-close"
                aria-label="Close collection"
                onClick={closeCollection}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M6 6l12 12M18 6 6 18" />
                </svg>
              </button>
            </header>

            <div className={`collection-items collection-items-${activeKind}`}>
              {activeKind === "letters"
                ? characters.map((character) => {
                    const isCollected = collectedCharacters.has(character);
                    return (
                      <button
                        type="button"
                        key={character}
                        className={`collected-card ${
                          isCollected ? "is-collected" : "is-locked"
                        }`}
                        disabled={!isCollected}
                        aria-label={
                          isCollected
                            ? `Open ${character} figures`
                            : `${character}, not collected`
                        }
                        onClick={(event) => {
                          selectedLetterRef.current = event.currentTarget;
                          setSelectedCharacter(character);
                          const item = itemsByCharacter.get(character)?.[0];
                          if (item) onPlayLetter(item);
                        }}
                      >
                        <span>{character}</span>
                      </button>
                    );
                  })
                : sortedItems.map((item) => (
                    <FigureCard
                      key={item.object_id}
                      item={item}
                      collected={collected.has(item.object_id)}
                      label={`Open collected figure ${item.word}`}
                      onOpen={onOpen}
                    />
                  ))}
            </div>

            {selectedCharacter && (
              <div
                ref={detailRef}
                className="letter-detail-overlay"
                role="dialog"
                aria-modal="true"
                aria-label={`${selectedCharacter} figures`}
                tabIndex={-1}
              >
                <div className="letter-detail-header">
                  <button
                    ref={backRef}
                    type="button"
                    className="letter-detail-back"
                    onClick={closeLetter}
                    aria-label="Back to letters"
                  >
                    <span aria-hidden="true">←</span>
                    <span>All letters</span>
                  </button>
                  <button
                    type="button"
                    className="letter-detail-sound"
                    aria-label={`Play letter ${selectedCharacter}`}
                    onClick={() => {
                      const item = selectedItems[0];
                      if (item) onPlayLetter(item);
                    }}
                  >
                    {selectedCharacter}
                  </button>
                </div>
                <div className="letter-detail-items">
                  {selectedItems.map((item) => (
                    <FigureCard
                      key={item.object_id}
                      item={item}
                      collected={collected.has(item.object_id)}
                      label={`Open collected ${item.character}, ${item.word}`}
                      onOpen={onOpen}
                    />
                  ))}
                </div>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
