import type { TapItem } from "./types";

export interface DrawPool {
  allItems: TapItem[];
  slots: TapItem[];
  remaining: TapItem[];
  exhaustedSlots: number[];
}

export function createDrawPool(
  items: TapItem[],
  slotCount = 26,
): DrawPool {
  if (items.length === 0) throw new Error("Cannot create an empty draw pool.");
  if (!Number.isInteger(slotCount) || slotCount < 1) {
    throw new Error("Draw pool slot count must be a positive integer.");
  }

  const characters = new Set<string>();
  const slots: TapItem[] = [];
  const remaining: TapItem[] = [];

  for (const item of items) {
    const character = item.character.toUpperCase();
    if (slots.length < slotCount && !characters.has(character)) {
      characters.add(character);
      slots.push(item);
    } else {
      remaining.push(item);
    }
  }

  while (slots.length < slotCount && remaining.length > 0) {
    slots.push(remaining.shift()!);
  }

  return {
    allItems: [...items],
    slots,
    remaining,
    exhaustedSlots: [],
  };
}

export function refillDrawPool(
  pool: DrawPool,
  slotIndex: number,
): { pool: DrawPool; completedCycle: boolean } {
  const exhaustedSlots = [...new Set([...pool.exhaustedSlots, slotIndex])];
  if (exhaustedSlots.length < pool.slots.length) {
    return {
      pool: { ...pool, exhaustedSlots },
      completedCycle: false,
    };
  }

  if (pool.remaining.length === 0) {
    return {
      pool: createDrawPool(pool.allItems),
      completedCycle: true,
    };
  }

  const slotCount = pool.slots.length;
  return {
    pool: {
      ...pool,
      slots: pool.remaining.slice(0, slotCount),
      remaining: pool.remaining.slice(slotCount),
      exhaustedSlots: [],
    },
    completedCycle: true,
  };
}

export function advanceDrawPool(pool: DrawPool): DrawPool {
  if (pool.remaining.length === 0) return pool;

  const slotCount = pool.slots.length;
  const unseenSlots = pool.slots.filter(
    (_, index) => !pool.exhaustedSlots.includes(index),
  );

  return {
    ...pool,
    slots: pool.remaining.slice(0, slotCount),
    remaining: [...pool.remaining.slice(slotCount), ...unseenSlots],
    exhaustedSlots: [],
  };
}
