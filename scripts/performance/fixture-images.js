// Deterministic tiny PNG fixtures for the benchmark notes.

/* eslint-disable typescript/prefer-readonly-parameter-types -- Playwright, SQLite, and child-process handles are mutable APIs. */
/* eslint-disable eslint/one-var -- Individual JSDoc-annotated declarations keep checkJs types bound to each function. */
import { mkdirSync, writeFileSync } from "node:fs";
import nodePath from "node:path";

const { join } = nodePath,
  TINY_PNG_BASE64 =
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9Zl5sAAAAASUVORK5CYII=";

/**
@param {string} notesImagesDirectory
@param {number} noteCount
@returns {number}
*/
const writeImages = function writeImages(notesImagesDirectory, noteCount) {
  const bytes = Buffer.from(TINY_PNG_BASE64, "base64");
  let fileCount = 0;
  for (let noteId = 1; noteId <= noteCount; noteId += 1) {
    const noteDirectory = join(notesImagesDirectory, String(noteId));
    mkdirSync(noteDirectory, { recursive: true });
    for (const name of ["front-thumbnail.png", "front-full.png"]) {
      writeFileSync(join(noteDirectory, name), bytes);
      fileCount += 1;
    }
  }
  return fileCount;
};

const fixtureImagesModule = { writeImages };

export default fixtureImagesModule;
