import { describe, expect, test } from "vitest";
import routesModule from "../../src/lib/routes";

const { noteEditorHash, parseNoteEditorHash } = routesModule,
  NOTE_ID = 7;

describe("the note editor hash", () => {
  test("builds and reads the Note id", () => {
    expect.hasAssertions();
    expect(noteEditorHash(NOTE_ID)).toBe("#edit/7");
    expect(parseNoteEditorHash("#edit/7")).toBe(NOTE_ID);
    expect(parseNoteEditorHash("#edit/007")).toBe(NOTE_ID);
    expect(parseNoteEditorHash("#edit/7?overlay=edit")).toBe(NOTE_ID);
  });

  test("ignores malformed edit hashes", () => {
    expect.hasAssertions();
    expect(parseNoteEditorHash("")).toBeUndefined();
    expect(parseNoteEditorHash("#edit")).toBeUndefined();
    expect(parseNoteEditorHash("#edit/0")).toBeUndefined();
    expect(parseNoteEditorHash("#edit/abc")).toBeUndefined();
  });
});

describe("the note editor hash part 2", () => {
  test("ignores other route hashes", () => {
    expect.hasAssertions();
    expect(parseNoteEditorHash("#new")).toBeUndefined();
    expect(parseNoteEditorHash("#slideshow/7")).toBeUndefined();
  });
});
