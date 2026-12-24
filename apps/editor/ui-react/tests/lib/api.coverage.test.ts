import { describe, expect, test } from "vitest";
import apiCoverageMutationsSupport from "./api.coverage.mutations.support";
import apiCoverageSupport from "./api.coverage.support";
import apiModule from "../../src/lib/api";
import fixturesModule from "../support/fixtures";
import runWithSetupModule from "../support/run-with-setup";

var { getNote, getNotes, updateNote } = apiModule,
  { makeNoteInput } = fixturesModule;

interface FetchCallOptions {
  readonly body?: unknown;
  readonly headers?: unknown;
  readonly method?: string;
}

interface FetchMockView {
  readonly mock: {
    readonly calls: readonly (readonly [
      url: string,
      options: FetchCallOptions,
    ])[];
  };
}

const {
    exerciseCollectionMutations,
    exerciseNoteMutations,
    expectIgnoredNonFileImageFields,
    submitJsonNoteUpdate,
    submitMultipartNote,
  } = apiCoverageMutationsSupport,
  {
    CLEAR_APP_DATA_CALL_INDEX,
    DELETE_COLLECTION_CALL_INDEX,
    FILTERED_COLLECTION_ID,
    GLOBAL_NOTE_ID,
    NOTE_ID,
    REORDERED_COLLECTION_IDS,
    REORDERED_NOTE_IDS,
    REORDER_COLLECTIONS_CALL_INDEX,
    SCOPED_COLLECTION_ID,
    SCOPED_NOTE_ID,
    UPDATE_OWNERSHIP_CALL_INDEX,
    UPDATE_TAGS_CALL_INDEX,
    requestUrls,
    requireFile,
    requireFormData,
    setupTest,
    stubJson,
  } = apiCoverageSupport,
  runMultipartText = async function runMultipartText(): Promise<void> {
    const fetchMock = await submitMultipartNote(),
      [[url, options]] = fetchMock.mock.calls,
      form = requireFormData(options.body);

    expect(url).toBe("/api/collections/7/notes");
    expect(options.method).toBe("POST");
    expect(options.headers).toBeUndefined();
    expect(form.get("scraped_data")).toBe(JSON.stringify({ catalog: "Fr. 1" }));
    expect(form.get("image_extra_url")).toBe(
      "https://example.invalid/extra.jpg",
    );
  },
  runMultipartImages = async function runMultipartImages(): Promise<void> {
    const fetchMock = await submitMultipartNote(),
      [[, options]] = fetchMock.mock.calls,
      form = requireFormData(options.body);

    // Jsdom returns a cross-realm array from FormData.getAll.
    // Copying it locally keeps the prototype check of toStrictEqual valid.
    expect([...form.getAll("tags")]).toStrictEqual(["silver", "rare"]);
    expect(form.get("image_front_full")).toBeInstanceOf(File);
    expect(requireFile(form.get("image_front_full")).name).toBe("front.png");
    expect(requireFile(form.get("image_back_full")).name).toBe(
      "image_back_full.png",
    );
    expect(form.has("image_front_thumbnail")).toBe(false);
  },
  runMultipartFlags = async function runMultipartFlags(): Promise<void> {
    const fetchMock = await submitMultipartNote(),
      [[, options]] = fetchMock.mock.calls,
      form = requireFormData(options.body);

    expect(form.get("delete_image_front_full")).toBe("true");
    expect(form.get("delete_image_back_full")).toBe("false");
    expect(form.get("generate_image_front_thumbnail_from_full")).toBe("true");
    expect(form.get("generate_image_back_thumbnail_from_full")).toBe("false");
  },
  runIgnoresNonFile = async function runIgnoresNonFile(): Promise<void> {
    const fetchMock = stubJson({ note: { id: 1 } }),
      payload = {
        ...makeNoteInput({ denomination: "20 lei" }),
        image_front_full: "stale-url",
        image_front_url: "https://example.invalid/front.jpg",
      };

    await updateNote(NOTE_ID, payload);

    expectIgnoredNonFileImageFields(fetchMock);
    await submitJsonNoteUpdate();
  },
  expectCollectionCreates = function expectCollectionCreates(
    fetchMock: FetchMockView,
  ): void {
    expect(fetchMock.mock.calls[0]).toStrictEqual([
      "/api/collections",
      {
        body: JSON.stringify({}),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      },
    ]);
    expect(fetchMock.mock.calls[1]).toStrictEqual([
      "/api/collections",
      {
        body: JSON.stringify({ name: "Vault" }),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      },
    ]);
  },
  expectCollectionUpdates = function expectCollectionUpdates(
    fetchMock: FetchMockView,
  ): void {
    expect(fetchMock.mock.calls[2]).toStrictEqual([
      "/api/collections/2",
      {
        body: JSON.stringify({ name: "Renamed" }),
        headers: { "Content-Type": "application/json" },
        method: "PUT",
      },
    ]);
  },
  expectCollectionDeletes = function expectCollectionDeletes(
    fetchMock: FetchMockView,
  ): void {
    expect(fetchMock.mock.calls[DELETE_COLLECTION_CALL_INDEX]).toStrictEqual([
      "/api/collections/3",
      { method: "DELETE" },
    ]);
    expect(fetchMock.mock.calls[REORDER_COLLECTIONS_CALL_INDEX]).toStrictEqual([
      "/api/collections/reorder",
      {
        body: JSON.stringify({ ids: REORDERED_COLLECTION_IDS }),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      },
    ]);
  },
  runCollectionMutations =
    async function runCollectionMutations(): Promise<void> {
      const fetchMock = await exerciseCollectionMutations();

      expectCollectionCreates(fetchMock);
      expectCollectionUpdates(fetchMock);
      expectCollectionDeletes(fetchMock);
    },
  runGetNotes = async function runGetNotes(): Promise<void> {
    const fetchMock = stubJson({ note: { id: 1 }, notes: [] });

    await getNotes();
    await getNotes(FILTERED_COLLECTION_ID, ["id", ""]);
    await getNote(GLOBAL_NOTE_ID);
    await getNote(SCOPED_NOTE_ID, SCOPED_COLLECTION_ID);

    expect(requestUrls(fetchMock)).toStrictEqual([
      "/api/notes",
      "/api/collections/4/notes?fields=id",
      "/api/notes/5",
      "/api/collections/8/notes/6",
    ]);
  },
  expectNoteReorderCalls = function expectNoteReorderCalls(
    fetchMock: FetchMockView,
  ): void {
    expect(fetchMock.mock.calls[0]).toStrictEqual([
      "/api/collections/7/notes/reorder",
      {
        body: JSON.stringify({ ids: REORDERED_NOTE_IDS }),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      },
    ]);
    expect(fetchMock.mock.calls[1]).toStrictEqual([
      "/api/collections/7/notes/4",
      { method: "DELETE" },
    ]);
  },
  runNoteMutationsReorder =
    async function runNoteMutationsReorder(): Promise<void> {
      const fetchMock = await exerciseNoteMutations();

      expectNoteReorderCalls(fetchMock);

      expect(fetchMock.mock.calls[2]).toStrictEqual([
        "/api/collections/7/notes/5/move",
        {
          body: JSON.stringify({
            position_mode: "before",
            position_reference_id: 6,
            target_collection_id: 9,
          }),
          headers: { "Content-Type": "application/json" },
          method: "POST",
        },
      ]);
    },
  expectTagCall = function expectTagCall(fetchMock: FetchMockView): void {
    expect(fetchMock.mock.calls[UPDATE_TAGS_CALL_INDEX]).toStrictEqual([
      "/api/collections/7/notes/tags",
      {
        body: JSON.stringify({
          add: ["a"],
          note_ids: [1, 2],
          remove: ["b"],
        }),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      },
    ]);
  },
  expectOwnershipAndClear = function expectOwnershipAndClear(
    fetchMock: FetchMockView,
  ): void {
    expect(fetchMock.mock.calls[UPDATE_OWNERSHIP_CALL_INDEX]).toStrictEqual([
      "/api/collections/7/notes/ownership",
      {
        body: JSON.stringify({ note_ids: [1, 2], owned: true }),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      },
    ]);
    expect(fetchMock.mock.calls[CLEAR_APP_DATA_CALL_INDEX]).toStrictEqual([
      "/api/archive/data",
      { method: "DELETE" },
    ]);
  },
  runNoteMutationsTags = async function runNoteMutationsTags(): Promise<void> {
    const fetchMock = await exerciseNoteMutations();

    expectTagCall(fetchMock);
    expectOwnershipAndClear(fetchMock);
  };

describe("note form payloads", () => {
  test("builds multipart note route with text fields", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runMultipartText);
  });

  test("builds multipart image fields and omits the thumbnail", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runMultipartImages);
  });
});

describe("note form image payloads", () => {
  test("builds multipart image flag fields", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runMultipartFlags);
  });

  test("ignores non-file image fields and uses JSON without file fields", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runIgnoresNonFile);
  });
});

describe("collection API calls", () => {
  test("create, rename, delete, and reorder collections", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runCollectionMutations);
  });

  test("getNotes and getNote hit the scoped or global route", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runGetNotes);
  });
});

describe("notes mutation API calls", () => {
  test("notes mutations send reorder, delete, and move requests", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runNoteMutationsReorder);
  });

  test("notes mutations send tag, ownership, and clear requests", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runNoteMutationsTags);
  });
});
