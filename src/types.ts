export type Ordering = "left-to-right" | "right-to-left" | "no-order";

export interface TapItem {
  object_id: string;
  character: string;
  word: string;
  image: string;
  letter_audio: string;
  word_audio: string;
}

export interface DisplayDefinition {
  array: string[];
  ordering: Ordering;
}

export interface GameData {
  language: string;
  objects: TapItem[];
  display: DisplayDefinition;
}
