import { shuffle } from "./random";
import type { GameData, TapItem } from "./types";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function invalid(message: string): never {
  throw new Error(`Invalid game data: ${message}`);
}

function requiredString(
  record: Record<string, unknown>,
  field: string,
  context: string,
): string {
  const value = record[field];
  if (typeof value !== "string" || value.trim().length === 0) {
    invalid(`${context} must define "${field}".`);
  }
  return value;
}

function parseObject(value: unknown, index: number): TapItem {
  if (!isRecord(value)) invalid(`object ${index + 1} must be an object.`);
  const context = `object ${index + 1}`;
  return {
    object_id: requiredString(value, "object_id", context),
    character: requiredString(value, "character", context),
    word: requiredString(value, "word", context),
    image: requiredString(value, "image", context),
    letter_audio: requiredString(value, "letter_audio", context),
    word_audio: requiredString(value, "word_audio", context),
  };
}

export function parseGameData(value: unknown): GameData {
  if (!isRecord(value)) invalid("root value must be an object.");
  const language = requiredString(value, "language", "root value");
  if (!Array.isArray(value.objects) || value.objects.length === 0) {
    invalid("objects must be a non-empty array.");
  }

  const objects = value.objects.map(parseObject);
  const objectIds = new Set<string>();
  for (const item of objects) {
    if (objectIds.has(item.object_id)) {
      invalid(`duplicate object ID "${item.object_id}".`);
    }
    objectIds.add(item.object_id);
  }

  if (!isRecord(value.display)) invalid("display must be an object.");
  const display = value.display;
  if (!Array.isArray(display.array) || display.array.length === 0) {
    invalid("display.array must be a non-empty array.");
  }
  const displayIds = new Set<string>();
  const displayArray = display.array.map((id, index) => {
    if (typeof id !== "string" || !objectIds.has(id)) {
      invalid(`display.array item ${index + 1} references an unknown object.`);
    }
    if (displayIds.has(id)) invalid(`display.array repeats "${id}".`);
    displayIds.add(id);
    return id;
  });
  const ordering = display.ordering;
  if (
    ordering !== "left-to-right" &&
    ordering !== "right-to-left" &&
    ordering !== "no-order"
  ) {
    invalid(
      'display.ordering must be "left-to-right", "right-to-left", or "no-order".',
    );
  }

  return {
    language,
    objects,
    display: { array: displayArray, ordering },
  };
}

export function buildDisplay(data: GameData, random: () => number = Math.random) {
  const byId = new Map(data.objects.map((item) => [item.object_id, item]));
  const ordered = data.display.array.map((id) => {
    const item = byId.get(id);
    if (!item) throw new Error(`Display object "${id}" is missing.`);
    return item;
  });

  if (data.display.ordering === "no-order") {
    return { objects: shuffle(ordered, random) };
  }
  return {
    objects:
      data.display.ordering === "right-to-left" ? ordered.toReversed() : ordered,
  };
}
