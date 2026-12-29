/* oxlint-disable eslint/arrow-body-style, eslint/func-style, eslint/id-length, eslint/max-lines, eslint/max-lines-per-function, eslint/max-statements, eslint/no-duplicate-imports, eslint/no-magic-numbers, eslint/one-var, eslint/sort-imports, typescript/explicit-function-return-type, typescript/no-unsafe-type-assertion, typescript/prefer-readonly-parameter-types, typescript/strict-void-return, unicorn/no-null, unicorn/no-useless-undefined, vitest/max-expects -- Note form unit tests cover payload, ordering, save, and landing branches together. */
import { describe, expect, test, vi } from "vitest";
import noteEditorControllerModule from "../src/lib/note-editor-controller";
import noteFormModule from "../src/lib/note-form";
import fixturesModule from "./support/fixtures";

const apiMocks = vi.hoisted(() => {
  return {
    createNote: vi.fn(),
    getNote: vi.fn(),
    getNotes: vi.fn(),
    getTags: vi.fn(),
    moveNote: vi.fn(),
    reorderNotes: vi.fn(),
    updateNote: vi.fn(),
  };
});

vi.mock("../src/lib/api", () => ({ default: apiMocks }));

const {
    NOTE_FIELD_LABELS,
    NOTE_TEXT_FIELD_NAMES,
    baselineFor,
    buildNotePayload,
    collectionCancelHref,
    createNoteFormLanding,
    emptyNoteForm,
    fieldInputId,
    hasEffectiveImage,
    imageSlots,
    isCollectionId,
    isTextFieldName,
    jsonObjectEntries,
    loadEditorData,
    needsPositionReference,
    noteToForm,
    orderNotesAfterSave,
    pastedFieldsFrom,
    pastedTagsFrom,
    pickImage,
    pickSlot,
    saveNoteDraft,
    serializeEditorState,
    slotOriginLabel,
    validateNoteDraft,
  } = noteFormModule,
  { makeCollection, makeNote } = fixturesModule,
  makeDraft = function makeDraft(
    overrides: Readonly<Record<string, unknown>> = {},
  ) {
    return {
      deletedSlots: {},
      form: { ...emptyNoteForm },
      generatedThumbnails: { back: false, front: false },
      pendingImages: {},
      pendingScrapedImages: {},
      scrapeDetails: undefined,
      ...overrides,
    } as Parameters<typeof buildNotePayload>[0];
  },
  makeState = function makeState(
    overrides: Readonly<Record<string, unknown>> = {},
  ) {
    return {
      currentImages: [],
      deletedSlots: {},
      destinationCollectionId: undefined,
      form: { ...emptyNoteForm },
      generatedThumbnails: { back: false, front: false },
      pendingImages: {},
      pendingScrapedImages: {},
      positionMode: "end" as const,
      positionReferenceId: undefined,
      scrapeDetails: undefined,
      ...overrides,
    } as Parameters<typeof serializeEditorState>[0];
  };

describe("note form helpers", () => {
  test("labels, field names, ids, and position helpers", () => {
    expect.hasAssertions();

    expect(NOTE_FIELD_LABELS.denomination).toBe("Denomination");
    expect(NOTE_TEXT_FIELD_NAMES).toContain("serial");
    expect(fieldInputId("serial")).toBe("edit-note-serial");
    expect(isTextFieldName("url")).toBe(true);
    expect(isTextFieldName("tags")).toBe(false);
    expect(needsPositionReference("before")).toBe(true);
    expect(needsPositionReference("after")).toBe(true);
    expect(needsPositionReference("end")).toBe(false);
    expect(slotOriginLabel("scraped")).toBe("Scraped");
    expect(slotOriginLabel("generated")).toBe("Generated");
    expect(slotOriginLabel("uploaded")).toBe("Uploaded");
    expect(slotOriginLabel("other")).toBe("");
    expect(isCollectionId(2)).toBe(true);
    expect(isCollectionId(undefined)).toBe(false);
    expect(isCollectionId(1.5)).toBe(false);
    expect(imageSlots).toHaveLength(4);
  });

  test("converts notes to form and picks images and slots", () => {
    expect.hasAssertions();

    const tag = { id: 1, name: "rare" },
      form = noteToForm(
        makeNote({
          catalog_number: "C1",
          denomination: "One",
          grade: "VF",
          grading_company: "PMG",
          issue_date: "2020",
          notes: "note",
          owned: true,
          serial: "S1",
          tags: [tag],
          url: "https://example.com",
          watermark: "W",
        }),
      );

    expect(form).toStrictEqual({
      catalog_number: "C1",
      denomination: "One",
      grade: "VF",
      grading_company: "PMG",
      issue_date: "2020",
      notes: "note",
      owned: true,
      serial: "S1",
      tags: ["rare"],
      url: "https://example.com",
      watermark: "W",
    });
    expect(
      noteToForm({
        ...makeNote(),
        catalog_number: undefined,
        denomination: undefined,
        grade: undefined,
        grading_company: undefined,
        issue_date: undefined,
        notes: undefined,
        serial: undefined,
        url: undefined,
        watermark: undefined,
      }),
    ).toMatchObject({
      catalog_number: "",
      denomination: "",
      serial: "",
      url: "",
      watermark: "",
    });

    const image = {
        localPath: "/img",
        origin: "uploaded",
        sourceUrl: undefined,
        type: "front",
        variant: "full",
      } as const,
      images = [image];

    expect(pickImage(images, "front", "full")).toBe(image);
    expect(pickImage(images, "back", "full")).toBeUndefined();
    expect(pickSlot(imageSlots, "back", "thumbnail")?.key).toBe(
      "image_back_thumbnail",
    );
    expect(pickSlot(imageSlots, "front", "other")).toBeUndefined();
    expect(
      hasEffectiveImage({
        currentImage: image,
        isDeleted: false,
        pendingImage: undefined,
      }),
    ).toBe(true);
    expect(
      hasEffectiveImage({
        currentImage: image,
        isDeleted: true,
        pendingImage: undefined,
      }),
    ).toBe(false);
    expect(
      hasEffectiveImage({
        currentImage: undefined,
        isDeleted: false,
        pendingImage: undefined,
      }),
    ).toBe(false);
    expect(
      hasEffectiveImage({
        currentImage: undefined,
        isDeleted: true,
        pendingImage: { name: "x" } as LockedFile,
      }),
    ).toBe(true);
  });

  test("json entries and pasted field parsing handle arrays and primitives", () => {
    expect.hasAssertions();

    expect(jsonObjectEntries(undefined)).toStrictEqual([]);
    expect(jsonObjectEntries(null)).toStrictEqual([]);
    expect(jsonObjectEntries([1])).toStrictEqual([]);
    expect(jsonObjectEntries("text")).toStrictEqual([]);
    expect(jsonObjectEntries({ a: 1, b: "x" })).toStrictEqual([
      ["a", 1],
      ["b", "x"],
    ]);
    expect(
      pastedFieldsFrom({
        catalog_number: "C1",
        denomination: ["One", "Two"],
        serial: "S1",
      }),
    ).toStrictEqual({
      catalog_number: "C1",
      denomination: "One, Two",
      grade: "undefined",
      grading_company: "undefined",
      issue_date: "undefined",
      notes: "undefined",
      serial: "S1",
      url: "undefined",
      watermark: "undefined",
    });
    expect(
      pastedTagsFrom({
        tags: ["one", 2, "two"] as unknown as readonly string[],
      }),
    ).toStrictEqual(["one", "two"]);
    expect(pastedTagsFrom({ tags: "one" })).toStrictEqual([]);
    expect(pastedTagsFrom({})).toStrictEqual([]);
  });

  test("serializeEditorState normalizes changed parts and ignores unrelated keys", () => {
    expect.hasAssertions();

    const state = makeState({
      currentImages: [
        { localPath: "/b", type: "back", variant: "full" },
        { localPath: "/a", type: "front", variant: "full" },
      ],
      deletedSlots: {
        image_back_full: false,
        image_front_full: true,
        image_front_thumbnail: true,
      },
      destinationCollectionId: 2,
      form: { ...emptyNoteForm, denomination: "One" },
      generatedThumbnails: { back: false, front: true },
      pendingImages: {
        image_back_full: undefined,
        image_front_full: { name: "f", size: 3 },
      },
      pendingScrapedImages: {
        image_back_full: "https://x",
        image_front_thumbnail: "https://y",
      },
      positionMode: "before",
      positionReferenceId: 4,
      scrapeDetails: { grade: "VF" },
    });

    expect(JSON.parse(serializeEditorState(state))).toStrictEqual({
      deletedSlots: ["image_front_full", "image_front_thumbnail"],
      destinationCollectionId: 2,
      form: { ...emptyNoteForm, denomination: "One" },
      generatedThumbnails: { back: false, front: true },
      images: ["back:full:/b", "front:full:/a"],
      pendingImages: ["image_back_full::", "image_front_full:f:3"],
      pendingScrapedImages: ["image_back_full", "image_front_thumbnail"],
      positionMode: "before",
      positionReferenceId: 4,
      scrapeDetails: { grade: "VF" },
    });
  });

  test("buildNotePayload applies deleted, scraped, pending, and generated fields", () => {
    expect.hasAssertions();

    const file = { name: "upload.jpg", size: 10 } as LockedFile,
      payload = buildNotePayload(
        makeDraft({
          deletedSlots: {
            image_back_full: undefined,
            image_back_thumbnail: true,
            image_front_full: true,
          },
          form: { ...emptyNoteForm, catalog_number: "C1", tags: ["rare"] },
          generatedThumbnails: { back: true, front: true },
          pendingImages: { image_front_full: file },
          pendingScrapedImages: {
            image_back_thumbnail: "https://use",
            image_front_full: "https://ignore",
          },
          scrapeDetails: { grade: "VF" },
        }),
      );

    expect(payload).toMatchObject({
      catalog_number: "C1",
      delete_image_back_thumbnail: true,
      delete_image_front_full: true,
      generate_image_back_thumbnail_from_full: true,
      generate_image_front_thumbnail_from_full: true,
      image_back_thumbnail_url: "https://use",
      image_front_full: file,
      scraped_data: { grade: "VF" },
      tags: ["rare"],
    });
    expect(payload).not.toHaveProperty("delete_image_back_full");
    expect(payload).not.toHaveProperty("image_front_full_url");
  });

  test("validates save targets and builds cancel hrefs", () => {
    expect.hasAssertions();

    expect(validateNoteDraft({ targetCollectionId: undefined })).toBe(
      "Select a collection before saving the note.",
    );
    expect(validateNoteDraft({ targetCollectionId: 3 })).toBeUndefined();
    expect(collectionCancelHref(3)).toBe("/catalog/collections/3/view");
    expect(collectionCancelHref(undefined)).toBe("/catalog/collections");
    expect(baselineFor(true, "sig")).toBeUndefined();
    expect(baselineFor(false, "sig")).toBe("sig");
  });
});

describe("note form ordering and saving", () => {
  test("orders note ids for start, end, before, after, and missing references", async () => {
    expect.hasAssertions();

    await expect(
      orderNotesAfterSave({
        collectionId: 1,
        positionMode: "keep",
        positionReferenceId: undefined,
        savedNoteId: 9,
      }),
    ).resolves.toBeUndefined();
    expect(apiMocks.getNotes).not.toHaveBeenCalled();

    apiMocks.getNotes.mockResolvedValue({
      notes: [makeNote({ id: 1 }), makeNote({ id: 2 }), makeNote({ id: 3 })],
    });
    apiMocks.reorderNotes.mockImplementation((ids: readonly number[]) => {
      return {
        notes: ids.map((id) => makeNote({ id })),
      };
    });

    async function order(
      positionMode: "start" | "end" | "before" | "after",
      positionReferenceId?: number,
    ) {
      const result = await orderNotesAfterSave({
        collectionId: 1,
        positionMode,
        positionReferenceId,
        savedNoteId: 9,
      });
      return result?.map((note) => note.id);
    }

    await expect(order("start")).resolves.toStrictEqual([9, 1, 2, 3]);
    await expect(order("end")).resolves.toStrictEqual([1, 2, 3, 9]);
    await expect(order("before", 2)).resolves.toStrictEqual([1, 9, 2, 3]);
    await expect(order("after", 2)).resolves.toStrictEqual([1, 2, 9, 3]);
    await expect(order("after", 99)).resolves.toStrictEqual([1, 2, 3, 9]);
    await expect(order("before", undefined)).resolves.toStrictEqual([
      1, 2, 3, 9,
    ]);
    expect(apiMocks.getNotes).toHaveBeenCalledWith(1);
    expect(apiMocks.reorderNotes).toHaveBeenCalledWith([1, 2, 3, 9], 1);
  });

  test("saveNoteDraft creates, updates, reorders, and moves", async () => {
    expect.hasAssertions();

    const note = makeNote({ id: 4 }),
      draft = makeDraft({ form: { ...emptyNoteForm, denomination: "One" } });
    apiMocks.createNote.mockResolvedValue({ note });
    apiMocks.updateNote.mockResolvedValue({ note });
    apiMocks.moveNote.mockResolvedValue({ note });
    apiMocks.getNotes.mockResolvedValue({ notes: [note, makeNote({ id: 5 })] });
    apiMocks.reorderNotes.mockResolvedValue({
      notes: [makeNote({ id: 5 }), note],
    });

    await expect(
      saveNoteDraft({
        destinationCollectionId: undefined,
        draft,
        isCreateMode: true,
        movingToDifferentCollection: false,
        noteId: undefined,
        positionMode: "end",
        positionReferenceId: undefined,
        selectedCollectionId: 1,
        targetCollectionId: 2,
      }),
    ).resolves.toStrictEqual({
      moved: false,
      note,
      reorderedNotes: [makeNote({ id: 5 }), note],
    });
    expect(apiMocks.createNote).toHaveBeenCalledWith(
      expect.objectContaining({ denomination: "One" }),
      2,
    );

    apiMocks.reorderNotes.mockClear();

    await expect(
      saveNoteDraft({
        destinationCollectionId: 3,
        draft,
        isCreateMode: false,
        movingToDifferentCollection: false,
        noteId: "4",
        positionMode: "after",
        positionReferenceId: 5,
        selectedCollectionId: 1,
        targetCollectionId: 1,
      }),
    ).resolves.toMatchObject({ moved: false, note });
    expect(apiMocks.updateNote).toHaveBeenCalledWith(
      4,
      expect.objectContaining({ denomination: "One" }),
      1,
    );
    expect(apiMocks.reorderNotes).toHaveBeenCalledWith([5, 4], 1);

    apiMocks.reorderNotes.mockClear();

    await expect(
      saveNoteDraft({
        destinationCollectionId: 3,
        draft,
        isCreateMode: false,
        movingToDifferentCollection: true,
        noteId: 4,
        positionMode: "before",
        positionReferenceId: 7,
        selectedCollectionId: 1,
        targetCollectionId: 1,
      }),
    ).resolves.toStrictEqual({
      moved: true,
      note,
      reorderedNotes: undefined,
    });
    expect(apiMocks.moveNote).toHaveBeenCalledWith({
      collectionId: 1,
      id: 4,
      position: { mode: "before", referenceId: 7 },
      targetCollectionId: 3,
    });
    expect(apiMocks.reorderNotes).not.toHaveBeenCalled();

    await expect(
      saveNoteDraft({
        destinationCollectionId: undefined,
        draft,
        isCreateMode: false,
        movingToDifferentCollection: true,
        noteId: 4,
        positionMode: "end",
        positionReferenceId: undefined,
        selectedCollectionId: undefined,
        targetCollectionId: 1,
      }),
    ).rejects.toThrow("Select a collection before saving the note.");
  });

  test("loadEditorData loads note, tags, and notes only when applicable", async () => {
    expect.hasAssertions();

    const note = makeNote({ id: 7 });
    apiMocks.getNote.mockResolvedValue({ note });
    apiMocks.getTags.mockResolvedValue({ tags: [] });
    apiMocks.getNotes.mockResolvedValue({ notes: [note] });

    await expect(
      loadEditorData({
        noteId: 7,
        selectedCollectionId: 2,
        sourceCollectionSelected: true,
      }),
    ).resolves.toStrictEqual([{ note }, { tags: [] }, { notes: [note] }]);
    expect(apiMocks.getNote).toHaveBeenCalledWith(7, 2);
    expect(apiMocks.getTags).toHaveBeenCalledWith(2);

    apiMocks.getNote.mockClear();

    await expect(
      loadEditorData({
        noteId: undefined,
        selectedCollectionId: 2,
        sourceCollectionSelected: false,
      }),
    ).resolves.toStrictEqual([undefined, { tags: [] }, { notes: [] }]);
    await expect(
      loadEditorData({
        noteId: 0,
        selectedCollectionId: 2,
        sourceCollectionSelected: false,
      }),
    ).resolves.toStrictEqual([undefined, { tags: [] }, { notes: [] }]);
    await expect(
      loadEditorData({
        noteId: "",
        selectedCollectionId: 2,
        sourceCollectionSelected: false,
      }),
    ).resolves.toStrictEqual([undefined, { tags: [] }, { notes: [] }]);
    expect(apiMocks.getNote).not.toHaveBeenCalled();
  });

  test("createNoteFormLanding reports counts, calls success, and navigates", () => {
    expect.hasAssertions();

    const collections = [
        makeCollection({ id: 1, name: "Source", note_count: 2 }),
        makeCollection({ id: 2, name: "Target", note_count: 0 }),
      ],
      note = makeNote({ id: 8 });

    {
      const navigateSpy = vi.fn(),
        countSpy = vi.fn(),
        landing = createNoteFormLanding({
          collections,
          navigate: navigateSpy,
          onSaveSuccess: undefined,
          placement: { showCollectionAfterSave: true },
          selectedCollectionId: 1,
          setCollectionNoteCount: countSpy,
        });
      landing.landInCollection({
        collection: collections[1],
        collectionId: 2,
        intent: "return",
        message: "Moved to Target.",
        note,
        removing: true,
      });

      expect(countSpy).toHaveBeenCalledWith(1, 1);
      expect(countSpy).toHaveBeenCalledWith(2, 1);
      expect(navigateSpy).toHaveBeenCalledWith("/catalog/collections/2/view", {
        state: { highlightNoteIds: [8], toast: "Moved to Target." },
      });
    }
    {
      const navigateSpy = vi.fn(),
        countSpy = vi.fn(),
        success = vi.fn(),
        landing = createNoteFormLanding({
          collections,
          navigate: navigateSpy,
          onSaveSuccess: success,
          placement: { showCollectionAfterSave: false },
          selectedCollectionId: undefined,
          setCollectionNoteCount: countSpy,
        });
      landing.landInCollection({
        collection: collections[1],
        collectionId: 2,
        intent: "stay",
        message: "Saved",
        note,
      });

      expect(success).toHaveBeenCalledWith({
        collection: collections[1],
        intent: "stay",
        message: "Saved",
        note,
      });
      expect(navigateSpy).not.toHaveBeenCalled();

      landing.landInCollection({
        collection: undefined,
        collectionId: 99,
        intent: "return",
        message: "Other",
        note,
      });

      expect(success).toHaveBeenLastCalledWith({
        collection: undefined,
        intent: "return",
        message: "Other",
        note,
      });
    }
    {
      const navigateSpy = vi.fn(),
        landing = createNoteFormLanding({
          collections,
          navigate: navigateSpy,
          onSaveSuccess: undefined,
          placement: { showCollectionAfterSave: false },
          selectedCollectionId: 1,
          setCollectionNoteCount: vi.fn(),
        });
      landing.landInCollection({
        collection: collections[1],
        collectionId: 2,
        intent: "return",
        message: "Saved",
        note,
      });

      expect(navigateSpy).toHaveBeenCalledWith("/catalog/collections/2/view");

      navigateSpy.mockClear();
      landing.navigateAfterSave();

      expect(navigateSpy).toHaveBeenCalledWith("/catalog/collections/1/view");
    }
    {
      const navigateSpy = vi.fn(),
        landing = createNoteFormLanding({
          collections,
          navigate: navigateSpy,
          onSaveSuccess: undefined,
          placement: { showCollectionAfterSave: false },
          selectedCollectionId: undefined,
          setCollectionNoteCount: vi.fn(),
        });
      landing.navigateAfterSave();

      expect(navigateSpy).toHaveBeenCalledWith("/catalog/collections");
    }
    {
      const navigateSpy = vi.fn(),
        landing = createNoteFormLanding({
          collections,
          navigate: navigateSpy,
          onSaveSuccess: undefined,
          placement: { showCollectionAfterSave: false },
          selectedCollectionId: 1,
          setCollectionNoteCount: undefined as unknown as (
            id: number,
            count: number,
          ) => void,
        });
      landing.landInCollection({
        collection: collections[1],
        collectionId: 2,
        intent: "return",
        message: "Saved",
        note,
      });

      expect(navigateSpy).toHaveBeenCalledWith("/catalog/collections/2/view");
    }
  });
});

describe("note editor controller and navigation seams", () => {
  test("falls back to the end slot for unknown references and assigns location", () => {
    expect.hasAssertions();

    const notes = [makeNote({ id: 1 }), makeNote({ id: 2 })];

    expect(noteEditorControllerModule.createSlotFor(notes, 99, "before")).toBe(
      2,
    );
    expect(
      noteEditorControllerModule.createSlotFor(notes, undefined, "after"),
    ).toBe(2);
  });
});
