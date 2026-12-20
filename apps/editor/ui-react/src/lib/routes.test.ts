import { describe, expect, test } from "vitest";
import { noteEditorHash, parseNoteEditorHash } from "./routes";

const NOTE_ID = 7;

describe("the note editor hash", () => {
  test("builds and reads the Note id", () => {
    expect.hasAssertions();
    expect(noteEditorHash(NOTE_ID)).toBe("#edit/7");
    expect(parseNoteEditorHash("#edit/7")).toBe(NOTE_ID);
    expect(parseNoteEditorHash("#edit/007")).toBe(NOTE_ID);
    expect(parseNoteEditorHash("#edit/7?overlay=edit")).toBe(NOTE_ID);
  });

  test("ignores any other hash", () => {
    expect.hasAssertions();
    expect(parseNoteEditorHash("")).toBeNull();
    expect(parseNoteEditorHash("#edit")).toBeNull();
    expect(parseNoteEditorHash("#edit/0")).toBeNull();
    expect(parseNoteEditorHash("#edit/abc")).toBeNull();
    expect(parseNoteEditorHash("#new")).toBeNull();
    expect(parseNoteEditorHash("#slideshow/7")).toBeNull();
  });
});
