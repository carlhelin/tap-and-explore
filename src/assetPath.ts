export function assetPath(path: string): string {
  const normalized = path.replace(/^\.\//, "");
  if (!normalized.startsWith("media/")) {
    throw new Error(`Game asset "${path}" is outside the media directory.`);
  }

  if (import.meta.env.DEV) return `./src/${normalized}`;

  const language =
    new URLSearchParams(window.location.search).get("cr_lang") || "english";
  return `./lang/${encodeURIComponent(language)}/${normalized}`;
}

export function illustrationAudioPath(wordAudio: string): string {
  return wordAudio.replace("/words/", "/illustrations/");
}
