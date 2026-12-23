import { describe, expect, test, vi } from "vitest";
import noteFormModule, {
  type EditorState,
  type NoteDraftImages,
} from "../../src/lib/note-form";
import apiModule from "../../src/lib/api";
import fixturesModule from "../support/fixtures";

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
    buildNotePayload,
    emptyNoteForm,
    noteToForm,
    orderNotesAfterSave,
    saveNoteDraft,
    serializeEditorState,
    validateNoteDraft,
  } = noteFormModule,
  { createNote, getNotes, moveNote, reorderNotes, updateNote } = apiModule,
  { makeNote } = fixturesModule,
  REFERENCE_NOTE_ID = 3,
  SAVED_NOTE_ID = 4,
  draftImages = function draftImages(
    overrides: Readonly<Partial<NoteDraftImages>> = {},
  ): NoteDraftImages {
    return {
      currentImages: [],
      deletedSlots: {},
      generatedThumbnails: { back: false, front: false },
      pendingImages: {},
      pendingScrapedImages: {},
      ...overrides,
    };
  };

describe("note form state", () => {
  test("turns a note into the editable form and defaults undefined fields", () => {
    expect.hasAssertions();
    expect(
      noteToForm(
        makeNote({
          denomination: "5 Lei",
          issue_date: undefined,
          owned: true,
          tags: [{ id: 1, name: "Romania" }],
        }),
      ),
    ).toStrictEqual({
      ...emptyNoteForm,
      denomination: "5 Lei",
      owned: true,
      tags: ["Romania"],
    });
  });

  test("ignores focus and async UI state when comparing drafts", () => {
    expect.hasAssertions();

    const state: EditorState = {
      ...draftImages(),
      destinationCollectionId: 1,
      form: { ...emptyNoteForm, denomination: "5 Lei" },
      positionMode: "end",
      positionReferenceId: undefined,
      scrapeDetails: undefined,
    };

    expect(serializeEditorState(state)).toBe(serializeEditorState(state));
    expect(
      serializeEditorState({
        ...state,
        form: { ...state.form, denomination: "10 Lei" },
      }),
    ).not.toBe(serializeEditorState(state));
  });

  test("accepts only a real collection id as the save target", () => {
    expect.hasAssertions();
    expect(validateNoteDraft({ targetCollectionId: undefined })).toBe(
      "Select a collection before saving the note.",
    );
    expect(validateNoteDraft({ targetCollectionId: 1.5 })).toBe(
      "Select a collection before saving the note.",
    );
    expect(validateNoteDraft({ targetCollectionId: 2 })).toBeUndefined();
  });
});

describe("note payload", () => {
  test("adds deleted, scraped, pending and generated image fields", () => {
    expect.hasAssertions();

    const pendingFile = new File(["bytes"], "back.jpg", {
        type: "image/jpeg",
      }),
      payload = buildNotePayload({
        ...draftImages({
          currentImages: [],
          deletedSlots: { image_front_full: true },
          generatedThumbnails: { back: false, front: true },
          pendingImages: { image_back_full: pendingFile },
          pendingScrapedImages: {
            image_back_full: "https://example.com/back.jpg",
            image_front_thumbnail: "https://example.com/thumb.jpg",
          },
        }),
        form: { ...emptyNoteForm, denomination: "5 Lei", tags: ["Romania"] },
        scrapeDetails: { grade: "65 EPQ" },
      });

    expect(payload).toMatchObject({
      delete_image_front_full: true,
      denomination: "5 Lei",
      generate_image_front_thumbnail_from_full: true,
      image_back_full: pendingFile,
      image_front_thumbnail_url: "https://example.com/thumb.jpg",
      scraped_data: { grade: "65 EPQ" },
      tags: ["Romania"],
    });
    // A pending upload replaces the scraped URL for the same slot.
    expect(payload.image_back_full_url).toBeUndefined();
  });
});

describe("saving a note draft", () => {
  const draft = {
    ...draftImages(),
    form: { ...emptyNoteForm, denomination: "5 Lei" },
    scrapeDetails: undefined,
  };

  test("creates a note and returns the reordered list", async () => {
    expect.hasAssertions();

    const saved = makeNote({ denomination: "5 Lei", id: 4 });
    vi.mocked(createNote).mockResolvedValue({ note: saved });
    vi.mocked(getNotes).mockResolvedValue({ notes: [saved] });
    vi.mocked(reorderNotes).mockResolvedValue({ notes: [saved] });

    {
      const result = await saveNoteDraft({
        destinationCollectionId: 1,
        draft,
        isCreateMode: true,
        movingToDifferentCollection: false,
        noteId: undefined,
        positionMode: "end",
        positionReferenceId: undefined,
        selectedCollectionId: 1,
        targetCollectionId: 1,
      });

      expect(createNote).toHaveBeenCalledWith(
        expect.objectContaining({ denomination: "5 Lei" }),
        1,
      );
      expect(result).toStrictEqual({
        moved: false,
        note: saved,
        reorderedNotes: [saved],
      });
    }
  });

  test("moves an edited note without reordering the source", async () => {
    expect.hasAssertions();

    const saved = makeNote({ denomination: "5 Lei", id: 1 }),
      moved = makeNote({
        collection_id: 2,
        denomination: "5 Lei",
        id: 1,
      });
    vi.mocked(updateNote).mockResolvedValue({ note: saved });
    vi.mocked(moveNote).mockResolvedValue({ note: moved });

    {
      const result = await saveNoteDraft({
        destinationCollectionId: 2,
        draft,
        isCreateMode: false,
        movingToDifferentCollection: true,
        noteId: 1,
        positionMode: "before",
        positionReferenceId: 9,
        selectedCollectionId: 1,
        targetCollectionId: 2,
      });

      expect(moveNote).toHaveBeenCalledWith({
        collectionId: 1,
        id: 1,
        position: {
          mode: "before",
          referenceId: 9,
        },
        targetCollectionId: 2,
      });
      expect(reorderNotes).not.toHaveBeenCalled();
      expect(result).toStrictEqual({
        moved: true,
        note: moved,
        reorderedNotes: undefined,
      });
    }
  });
});

describe("ordering after a save", () => {
  test("keeps the server order when the mode is keep", async () => {
    expect.hasAssertions();
    await expect(
      orderNotesAfterSave({
        collectionId: 1,
        positionMode: "keep",
        positionReferenceId: undefined,
        savedNoteId: 4,
      }),
    ).resolves.toBeUndefined();
    expect(getNotes).not.toHaveBeenCalled();
  });

  test("inserts before the reference note", async () => {
    expect.hasAssertions();

    vi.mocked(getNotes).mockResolvedValue({
      notes: [makeNote({ id: 1 }), makeNote({ id: 2 }), makeNote({ id: 3 })],
    });
    vi.mocked(reorderNotes).mockResolvedValue({
      notes: [makeNote({ id: 1 }), makeNote({ id: 2 }), makeNote({ id: 4 })],
    });

    await orderNotesAfterSave({
      collectionId: 1,
      positionMode: "before",
      positionReferenceId: REFERENCE_NOTE_ID,
      savedNoteId: SAVED_NOTE_ID,
    });

    expect(reorderNotes).toHaveBeenCalledWith(
      [1, 2, SAVED_NOTE_ID, REFERENCE_NOTE_ID],
      1,
    );
  });
});
