import { describe, expect, it } from "vitest";
import englishContent from "./data/english.json";
import { advanceDrawPool, createDrawPool, refillDrawPool } from "./drawPool";
import { parseGameData } from "./data";

describe("draw pool", () => {
  it.each([0, -1, 1.5])("rejects invalid slot count %s", (slotCount) => {
    const items = parseGameData(englishContent).objects;

    expect(() => createDrawPool(items, slotCount)).toThrow(
      "Draw pool slot count must be a positive integer.",
    );
  });

  it("starts with one slot per letter and draws every card once", () => {
    const items = parseGameData(englishContent).objects;
    let pool = createDrawPool(items);
    const opened: string[] = [];

    expect(pool.slots).toHaveLength(26);
    expect(new Set(pool.slots.map((item) => item.character)).size).toBe(26);

    while (opened.length < items.length) {
      const slotIndex = pool.slots.findIndex(
        (_, index) => !pool.exhaustedSlots.includes(index),
      );
      const card = pool.slots[slotIndex];
      opened.push(card.object_id);
      const result = refillDrawPool(pool, slotIndex);
      pool = result.pool;
    }

    expect(new Set(opened).size).toBe(items.length);
    expect(pool.slots).toHaveLength(26);
    expect(pool.exhaustedSlots).toHaveLength(0);
  });

  it("preserves prepared display order for the initial slots", () => {
    const items = parseGameData(englishContent).objects;

    const pool = createDrawPool(items);

    expect(pool.slots.map((item) => item.object_id)).toEqual(
      items
        .filter(
          (item, index) =>
            items.findIndex(
              (candidate) => candidate.character === item.character,
            ) === index,
        )
        .slice(0, 26)
        .map((item) => item.object_id),
    );
  });

  it("keeps an opened card exhausted until the set resets", () => {
    const items = parseGameData(englishContent).objects;
    const pool = createDrawPool(items);
    const opened = pool.slots[0];
    const result = refillDrawPool(pool, 0);

    expect(result.completedCycle).toBe(false);
    expect(result.pool.exhaustedSlots).toEqual([0]);
    expect(result.pool.slots[0].character).toBe(opened.character);
  });

  it("resets exhausted cards with the next batch", () => {
    const items = parseGameData(englishContent).objects;
    let pool = createDrawPool(items);
    let completed = false;

    for (let index = 0; index < pool.slots.length; index += 1) {
      const result = refillDrawPool(pool, index);
      pool = result.pool;
      completed = result.completedCycle;
    }

    expect(completed).toBe(true);
    expect(pool.exhaustedSlots).toEqual([]);
    expect(pool.slots).toHaveLength(26);
    expect(pool.remaining).toHaveLength(26);
  });

  it("advances to fresh cards and keeps skipped cards for later", () => {
    const items = parseGameData(englishContent).objects;
    const initial = createDrawPool(items);
    const opened = initial.slots[0];
    const used = refillDrawPool(initial, 0).pool;

    const advanced = advanceDrawPool(used);

    expect(advanced.slots).toEqual(initial.remaining.slice(0, 26));
    expect(advanced.remaining.slice(-25)).toEqual(initial.slots.slice(1));
    expect(advanced.remaining).not.toContain(opened);
    expect(advanced.exhaustedSlots).toEqual([]);
  });

  it("does not advance when no fresh batch remains", () => {
    const items = parseGameData(englishContent).objects.slice(0, 3);
    const pool = createDrawPool(items);

    expect(advanceDrawPool(pool)).toBe(pool);
  });
});
