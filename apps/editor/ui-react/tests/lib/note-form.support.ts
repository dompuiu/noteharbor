import { expect, vi } from "vitest";
import noteFormModule, {
  type EditorState,
  type NoteDraftImages,
} from "../../src/lib/note-form";
import apiModule from "../../src/lib/api";
import fixturesModule from "../support/fixtures";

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
  },
  pendingFile = new File(["bytes"], "back.jpg", { type: "image/jpeg" }),
  savedCreateNote = makeNote({ denomination: "5 Lei", id: 4 }),
  savedMovedSource = makeNote({ denomination: "5 Lei", id: 1 }),
  savedMovedNote = makeNote({
    collection_id: 2,
    denomination: "5 Lei",
    id: 1,
  }),
  draft = {
    ...draftImages(),
    form: { ...emptyNoteForm, denomination: "5 Lei" },
    scrapeDetails: undefined,
  },
  createSaveOptions: Parameters<typeof saveNoteDraft>[0] = {
    destinationCollectionId: 1,
    draft,
    isCreateMode: true,
    movingToDifferentCollection: false,
    noteId: undefined,
    positionMode: "end",
    positionReferenceId: undefined,
    selectedCollectionId: 1,
    targetCollectionId: 1,
  },
  moveSaveOptions: Parameters<typeof saveNoteDraft>[0] = {
    destinationCollectionId: 2,
    draft,
    isCreateMode: false,
    movingToDifferentCollection: true,
    noteId: 1,
    positionMode: "before",
    positionReferenceId: 9,
    selectedCollectionId: 1,
    targetCollectionId: 2,
  },
  moveCallPayload = {
    collectionId: 1,
    id: 1,
    position: {
      mode: "before",
      referenceId: 9,
    },
    targetCollectionId: 2,
  },
  expectedPayload = {
    delete_image_front_full: true,
    denomination: "5 Lei",
    generate_image_front_thumbnail_from_full: true,
    image_back_full: pendingFile,
    image_front_thumbnail_url: "https://example.com/thumb.jpg",
    scraped_data: { grade: "65 EPQ" },
    tags: ["Romania"],
  },
  runNoteToForm = function runNoteToForm(): void {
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
  },
  runDraftCompare = function runDraftCompare(): void {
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
  },
  runValidateDraft = function runValidateDraft(): void {
    expect(validateNoteDraft({ targetCollectionId: undefined })).toBe(
      "Select a collection before saving the note.",
    );
    expect(validateNoteDraft({ targetCollectionId: 1.5 })).toBe(
      "Select a collection before saving the note.",
    );
    expect(validateNoteDraft({ targetCollectionId: 2 })).toBeUndefined();
  },
  runBuildPayload = function runBuildPayload(): void {
    const payload = buildNotePayload({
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

    expect(payload).toMatchObject(expectedPayload);
    // A pending upload replaces the scraped URL for the same slot.
    expect(payload.image_back_full_url).toBeUndefined();
  },
  runCreateDraft = async function runCreateDraft(): Promise<void> {
    vi.mocked(createNote).mockResolvedValue({ note: savedCreateNote });
    vi.mocked(getNotes).mockResolvedValue({ notes: [savedCreateNote] });
    vi.mocked(reorderNotes).mockResolvedValue({ notes: [savedCreateNote] });

    const result = await saveNoteDraft(createSaveOptions);

    expect(createNote).toHaveBeenCalledWith(
      expect.objectContaining({ denomination: "5 Lei" }),
      1,
    );
    expect(result).toStrictEqual({
      moved: false,
      note: savedCreateNote,
      reorderedNotes: [savedCreateNote],
    });
  },
  runMoveDraft = async function runMoveDraft(): Promise<void> {
    vi.mocked(updateNote).mockResolvedValue({ note: savedMovedSource });
    vi.mocked(moveNote).mockResolvedValue({ note: savedMovedNote });

    const result = await saveNoteDraft(moveSaveOptions);

    expect(moveNote).toHaveBeenCalledWith(moveCallPayload);
    expect(reorderNotes).not.toHaveBeenCalled();
    expect(result).toStrictEqual({
      moved: true,
      note: savedMovedNote,
      reorderedNotes: undefined,
    });
  },
  runKeepOrder = async function runKeepOrder(): Promise<void> {
    await expect(
      orderNotesAfterSave({
        collectionId: 1,
        positionMode: "keep",
        positionReferenceId: undefined,
        savedNoteId: 4,
      }),
    ).resolves.toBeUndefined();
    expect(getNotes).not.toHaveBeenCalled();
  },
  runInsertBefore = async function runInsertBefore(): Promise<void> {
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
  },
  noteFormSupport = {
    runBuildPayload,
    runCreateDraft,
    runDraftCompare,
    runInsertBefore,
    runKeepOrder,
    runMoveDraft,
    runNoteToForm,
    runValidateDraft,
  };

export default noteFormSupport;
