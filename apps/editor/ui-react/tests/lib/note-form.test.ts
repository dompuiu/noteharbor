import { describe, expect, test, vi } from "vitest";
import noteFormSupport from "./note-form.support";

vi.mock("../../src/lib/api", () => {
  const returnValue = {
    default: {
      createNote: vi.fn(),
      getNotes: vi.fn(),
      moveNote: vi.fn(),
      reorderNotes: vi.fn(),
      updateNote: vi.fn(),
    },
  };
  return returnValue;
});

const {
  runBuildPayload,
  runCreateDraft,
  runDraftCompare,
  runInsertBefore,
  runKeepOrder,
  runMoveDraft,
  runNoteToForm,
  runValidateDraft,
} = noteFormSupport;

describe("note form state", () => {
  test("turns a note into the editable form and defaults undefined fields", () => {
    expect.hasAssertions();

    runNoteToForm();
  });
});

describe("note form state part 2", () => {
  test("ignores focus and async UI state when comparing drafts", () => {
    expect.hasAssertions();

    runDraftCompare();
  });
});

describe("note form state part 3", () => {
  test("accepts only a real collection id as the save target", () => {
    expect.hasAssertions();

    runValidateDraft();
  });
});

describe("note payload", () => {
  test("adds deleted, scraped, pending and generated image fields", () => {
    expect.hasAssertions();

    runBuildPayload();
  });
});

describe("saving a note draft", () => {
  test("creates a note and returns the reordered list", async () => {
    expect.hasAssertions();

    await runCreateDraft();
  });

  test("moves an edited note without reordering the source", async () => {
    expect.hasAssertions();

    await runMoveDraft();
  });
});

describe("ordering after a save", () => {
  test("keeps the server order when the mode is keep", async () => {
    expect.hasAssertions();

    await runKeepOrder();
  });
});

describe("ordering after a save part 2", () => {
  test("inserts before the reference note", async () => {
    expect.hasAssertions();

    await runInsertBefore();
  });
});
