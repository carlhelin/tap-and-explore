import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import App from "./App";
import { assetPath } from "./assetPath";
import englishContent from "./data/english.json";

function pendingPlayer() {
  return vi.fn((_paths: string[], _signal: AbortSignal) => new Promise<void>(() => {}));
}

function orderedContent() {
  const content = structuredClone(englishContent);
  content.display.ordering = "left-to-right";
  return content;
}

async function dropOntoCorrectIllustration() {
  const dialog = screen.getByRole("dialog", { name: / card, revealed/ });
  const card = dialog.querySelector<HTMLElement>(".detail-card")!;
  const target = screen.getAllByRole("button", {
    name: /Illustration \d+: AIRPLANE/,
  })[0];
  Object.defineProperty(document, "elementsFromPoint", {
    configurable: true,
    value: vi.fn(() => [target]),
  });
  fireEvent.pointerDown(card, { pointerId: 1, clientX: 40, clientY: 40 });
  fireEvent.pointerMove(card, { pointerId: 1, clientX: 40, clientY: 160 });
  fireEvent.pointerUp(card, { pointerId: 1, clientX: 0, clientY: 0 });
  await screen.findByLabelText(/, matched card$/);
  fireEvent.keyDown(dialog, { key: "Escape" });
  await waitFor(() =>
    expect(
      screen.queryByRole("dialog", { name: / card, revealed/ }),
    ).not.toBeInTheDocument(),
  );
  Reflect.deleteProperty(document, "elementsFromPoint");
}

describe("Tap & Explore", () => {
  it("keeps a completed pack gray when every figure is collected", async () => {
    const content = orderedContent();
    content.objects = content.objects.slice(0, 1);
    content.display.array = content.display.array.slice(0, 1);
    render(<App data={content} random={() => 1} audioPlayer={pendingPlayer()} />);

    fireEvent.click(screen.getByRole("button", { name: "Open mystery card" }));
    await dropOntoCorrectIllustration();

    const card = screen.getByRole("button", { name: "A card, complete" });
    expect(card).toBeDisabled();
    expect(card).toHaveClass("is-exhausted");
  });

  it("opens the centered letter and collects it", async () => {
    const audioPlayer = pendingPlayer();
    render(<App data={orderedContent()} random={() => 1} audioPlayer={audioPlayer} />);

    fireEvent.click(screen.getByRole("button", { name: "Open mystery card" }));

    expect(
      screen.getByText("AIRPLANE", { selector: "strong" }),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText("Collection chest")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Illustration choices").children).toHaveLength(3);
    expect(
      screen.getByRole("dialog", { name: "A card, revealed" }),
    ).toBeInTheDocument();
    expect(document.querySelector(".collection-plus-one")).not.toBeInTheDocument();
    const illustration = screen.getByRole("button", {
      name: /Illustration \d+: AIRPLANE/,
    });
    expect(
      illustration.querySelector<HTMLElement>(".detail-choice-art")?.style
        .backgroundImage,
    ).toContain("/src/media/images/words/airplane.svg");
    expect(screen.getByLabelText("Open letter collection")).toBeInTheDocument();
    expect(screen.getByLabelText("Open figure collection")).toBeInTheDocument();
    expect(audioPlayer).toHaveBeenCalledWith(
      [
        assetPath("./media/audio/letters/A.mp3"),
        assetPath("./media/audio/words/airplane.mp3"),
      ],
      expect.any(AbortSignal),
    );
    fireEvent.click(screen.getByRole("button", { name: "Play word AIRPLANE" }));
    expect(audioPlayer).toHaveBeenLastCalledWith(
      [assetPath("./media/audio/words/airplane.mp3")],
      expect.any(AbortSignal),
    );
    fireEvent.click(
      screen.getByRole("button", { name: /Illustration \d+: AIRPLANE/ }),
    );
    expect(audioPlayer).toHaveBeenLastCalledWith(
      [assetPath("./media/audio/illustrations/airplane.mp3")],
      expect.any(AbortSignal),
      3_000,
    );

    await dropOntoCorrectIllustration();
    await waitFor(() =>
      expect(document.querySelectorAll(".collection-plus-one")).toHaveLength(2),
    );
    expect(
      screen.queryByText("AIRPLANE", { selector: "strong" }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "A card, complete" }))
      .toHaveClass("is-exhausted");
  });

  it("collects when dragging the matching bottom piece onto the top word piece", async () => {
    render(
      <App
        data={orderedContent()}
        random={() => 1}
        audioPlayer={pendingPlayer()}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Open mystery card" }));
    const dialog = screen.getByRole("dialog", { name: / card, revealed/ });
    const wordPiece = dialog.querySelector<HTMLElement>(".detail-card")!;
    const choice = screen.getByRole("button", {
      name: /Illustration \d+: AIRPLANE/,
    });
    Object.defineProperty(document, "elementsFromPoint", {
      configurable: true,
      value: vi.fn(() => [wordPiece]),
    });
    try {
      fireEvent.pointerDown(choice, { pointerId: 2, clientX: 40, clientY: 160 });
      fireEvent.pointerMove(choice, { pointerId: 2, clientX: 40, clientY: 40 });
      fireEvent.pointerUp(choice, { pointerId: 2, clientX: 40, clientY: 40 });
      await screen.findByLabelText("AIRPLANE, matched card");
    } finally {
      Reflect.deleteProperty(document, "elementsFromPoint");
    }
  });

  it("slides the carousel and opens the chosen letter", () => {
    const audioPlayer = pendingPlayer();
    render(<App data={orderedContent()} random={() => 1} audioPlayer={audioPlayer} />);
    const carousel = screen.getByRole("group", { name: "Letter carousel" });

    fireEvent.pointerDown(carousel, { clientX: 100, pointerId: 1 });
    fireEvent.pointerMove(carousel, { clientX: 67, pointerId: 1 });
    fireEvent.pointerUp(carousel, { clientX: 67, pointerId: 1 });
    const card = screen.getByRole("button", { name: "Open mystery card" });
    fireEvent.pointerDown(card, { clientX: 67, pointerId: 2 });
    fireEvent.pointerUp(card, { clientX: 67, pointerId: 2 });
    fireEvent.click(card);

    expect(screen.getByText("BALL", { selector: "strong" })).toBeInTheDocument();
  });

  it("spins to an unopened card", () => {
    render(
      <App
        data={orderedContent()}
        random={() => 0.95}
        audioPlayer={pendingPlayer()}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Spin carousel" }));
    fireEvent.click(screen.getByRole("button", { name: "Open mystery card" }));

    expect(screen.getByText("YACHT", { selector: "strong" })).toBeInTheDocument();
  });

  it("switches to the next batch without losing skipped cards", async () => {
    vi.useFakeTimers();
    try {
      render(
        <App
          data={orderedContent()}
          random={() => 0}
          audioPlayer={pendingPlayer()}
        />,
      );

      fireEvent.click(screen.getByRole("button", { name: "Fresh cards" }));
      await act(() => vi.advanceTimersByTimeAsync(1_400));
      await act(() => vi.advanceTimersByTimeAsync(1_500));
      fireEvent.click(screen.getByRole("button", { name: "Open mystery card" }));

      expect(screen.getByText("ANT", { selector: "strong" })).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it("settles a carousel drag when the pointer interaction is canceled", () => {
    const content = orderedContent();
    content.objects = content.objects.slice(0, 2);
    content.display.array = content.display.array.slice(0, 2);
    render(<App data={content} random={() => 1} audioPlayer={pendingPlayer()} />);
    const carousel = screen.getByRole("group", { name: "Letter carousel" });

    fireEvent.pointerDown(carousel, { clientX: 100, pointerId: 1 });
    fireEvent.pointerMove(carousel, { clientX: 0, pointerId: 1 });
    fireEvent.pointerCancel(carousel, { clientX: 0, pointerId: 1 });

    expect(
      screen.getByRole("button", { name: "Open mystery card" }),
    ).toBeEnabled();
  });

  it("keeps a card selectable after rotating a smaller deck", () => {
    const content = orderedContent();
    content.objects = content.objects.slice(0, 2);
    content.display.array = content.display.array.slice(0, 2);
    render(<App data={content} random={() => 1} audioPlayer={pendingPlayer()} />);
    const carousel = screen.getByRole("group", { name: "Letter carousel" });

    fireEvent.pointerDown(carousel, { clientX: 100, pointerId: 1 });
    fireEvent.pointerMove(carousel, { clientX: 0, pointerId: 1 });
    fireEvent.pointerUp(carousel, { clientX: 0, pointerId: 1 });

    expect(
      screen.getByRole("button", { name: "Open mystery card" }),
    ).toBeInTheDocument();
  });

  it("supports keyboard close and focus restoration for the revealed card", async () => {
    render(
      <App data={orderedContent()} random={() => 1} audioPlayer={pendingPlayer()} />,
    );
    const mysteryCard = screen.getByRole("button", {
      name: "Open mystery card",
    });

    fireEvent.click(mysteryCard);
    const dialog = screen.getByRole("dialog", { name: "A card, revealed" });
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(dialog).toHaveFocus();
    fireEvent.keyDown(dialog, {
      key: "Escape",
    });

    expect(dialog).not.toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Open mystery card" })).toHaveFocus(),
    );
  });

  it("keeps opened cards gray and requires rotation to continue", async () => {
    const content = orderedContent();
    content.objects = content.objects.slice(0, 27);
    content.display.array = content.display.array.slice(0, 27);
    render(<App data={content} random={() => 1} audioPlayer={pendingPlayer()} />);

    fireEvent.click(screen.getByRole("button", { name: "Open mystery card" }));
    await dropOntoCorrectIllustration();
    expect(screen.getByRole("button", { name: "A card, complete" }))
      .toBeDisabled();

    const carousel = screen.getByRole("group", { name: "Letter carousel" });
    fireEvent.pointerDown(carousel, { clientX: 100, pointerId: 3 });
    fireEvent.pointerMove(carousel, { clientX: 67, pointerId: 3 });
    fireEvent.pointerUp(carousel, { clientX: 67, pointerId: 3 });

    expect(
      screen.getByRole("button", { name: "Open mystery card" }),
    ).toBeEnabled();
  });

  it("reopens a collected card and restarts its audio", async () => {
    const audioPlayer = pendingPlayer();
    render(<App data={orderedContent()} random={() => 1} audioPlayer={audioPlayer} />);

    fireEvent.click(screen.getByRole("button", { name: "Open mystery card" }));
    const firstSignal = audioPlayer.mock.calls[0][1];
    await dropOntoCorrectIllustration();
    fireEvent.click(screen.getByRole("button", { name: "Open letter collection" }));
    expect(screen.getByLabelText("Collected letters")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Open collected A, AIRPLANE" }),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Open A figures" }));
    expect(screen.getByRole("dialog", { name: "A figures" })).toBeInTheDocument();
    expect(audioPlayer).toHaveBeenCalledWith(
      [assetPath("./media/audio/letters/A.mp3")],
      expect.any(AbortSignal),
    );
    expect(
      screen.getByRole("button", { name: "Open collected A, AIRPLANE" }),
    ).toBeEnabled();
    fireEvent.click(screen.getByRole("button", { name: "Play letter A" }));
    expect(audioPlayer).toHaveBeenCalledWith(
      [assetPath("./media/audio/letters/A.mp3")],
      expect.any(AbortSignal),
    );
    expect(
      screen.getByRole("button", { name: "ANT, not collected" }),
    ).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "APPLE, not collected" }),
    ).toBeDisabled();
    fireEvent.click(
      screen.getByRole("button", {
        name: "Open collected A, AIRPLANE",
      }),
    );

    expect(firstSignal.aborted).toBe(true);
    expect(audioPlayer).toHaveBeenCalledTimes(4);
    expect(audioPlayer).toHaveBeenLastCalledWith(
      [assetPath("./media/audio/words/airplane.mp3")],
      expect.any(AbortSignal),
    );
    expect(screen.getByRole("dialog", { name: "A card, revealed" })).toBeInTheDocument();
    expect(screen.queryByLabelText("Collection chest")).not.toBeInTheDocument();
    expect(screen.getByRole("dialog", { name: "Collected letters" })).toBeInTheDocument();
    expect(screen.getByRole("dialog", { name: "A figures" })).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("dialog", { name: "A card, revealed" }).parentElement!,
    );
    expect(
      screen.queryByRole("dialog", { name: "A card, revealed" }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("dialog", { name: "Collected letters" })).toBeInTheDocument();
    expect(screen.getByRole("dialog", { name: "A figures" })).toBeInTheDocument();
  });

  it("shows locked alphabet cards and alphabetically sorted figures", () => {
    const content = orderedContent();
    content.display.array.reverse();
    render(<App data={content} random={() => 1} audioPlayer={pendingPlayer()} />);

    fireEvent.click(screen.getByRole("button", { name: "Open letter collection" }));
    let collection = screen.getByRole("dialog", { name: "Collected letters" });
    expect(
      within(collection)
        .getAllByRole("button")
        .filter((button) => button.getAttribute("aria-label") !== "Close collection"),
    ).toHaveLength(26);
    expect(
      within(collection).getByRole("button", { name: "A, not collected" }),
    ).toBeDisabled();
    expect(
      within(collection).getByRole("button", { name: "Z, not collected" }),
    ).toBeDisabled();
    expect(within(collection).getByText("0/26 letters found")).toBeInTheDocument();

    fireEvent.click(
      within(collection).getByRole("button", { name: "Close collection" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Open figure collection" }));
    collection = screen.getByRole("dialog", { name: "Collected figures" });

    const figureLabels = within(collection)
      .getAllByRole("button")
      .filter((button) => button.getAttribute("aria-label") !== "Close collection")
      .map((button) => button.getAttribute("aria-label") ?? "");
    expect(figureLabels).toHaveLength(78);
    expect(figureLabels.slice(0, 3)).toEqual([
      "AIRPLANE, not collected",
      "ANT, not collected",
      "APPLE, not collected",
    ]);
    expect(figureLabels.at(-1)).toBe("ZIPPER, not collected");
    expect(within(collection).queryByText("AIRPLANE")).not.toBeInTheDocument();
    const airplane = within(collection).getByLabelText(
      "AIRPLANE, not collected",
    );
    expect(
      (airplane.querySelector(".collected-illustration") as HTMLElement).style
        .backgroundImage,
    ).toContain("/src/media/images/words/airplane.svg");
    expect(within(collection).getByText("0/78 figures found")).toBeInTheDocument();
  });

  it("moves and restores focus while navigating collections", () => {
    render(
      <App data={orderedContent()} random={() => 1} audioPlayer={pendingPlayer()} />,
    );
    const trigger = screen.getByRole("button", {
      name: "Open letter collection",
    });
    fireEvent.click(trigger);

    const close = screen.getByRole("button", { name: "Close collection" });
    expect(close).toHaveFocus();
    fireEvent.keyDown(close, { key: "Escape" });
    expect(trigger).toHaveFocus();
    expect(
      screen.queryByRole("dialog", { name: "Collected letters" }),
    ).not.toBeInTheDocument();
  });

  it("counts letters once and figures individually", async () => {
    const content = orderedContent();
    content.objects.push(
      {
        ...content.objects[0],
        object_id: "letter-a-extra",
        word: "ALPACA",
      },
    );
    content.display.array.push("letter-a-extra");
    render(<App data={content} random={() => 1} audioPlayer={pendingPlayer()} />);

    fireEvent.click(screen.getByRole("button", { name: "Open mystery card" }));
    await dropOntoCorrectIllustration();
    fireEvent.click(screen.getByRole("button", { name: "Open letter collection" }));
    const collection = screen.getByRole("dialog", { name: "Collected letters" });

    expect(within(collection).getByText("1/26 letters found")).toBeInTheDocument();
    fireEvent.click(
      within(collection).getByRole("button", { name: "Close collection" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Open figure collection" }));
    const figureCollection = screen.getByRole("dialog", {
      name: "Collected figures",
    });
    expect(
      within(figureCollection).getByText("1/79 figures found"),
    ).toBeInTheDocument();
    expect(
      within(figureCollection).queryByText("AIRPLANE"),
    ).not.toBeInTheDocument();
    expect(within(figureCollection).queryByText("ANT")).not.toBeInTheDocument();
  });

  it("derives collection progress from the available content", () => {
    const content = orderedContent();
    content.objects = content.objects.slice(0, 1);
    content.display.array = content.display.array.slice(0, 1);
    render(<App data={content} random={() => 1} audioPlayer={pendingPlayer()} />);

    fireEvent.click(screen.getByRole("button", { name: "Open letter collection" }));
    const collection = screen.getByRole("dialog", { name: "Collected letters" });

    expect(within(collection).getByText("0/1 letters found")).toBeInTheDocument();
    expect(
      within(collection)
        .getAllByRole("button")
        .filter((button) => button.getAttribute("aria-label") !== "Close collection"),
    ).toHaveLength(1);
  });

  it("shows only the illustrations that a letter contains", async () => {
    const content = orderedContent();
    content.objects = content.objects.slice(0, 2);
    content.display.array = content.display.array.slice(0, 2);
    render(<App data={content} random={() => 1} audioPlayer={pendingPlayer()} />);

    fireEvent.click(screen.getByRole("button", { name: "Open mystery card" }));
    await dropOntoCorrectIllustration();
    fireEvent.click(screen.getByRole("button", { name: "Open letter collection" }));
    fireEvent.click(screen.getByRole("button", { name: "Open A figures" }));

    const detail = screen.getByRole("dialog", { name: "A figures" });
    expect(detail.querySelectorAll(".collection-figure")).toHaveLength(2);
    expect(
      within(detail).queryByLabelText("Illustration placeholder, not collected"),
    ).not.toBeInTheDocument();
  });

  it("recovers from an audio player that throws during setup", async () => {
    const error = new Error("Audio setup failed.");
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    const audioPlayer = vi.fn(() => {
      throw error;
    });
    render(
      <App
        data={orderedContent()}
        random={() => 1}
        audioPlayer={audioPlayer}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Open mystery card" }));

    expect(screen.getByRole("dialog", { name: "A card, revealed" }))
      .toBeInTheDocument();
    await waitFor(() =>
      expect(consoleError).toHaveBeenCalledWith(
        "Could not play the Tap & Explore sequence.",
        error,
      ),
    );
  });

  it("shows a friendly failure for invalid content", () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    render(<App data={{}} />);

    expect(screen.getByRole("alert")).toHaveTextContent("Game could not start");
  });
});
