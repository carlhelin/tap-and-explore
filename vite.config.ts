import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import {
  copyFileSync,
  cpSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { resolve } from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  base: "./",
  plugins: [
    react(),
    tailwindcss(),
    {
      name: "file-compatible-entry",
      writeBundle(options) {
        const outputDirectory = options.dir;
        if (!outputDirectory) {
          throw new Error("Could not find the build output directory.");
        }
        const htmlPath = resolve(outputDirectory, "index.html");
        const html = readFileSync(htmlPath, "utf8");
        const standalone = html.replace(
          /<script\b(?=[^>]*\btype="module")[^>]*\bsrc="([^"]+)"[^>]*><\/script>/,
          (_tag: string, source: string) =>
            `<script defer src="${source}"></script>`,
        );
        if (standalone === html) {
          throw new Error("Could not create a file-compatible entry point.");
        }
        writeFileSync(htmlPath, standalone);
      },
      closeBundle() {
        const outputDirectory = resolve(process.cwd(), "dist");
        const languageDirectory = resolve(outputDirectory, "lang/english");
        mkdirSync(languageDirectory, { recursive: true });
        copyFileSync(
          resolve(process.cwd(), "src/data/english.json"),
          resolve(languageDirectory, "english.json"),
        );
        cpSync(
          resolve(process.cwd(), "src/media"),
          resolve(languageDirectory, "media"),
          { recursive: true },
        );
        copyFileSync(
          resolve(process.cwd(), "content/licenses.json"),
          resolve(outputDirectory, "licenses.json"),
        );
      },
    },
  ],
  build: {
    rollupOptions: {
      output: {
        format: "iife",
        name: "TapAndExplore",
      },
    },
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test-setup.ts"],
  },
});
