/* oxlint-disable eslint/max-lines-per-function, eslint/max-lines, eslint/max-statements, vitest/max-expects, typescript/prefer-readonly-parameter-types -- Note API tests stub fetch/xhr and assert request shapes together. */
import { describe, expect, test, vi } from "vitest";
import type DomainTypes from "../src/types/domain";
import apiModule from "../src/lib/api";
import fixturesModule from "./support/fixtures";

const {
    createNote,
    deleteNote,
    getAllNotes,
    getNote,
    getNoteSiblings,
    getNotes,
    moveNote,
    moveNotes,
    reorderNotes,
    updateNote,
    updateNotesOwned,
    updateNotesTags,
  } = apiModule,
  { makeCollection, makeNote, makeNoteInput } = fixturesModule,
  NOTE_ID = 4,
  REORDER_NOTE_ID = 3,
  UPDATE_NOTE_ID = 5,
  SIBLING_NOTE_ID = 5,
  stubFetch = function stubFetch(body: unknown): ReturnType<typeof vi.fn> {
    const fetchMock = vi.fn(async (): Promise<unknown> => {
      await Promise.resolve();
      return {
        json: async (): Promise<unknown> => {
          await Promise.resolve();
          return body;
        },
        ok: true,
        status: 200,
      };
    });
    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
  },
  runRequests = async function runRequests(): Promise<void> {
    {
      const fetchMock = stubFetch({ notes: [] });
      await getNotes(2, ["id", "serial"]);

      expect(fetchMock).toHaveBeenCalledWith(
        "/api/collections/2/notes?fields=id,serial",
      );
    }
    {
      const fetchMock = stubFetch({ notes: [] });
      await getNotes();

      expect(fetchMock).toHaveBeenCalledWith("/api/notes");
    }
    {
      const fetchMock = stubFetch({ note: { id: 1 } });
      await getNote(NOTE_ID, 2);

      expect(fetchMock).toHaveBeenCalledWith("/api/collections/2/notes/4");
    }
    {
      const fetchMock = stubFetch({ note: { id: 4 } });
      await deleteNote(NOTE_ID);

      expect(fetchMock).toHaveBeenCalledWith("/api/notes/4", {
        body: undefined,
        headers: { "Content-Type": "application/json" },
        method: "DELETE",
      });
    }
    {
      const fetchMock = stubFetch({ notes: [] });
      await reorderNotes([REORDER_NOTE_ID, 1], 2);

      expect(fetchMock).toHaveBeenCalledWith(
        "/api/collections/2/notes/reorder",
        {
          body: JSON.stringify({ ids: [REORDER_NOTE_ID, 1] }),
          headers: { "Content-Type": "application/json" },
          method: "POST",
        },
      );
    }
    {
      const fetchMock = stubFetch({ note: { id: 4 } });
      await moveNote({
        collectionId: 2,
        id: 4,
        position: { mode: "after", referenceId: 7 },
        targetCollectionId: 3,
      });

      expect(fetchMock).toHaveBeenCalledWith(
        "/api/collections/2/notes/4/move",
        {
          body: JSON.stringify({
            position_mode: "after",
            position_reference_id: 7,
            target_collection_id: 3,
          }),
          headers: { "Content-Type": "application/json" },
          method: "POST",
        },
      );
    }
    {
      const fetchMock = stubFetch({ note: { id: 4 } });
      await moveNote({ collectionId: 2, id: 4, targetCollectionId: 3 });

      expect(fetchMock).toHaveBeenCalledWith(
        "/api/collections/2/notes/4/move",
        {
          body: '{"position_reference_id":null,"target_collection_id":3}',
          headers: { "Content-Type": "application/json" },
          method: "POST",
        },
      );
    }
    {
      const fetchMock = stubFetch({ notes: [] });
      await moveNotes({
        ids: [1, 2],
        position: { mode: "before", referenceId: 5 },
        sourceCollectionId: 2,
        targetCollectionId: 3,
      });

      expect(fetchMock).toHaveBeenCalledWith("/api/collections/2/notes/move", {
        body: JSON.stringify({
          note_ids: [1, 2],
          position_mode: "before",
          position_reference_id: 5,
          target_collection_id: 3,
        }),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });
    }
    {
      const fetchMock = stubFetch({ notes: [] });
      await moveNotes({
        ids: [1],
        sourceCollectionId: 2,
        targetCollectionId: 3,
      });

      expect(fetchMock).toHaveBeenCalledWith("/api/collections/2/notes/move", {
        body: '{"note_ids":[1],"position_reference_id":null,"target_collection_id":3}',
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });
    }
    {
      const fetchMock = stubFetch({ notes: [] });
      await updateNotesTags({
        add: ["new"],
        collectionId: 2,
        noteIds: [1, 2],
        remove: ["old"],
      });

      expect(fetchMock).toHaveBeenCalledWith("/api/collections/2/notes/tags", {
        body: JSON.stringify({
          add: ["new"],
          note_ids: [1, 2],
          remove: ["old"],
        }),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });
    }
    {
      const fetchMock = stubFetch({ notes: [] });
      await updateNotesOwned(2, [1, 2], true);

      expect(fetchMock).toHaveBeenCalledWith(
        "/api/collections/2/notes/ownership",
        {
          body: JSON.stringify({ note_ids: [1, 2], owned: true }),
          headers: { "Content-Type": "application/json" },
          method: "POST",
        },
      );
    }
    {
      const fetchMock = stubFetch({ note: { id: 1 } });
      await createNote(makeNoteInput({ catalog_number: "Fr. 1" }));

      expect(fetchMock).toHaveBeenCalledWith("/api/notes", {
        body: JSON.stringify(makeNoteInput({ catalog_number: "Fr. 1" })),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });
    }
    {
      const fetchMock = stubFetch({ note: { id: 1 } });
      await updateNote(UPDATE_NOTE_ID, makeNoteInput(), 2);

      expect(fetchMock).toHaveBeenCalledWith("/api/collections/2/notes/5", {
        body: JSON.stringify(makeNoteInput()),
        headers: { "Content-Type": "application/json" },
        method: "PUT",
      });
    }
    {
      const fetchMock = stubFetch({ note: { id: 1 } });
      await updateNote(UPDATE_NOTE_ID, makeNoteInput());

      expect(fetchMock).toHaveBeenCalledWith("/api/notes/5", {
        body: JSON.stringify(makeNoteInput()),
        headers: { "Content-Type": "application/json" },
        method: "PUT",
      });
    }
    {
      const fetchMock = stubFetch({ siblings: [makeNote({ id: 1 })] });

      await expect(getNoteSiblings(SIBLING_NOTE_ID)).resolves.toStrictEqual([
        makeNote({ id: 1 }),
      ]);
      expect(fetchMock).toHaveBeenCalledWith("/api/notes/5/siblings");
    }
    {
      const fetchMock = stubFetch({});

      await expect(getNoteSiblings(SIBLING_NOTE_ID)).resolves.toStrictEqual([]);
      expect(fetchMock).toHaveBeenCalledWith("/api/notes/5/siblings");
    }
  },
  runAllNotesFetch = async function runAllNotesFetch(): Promise<void> {
    {
      const fetchMock = stubFetch({ notes: [makeNote({ id: 1 })] });

      await expect(getAllNotes([])).resolves.toStrictEqual({ notes: [] });
      expect(fetchMock).not.toHaveBeenCalled();
    }
    {
      const fetchMock = stubFetch({
          notes: [
            makeNote({ collection_id: 1, id: 1 }),
            makeNote({ collection_id: 2, id: 2 }),
            makeNote({ collection_id: 99, id: 3 }),
          ],
        }),
        result = await getAllNotes(
          [
            makeCollection({ id: 1, name: "First" }),
            makeCollection({ id: 2, name: "Second" }),
          ],
          ["id", "serial"],
        );

      expect(fetchMock).toHaveBeenCalledWith(
        "/api/notes?scope=all&fields=id,serial,collection_id",
      );
      expect(result.notes).toMatchObject([
        {
          collection: "First",
          collection_id: 1,
          collection_name: "First",
          collection_order: 1,
          id: 1,
        },
        {
          collection: "Second",
          collection_id: 2,
          collection_name: "Second",
          collection_order: 2,
          id: 2,
        },
        {
          collection: "Unknown collection",
          collection_id: 99,
          collection_name: "Unknown collection",
          collection_order: 3,
          id: 3,
        },
      ]);
    }
    {
      const fetchMock = stubFetch({}),
        result = await getAllNotes(
          [makeCollection({ id: 1, name: "First" })],
          ["collection_id", "id"],
        );

      expect(fetchMock).toHaveBeenCalledWith(
        "/api/notes?scope=all&fields=collection_id,id",
      );
      expect(result.notes).toStrictEqual([]);
    }
    {
      const fetchMock = stubFetch({
        notes: [makeNote({ collection_id: 1, id: 1 })],
      });
      await getAllNotes([makeCollection({ id: 1, name: "First" })]);

      expect(fetchMock).toHaveBeenCalledWith("/api/notes?scope=all");
    }
  },
  readNullJson = function readNullJson(): DomainTypes.JsonValue {
    const value: unknown = JSON.parse("null");
    if (value === null) {
      return value;
    }
    throw new Error("Expected null JSON value");
  },
  requireFormData = function requireFormData(value: unknown): FormData {
    if (!(value instanceof FormData)) {
      throw new TypeError("Expected FormData body");
    }
    return value;
  },
  stubUploadFetch = function stubUploadFetch(): {
    readonly fetchMock: ReturnType<typeof vi.fn>;
    readonly sent: unknown[];
  } {
    const sent: unknown[] = [],
      fetchMock = vi.fn(async (_url: string, options?: RequestInit) => {
        await Promise.resolve();
        sent.push(options?.body);
        return {
          json: async (): Promise<unknown> => {
            await Promise.resolve();
            return { note: { id: 8 } };
          },
          ok: true,
          status: 200,
        };
      });
    vi.stubGlobal("fetch", fetchMock);
    return { fetchMock, sent };
  },
  runUploadWrite = async function runUploadWrite(): Promise<void> {
    const { fetchMock, sent } = stubUploadFetch(),
      frontFile = new File(["front"], "front.png", { type: "image/png" }),
      backBlob = new Blob(["back"], { type: "image/png" }),
      emptyNull = readNullJson(),
      payload = {
        ...makeNoteInput({
          catalog_number: "Fr. 1",
          denomination: undefined,
          scraped_data: { grade: "65" },
          tags: ["silver", "rare"],
        }),
        delete_image_back_full: false,
        delete_image_front_full: true,
        empty_null: emptyNull,
        generate_image_back_thumbnail_from_full: false,
        generate_image_front_thumbnail_from_full: true,
        image_back_full: backBlob,
        image_extra_url: "https://example.invalid/extra.jpg",
        image_front_full: frontFile,
        image_front_thumbnail: "https://example.invalid/thumb.jpg",
      },
      result = await createNote(payload, 2),
      form = requireFormData(sent[0]);

    expect(result).toStrictEqual({ note: { id: 8 } });
    expect(fetchMock).toHaveBeenCalledWith("/api/collections/2/notes", {
      body: form,
      method: "POST",
    });
    expect(sent).toHaveLength(1);
    expect(form).toBeInstanceOf(FormData);
    expect(form.get("catalog_number")).toBe("Fr. 1");
    expect(form.get("image_front_full")).toMatchObject({ name: "front.png" });
    expect(form.get("image_back_full")).toMatchObject({
      name: "image_back_full.png",
    });
    expect(form.has("image_front_thumbnail")).toBe(false);
    expect(form.get("delete_image_front_full")).toBe("true");
    expect(form.get("delete_image_back_full")).toBe("false");
    expect(form.get("generate_image_front_thumbnail_from_full")).toBe("true");
    expect(form.get("generate_image_back_thumbnail_from_full")).toBe("false");
    expect(form.get("image_extra_url")).toBe(
      "https://example.invalid/extra.jpg",
    );
    expect(form.get("scraped_data")).toBe('{"grade":"65"}');
    expect([...form.getAll("tags")].map(String)).toStrictEqual([
      "silver",
      "rare",
    ]);
    expect(form.has("denomination")).toBe(false);
    expect(form.has("empty_null")).toBe(false);

    {
      const urlUpload = stubUploadFetch();
      await createNote({
        ...makeNoteInput(),
        image_extra_url: "https://example.invalid/only-url.jpg",
      });

      expect(requireFormData(urlUpload.sent[0]).get("image_extra_url")).toBe(
        "https://example.invalid/only-url.jpg",
      );
    }

    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        await Promise.resolve();
        return {
          json: async (): Promise<unknown> => {
            await Promise.resolve();
            return { error: "database down" };
          },
          ok: false,
          status: 503,
        };
      }),
    );

    await expect(updateNote(2, payload)).rejects.toMatchObject({
      message: "database down",
      reason: "database",
    });
  };

describe("notes API calls", () => {
  test("sends read, reorder, move, tag, ownership and write requests", async () => {
    expect.hasAssertions();

    await runRequests();
  });

  test("fetches all notes with collection metadata and field projection", async () => {
    expect.hasAssertions();

    await runAllNotesFetch();
  });

  test("writes notes with uploads through form data", async () => {
    expect.hasAssertions();

    await runUploadWrite();
  });
});
