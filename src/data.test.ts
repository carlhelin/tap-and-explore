import { describe, expect, it } from "vitest";
import { assetPath, illustrationAudioPath } from "./assetPath";
import englishContent from "./data/english.json";
import { buildDisplay, parseGameData } from "./data";

describe("Tap & Explore content", () => {
  it("parses the English display and shuffles no-order content once", () => {
    const data = parseGameData(englishContent);
    const plan = buildDisplay(data, () => 0);

    const ids = plan.objects.map((item) => item.object_id);
    expect(ids).toHaveLength(78);
    expect(ids[0]).toBe("letter-a-ant");
    expect(ids.at(-1)).toBe("letter-a-airplane");
  });

  it("honors explicit display direction", () => {
    const data = parseGameData(englishContent);

    const leftToRight = structuredClone(data);
    leftToRight.display.ordering = "left-to-right";
    const rightToLeft = structuredClone(data);
    rightToLeft.display.ordering = "right-to-left";

    const leftIds = buildDisplay(leftToRight).objects.map(
      (item) => item.object_id,
    );
    const rightIds = buildDisplay(rightToLeft).objects.map(
      (item) => item.object_id,
    );

    expect(rightIds).toEqual(leftIds.toReversed());
  });

  it("resolves every generated word, image, and letter audio asset", () => {
    const data = parseGameData(englishContent);

    expect(new Set(data.objects.map((item) => item.character)).size).toBe(26);
    for (const item of data.objects) {
      expect(() => assetPath(item.image)).not.toThrow();
      expect(() => assetPath(item.letter_audio)).not.toThrow();
      expect(() => assetPath(item.word_audio)).not.toThrow();
      expect(() =>
        assetPath(illustrationAudioPath(item.word_audio)),
      ).not.toThrow();
    }
  });

  it("rejects an unknown displayed object", () => {
    const invalid = structuredClone(englishContent);
    invalid.display.array[0] = "letter-z";

    expect(() => parseGameData(invalid)).toThrow(
      'display.array item 1 references an unknown object.',
    );
  });

  it("rejects duplicate display references", () => {
    const invalid = structuredClone(englishContent);
    invalid.display.array[1] = invalid.display.array[0];

    expect(() => parseGameData(invalid)).toThrow(
      'display.array repeats "letter-a-airplane".',
    );
  });
});
