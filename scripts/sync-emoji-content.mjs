import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from "node:fs";
import { basename, extname, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const letterDirectory = resolve(root, "src/media/audio/letters");
const wordDirectory = resolve(root, "src/media/audio/words");
const illustrationAudioDirectory = resolve(
  root,
  "src/media/audio/illustrations",
);
const imageDirectory = resolve(root, "src/media/images/words");
const emojiMapPath = resolve(import.meta.dirname, "word-emojis.json");
const contentPath = resolve(root, "src/data/english.json");
const emojiMap = JSON.parse(readFileSync(emojiMapPath, "utf8"));
const customImageSlugs = new Set([
  "igloo",
  "jam",
  "quilt",
  "xylophone",
  "zipper",
]);
const emojiWords = new Map(
  Object.entries(emojiMap).map(([word, emoji]) => [
    word.toLowerCase(),
    { word, emoji },
  ]),
);

function slugify(value) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function escapeXml(value) {
  return value.replace(/[<>&"']/g, (character) => {
    const entities = {
      "<": "&lt;",
      ">": "&gt;",
      "&": "&amp;",
      '"': "&quot;",
      "'": "&apos;",
    };
    return entities[character];
  });
}

function emojiSvg(word, emoji) {
  const content = emoji ?? "?";
  const label = emoji ? word : `${word} emoji unavailable`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" role="img" aria-label="${escapeXml(label)}">
  <text x="256" y="360" text-anchor="middle" font-size="300" font-family="Apple Color Emoji, Segoe UI Emoji, Noto Color Emoji, sans-serif">${content}</text>
</svg>
`;
}

const letters = new Set(
  readdirSync(letterDirectory)
    .filter((file) => extname(file).toLowerCase() === ".mp3")
    .map((file) => basename(file, extname(file)).toUpperCase()),
);
const audioWords = readdirSync(wordDirectory)
  .filter((file) => extname(file).toLowerCase() === ".mp3")
  .map((file) => basename(file, extname(file)).toLowerCase())
  .sort((left, right) => left.localeCompare(right));

const missingMappings = audioWords.filter((word) => !emojiWords.has(word));
if (missingMappings.length > 0) {
  throw new Error(
    `Add emoji mappings for: ${missingMappings.join(", ")}. Use null for words without a suitable emoji.`,
  );
}

const staleMappings = Object.keys(emojiMap).filter(
  (word) => !audioWords.includes(word.toLowerCase()),
);
if (staleMappings.length > 0) {
  throw new Error(
    `Remove emoji mappings without audio files: ${staleMappings.join(", ")}.`,
  );
}

const missingIllustrationAudio = audioWords.filter(
  (word) =>
    !existsSync(resolve(illustrationAudioDirectory, `${word}.mp3`)),
);
if (missingIllustrationAudio.length > 0) {
  throw new Error(
    `Add illustration audio for: ${missingIllustrationAudio.join(", ")}.`,
  );
}

mkdirSync(imageDirectory, { recursive: true });

const objects = audioWords.map((audioWord) => {
  const { word, emoji } = emojiWords.get(audioWord);
  const character = word[0].toUpperCase();
  if (!letters.has(character)) {
    throw new Error(`Missing letter audio for ${word}.`);
  }

  const slug = slugify(word);
  if (!customImageSlugs.has(slug)) {
    writeFileSync(
      resolve(imageDirectory, `${slug}.svg`),
      emojiSvg(word, emoji),
    );
  }

  return {
    object_id: `letter-${character.toLowerCase()}-${slug}`,
    character,
    word: word.toUpperCase(),
    image: `./media/images/words/${slug}.svg`,
    letter_audio: `./media/audio/letters/${character}.mp3`,
    word_audio: `./media/audio/words/${audioWord}.mp3`,
  };
});

writeFileSync(
  contentPath,
  `${JSON.stringify(
    {
      language: "en",
      objects,
      display: {
        array: objects.map((item) => item.object_id),
        ordering: "no-order",
      },
    },
    null,
    2,
  )}\n`,
);

const unavailable = audioWords.filter(
  (word) => emojiWords.get(word).emoji === null,
);
console.log(
  `Synced ${objects.length} words and emoji assets. Missing emoji: ${unavailable.join(", ") || "none"}.`,
);
