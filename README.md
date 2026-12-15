# Tap & Explore

Offline React + TypeScript game for Curious Learning. A child slides a 3D
alphabet carousel, chooses a letter, and taps its card to collect it. The
flipped card shows a related illustration and word while the letter and word
audio play in sequence.

The English set includes 78 words, with three illustrations per letter. The
current artwork uses standard emoji saved as individual SVG files. The floating
letter and figure buttons show collection progress and collected illustrations.

## Stack

- React and Vite
- Tailwind CSS
- Vitest and Testing Library

## Run

```powershell
pnpm install
pnpm dev
```

## Validate

```powershell
pnpm test
pnpm lint
pnpm build
```

The production build converts Vite's module entry to a relative IIFE entry and
embeds the game media. `dist/index.html` can therefore start from `file://`.

## Content contract

`src/data/english.json` contains `objects` and `display`.

Each object requires a unique `object_id`, one or more display `character`
values, a `word`, an `image`, and two audio paths: `letter_audio` and
`word_audio`. The app plays the letter audio first, then the word audio.

`display.array` selects and references the playable objects. `display.ordering`
sets the initial draw pool order and accepts:

- `left-to-right`
- `right-to-left`
- `no-order` (shuffle once when the app starts)

Bundled images live in `src/media/images/`. Bundled audio lives in
`src/media/audio/`.

Run `pnpm sync-content` after adding or renaming word audio files. The command
reads `scripts/word-emojis.json`, creates the emoji SVG files in
`src/media/images/words/`, and rebuilds `src/data/english.json`. Set an emoji
mapping to `null` when a word has no suitable standard emoji.

## Interaction

Dragging or swiping slides the 26-card carousel and snaps the chosen letter to
the center. Tapping an available letter reveals and collects it. A collected letter or
figure can be reopened from its floating collection panel, which stops and
restarts the audio sequence.
