/* oxlint-disable eslint/init-declarations, eslint/max-lines, eslint/max-lines-per-function, eslint/max-statements, eslint/no-await-in-loop, eslint/no-magic-numbers, eslint/one-var, eslint/sort-imports, typescript/prefer-readonly-parameter-types, typescript/strict-void-return, vitest/max-expects, vitest/no-conditional-in-test, vitest/no-hooks, vitest/require-top-level-describe -- Placement hook tests cover destination loading, stale requests, tags, positions, and resets. */
import { beforeEach, describe, expect, test, vi } from "vitest";
import { render } from "@solidjs/testing-library";
import type { JSX } from "@solidjs/web";
import apiModule from "../src/lib/api";
import useNotePlacement from "../src/lib/use-note-placement";
import type DomainTypes from "../src/types/domain";
import fixturesModule from "./support/fixtures";
import solidHarness from "./support/solid-harness";

vi.mock("../src/lib/api", () => {
  const value = {
    default: {
      getNotes: vi.fn(),
      getTags: vi.fn(),
    },
  };
  return value;
});

const { getNotes, getTags } = apiModule,
  { makeCollection, makeNote, makeTag } = fixturesModule,
  { resolveStagedWrites } = solidHarness,
  collections = [
    makeCollection({ id: 1, name: "Default", note_count: 2 }),
    makeCollection({ id: 2, name: "Archive", note_count: 0 }),
  ],
  createDeferred = function createDeferred<T>(): {
    readonly promise: Promise<T>;
    readonly resolve: (value: T) => void;
    readonly reject: (error: unknown) => void;
  } {
    let resolve!: (value: T) => void, reject!: (error: unknown) => void;
    const promise = new Promise<T>((promiseResolve, promiseReject) => {
      resolve = promiseResolve;
      reject = promiseReject;
    });
    return { promise, reject, resolve };
  },
  settle = async function settle(): Promise<void> {
    for (let index = 0; index < 6; index += 1) {
      await resolveStagedWrites();
    }
  };

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getNotes).mockResolvedValue({ notes: [] });
  vi.mocked(getTags).mockResolvedValue({ tags: [] });
});

describe("note placement create mode", () => {
  test("resolves targets, positions, notes, destination loading, and same-collection restore", async () => {
    expect.hasAssertions();

    const setError = vi.fn(),
      setSuggestions = vi.fn();
    let model: ReturnType<typeof useNotePlacement> | undefined;
    const Harness = function Harness(): JSX.Element {
        model = useNotePlacement({
          collections,
          initialPositionMode: "before",
          initialPositionReferenceId: 7,
          isCreateMode: true,
          noteId: undefined,
          selectedCollectionId: 1,
          setError,
          setSuggestions,
        });
        return <div />;
      },
      { unmount } = render(() => <Harness />);
    await settle();
    const placement = model;
    if (!placement) {
      throw new Error("placement did not initialize");
    }

    expect(placement.captionCollection?.id).toBe(1);
    expect(placement.destinationCollectionId).toBe(1);
    expect(placement.destinationDiffers).toBe(false);
    expect(placement.hasTargetCollection).toBe(true);
    expect(placement.movingToDifferentCollection).toBe(false);
    expect(placement.positionMode).toBe("before");
    expect(placement.positionInvalid).toBe(false);
    expect(placement.positionReferenceId).toBe(7);
    expect(placement.showCollectionAfterSave).toBe(true);
    expect(placement.targetCollection?.id).toBe(1);
    expect(placement.targetCollectionId).toBe(1);
    expect(placement.destinationNotesError).toBe("");
    expect(placement.destinationNotesLoading).toBe(false);
    expect(placement.otherNotes).toStrictEqual([]);

    placement.setAllNotes([makeNote({ id: 1 }), makeNote({ id: 2 })]);
    placement.setPositionReferenceId(undefined);
    placement.handlePositionModeChange("after");
    await settle();

    expect(placement.positionMode).toBe("after");
    expect(placement.positionInvalid).toBe(true);

    placement.setPositionReferenceId(2);
    placement.setShowCollectionAfterSave(false);
    await settle();

    expect(placement.positionInvalid).toBe(false);
    expect(placement.showCollectionAfterSave).toBe(false);
    expect(placement.otherNotes).toHaveLength(2);

    const notesDeferred = createDeferred<{
      readonly notes: readonly DomainTypes.Note[];
    }>();
    vi.mocked(getNotes).mockReturnValueOnce(notesDeferred.promise);
    placement.handleDestinationCollectionChange(2);
    await settle();

    expect(getNotes).toHaveBeenCalledWith(2);
    expect(getTags).not.toHaveBeenCalled();
    expect(placement.destinationCollectionId).toBe(2);
    expect(placement.destinationDiffers).toBe(true);
    expect(placement.destinationNotesLoading).toBe(true);
    expect(placement.captionCollection?.id).toBe(2);
    expect(placement.targetCollection?.id).toBe(2);
    expect(placement.destinationNotesError).toBe("");

    notesDeferred.resolve({ notes: [makeNote({ id: 9 })] });
    await settle();

    expect(placement.destinationNotesLoading).toBe(false);
    expect(placement.otherNotes).toStrictEqual([
      expect.objectContaining({ id: 9 }),
    ]);

    // Stale request is ignored after switching back to the same collection.
    const staleDeferred = createDeferred<{
      readonly notes: readonly DomainTypes.Note[];
    }>();
    vi.mocked(getNotes).mockReturnValueOnce(staleDeferred.promise);
    placement.handleDestinationCollectionChange(2);
    await settle();

    expect(placement.destinationNotesLoading).toBe(true);

    placement.handleDestinationCollectionChange(1);
    await settle();

    expect(placement.destinationCollectionId).toBe(1);
    expect(placement.destinationNotesLoading).toBe(false);
    expect(placement.destinationNotesError).toBe("");
    expect(placement.positionMode).toBe("before");

    staleDeferred.resolve({ notes: [makeNote({ id: 44 })] });
    await settle();

    expect(placement.destinationNotesLoading).toBe(false);
    expect(placement.otherNotes).toStrictEqual([
      expect.objectContaining({ id: 1 }),
      expect.objectContaining({ id: 2 }),
    ]);

    // Destination notes failure surfaces both the field error and global error.
    vi.mocked(getNotes).mockRejectedValueOnce(new Error("notes failed"));
    placement.handleDestinationCollectionChange(2);
    await settle();

    expect(placement.destinationNotesError).toBe(
      "Could not load this collection’s notes.",
    );
    expect(placement.destinationNotesLoading).toBe(false);
    expect(setError).toHaveBeenCalledWith("notes failed");

    placement.reset();
    await settle();

    expect(placement.destinationCollectionId).toBe(1);
    expect(placement.positionMode).toBe("before");
    expect(placement.positionReferenceId).toBe(7);
    expect(placement.showCollectionAfterSave).toBe(true);
    expect(placement.destinationNotesError).toBe("");
    expect(placement.otherNotes).toStrictEqual([
      expect.objectContaining({ id: 1 }),
      expect.objectContaining({ id: 2 }),
    ]);

    unmount();
  });

  test("loads destination tags when no source collection is selected and swallows tag failures", async () => {
    expect.hasAssertions();

    const setError = vi.fn(),
      setSuggestions = vi.fn();
    let model: ReturnType<typeof useNotePlacement> | undefined;
    const Harness = function Harness(): JSX.Element {
        model = useNotePlacement({
          collections,
          initialPositionMode: "end",
          initialPositionReferenceId: undefined,
          isCreateMode: true,
          noteId: "",
          selectedCollectionId: undefined,
          setError,
          setSuggestions,
        });
        return <div />;
      },
      { unmount } = render(() => <Harness />);
    await settle();
    const placement = model;
    if (!placement) {
      throw new Error("placement did not initialize");
    }

    expect(placement.hasTargetCollection).toBe(false);
    expect(placement.captionCollection).toBeUndefined();
    expect(placement.targetCollection).toBeUndefined();

    const tagsDeferred = createDeferred<{
        readonly tags: readonly DomainTypes.Tag[];
      }>(),
      notesDeferred = createDeferred<{
        readonly notes: readonly DomainTypes.Note[];
      }>();
    vi.mocked(getNotes).mockReturnValueOnce(notesDeferred.promise);
    vi.mocked(getTags).mockReturnValueOnce(tagsDeferred.promise);
    placement.handleDestinationCollectionChange(2);
    await settle();

    expect(getTags).toHaveBeenCalledWith(2);
    expect(placement.destinationNotesLoading).toBe(true);

    tagsDeferred.resolve({
      tags: [makeTag({ name: "silver" }), makeTag({ name: "rare" })],
    });
    notesDeferred.resolve({ notes: [] });
    await settle();

    expect(setSuggestions).toHaveBeenCalledWith(["silver", "rare"]);
    expect(placement.destinationNotesLoading).toBe(false);
    expect(placement.hasTargetCollection).toBe(true);

    vi.mocked(getNotes).mockResolvedValueOnce({ notes: [] });
    vi.mocked(getTags).mockRejectedValueOnce(new Error("tags failed"));
    placement.handleDestinationCollectionChange(2);
    await settle();

    expect(placement.destinationNotesLoading).toBe(false);
    expect(placement.destinationNotesError).toBe("");

    // Outdated tag response does not overwrite suggestions.
    const staleTags = createDeferred<{
        readonly tags: readonly DomainTypes.Tag[];
      }>(),
      staleNotes = createDeferred<{
        readonly notes: readonly DomainTypes.Note[];
      }>();
    vi.mocked(getNotes).mockReturnValueOnce(staleNotes.promise);
    vi.mocked(getTags).mockReturnValueOnce(staleTags.promise);
    placement.handleDestinationCollectionChange(2);
    await settle();
    vi.mocked(getNotes).mockResolvedValueOnce({ notes: [] });
    vi.mocked(getTags).mockResolvedValueOnce({
      tags: [makeTag({ name: "new" })],
    });
    placement.handleDestinationCollectionChange(2);
    await settle();
    staleTags.resolve({ tags: [makeTag({ name: "stale" })] });
    staleNotes.resolve({ notes: [makeNote({ id: 90 })] });
    await settle();

    expect(setSuggestions).toHaveBeenLastCalledWith(["new"]);
    expect(placement.otherNotes).toStrictEqual([]);

    unmount();
  });
});

describe("note placement edit mode", () => {
  test("keeps position, filters own note, reports moves, and resets", async () => {
    expect.hasAssertions();

    const setError = vi.fn(),
      setSuggestions = vi.fn();
    let model: ReturnType<typeof useNotePlacement> | undefined;
    const Harness = function Harness(): JSX.Element {
        model = useNotePlacement({
          collections,
          initialPositionMode: "start",
          initialPositionReferenceId: 4,
          isCreateMode: false,
          noteId: 5,
          selectedCollectionId: 1,
          setError,
          setSuggestions,
        });
        return <div />;
      },
      { unmount } = render(() => <Harness />);
    await settle();
    const placement = model;
    if (!placement) {
      throw new Error("placement did not initialize");
    }

    expect(placement.positionMode).toBe("keep");
    expect(placement.positionReferenceId).toBeUndefined();
    expect(placement.captionCollection?.id).toBe(1);

    placement.setAllNotes([makeNote({ id: 5 }), makeNote({ id: 6 })]);
    await settle();

    expect(placement.otherNotes).toStrictEqual([
      expect.objectContaining({ id: 6 }),
    ]);

    vi.mocked(getNotes).mockResolvedValueOnce({ notes: [makeNote({ id: 8 })] });
    placement.handleDestinationCollectionChange(2);
    await settle();

    expect(placement.movingToDifferentCollection).toBe(true);
    expect(placement.destinationDiffers).toBe(true);
    expect(placement.captionCollection?.id).toBe(1);
    expect(placement.targetCollectionId).toBe(2);
    expect(placement.otherNotes).toStrictEqual([
      expect.objectContaining({ id: 8 }),
    ]);

    placement.handleDestinationCollectionChange(1);
    await settle();

    expect(placement.positionMode).toBe("keep");
    expect(placement.movingToDifferentCollection).toBe(false);
    expect(placement.destinationNotesLoading).toBe(false);
    expect(placement.destinationNotesError).toBe("");

    placement.setShowCollectionAfterSave(false);
    placement.handlePositionModeChange("end");
    placement.handleDestinationCollectionChange(2);
    await settle();
    placement.reset();
    await settle();

    expect(placement.positionMode).toBe("keep");
    expect(placement.positionReferenceId).toBeUndefined();
    expect(placement.destinationCollectionId).toBe(1);
    expect(placement.showCollectionAfterSave).toBe(true);
    expect(placement.otherNotes).toStrictEqual([
      expect.objectContaining({ id: 6 }),
    ]);

    unmount();
  });

  test("handles a stale notes rejection without reporting an error", async () => {
    expect.hasAssertions();

    const setError = vi.fn(),
      setSuggestions = vi.fn();
    let model: ReturnType<typeof useNotePlacement> | undefined;
    const Harness = function Harness(): JSX.Element {
        model = useNotePlacement({
          collections,
          initialPositionMode: "end",
          initialPositionReferenceId: undefined,
          isCreateMode: true,
          noteId: undefined,
          selectedCollectionId: 1,
          setError,
          setSuggestions,
        });
        return <div />;
      },
      { unmount } = render(() => <Harness />);
    await settle();
    const placement = model;
    if (!placement) {
      throw new Error("placement did not initialize");
    }
    const staleDeferred = createDeferred<{
      readonly notes: readonly DomainTypes.Note[];
    }>();
    vi.mocked(getNotes).mockReturnValueOnce(staleDeferred.promise);
    placement.handleDestinationCollectionChange(2);
    await settle();
    placement.handleDestinationCollectionChange(1);
    await settle();
    staleDeferred.reject(new Error("late failure"));
    await settle();

    expect(setError).not.toHaveBeenCalled();
    expect(placement.destinationNotesLoading).toBe(false);
    expect(placement.destinationNotesError).toBe("");

    unmount();
  });
});
