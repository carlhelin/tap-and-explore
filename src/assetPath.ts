const embeddedAssets = import.meta.glob("./media/**/*", {
  eager: true,
  query: "?inline",
  import: "default",
}) as Record<string, string>;

export function assetPath(path: string): string {
  const normalized = path.replace(/^\.\//, "");
  const embedded = embeddedAssets[`./${normalized}`];
  if (!embedded) {
    throw new Error(`Embedded game asset "${path}" is missing.`);
  }
  return embedded;
}

export function illustrationAudioPath(wordAudio: string): string {
  return wordAudio.replace("/words/", "/illustrations/");
}
