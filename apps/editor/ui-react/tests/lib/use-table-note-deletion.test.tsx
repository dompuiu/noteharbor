import { type Mock, describe, expect, test, vi } from "vitest";
import { act, fireEvent, render, renderHook } from "@testing-library/react";
import type DomainTypes from "../../src/types/domain";
import fixturesModule from "../support/fixtures";
import runWithSetupModule from "../support/run-with-setup";
import useTableNoteDeletion from "../../src/lib/use-table-note-deletion";

interface NoteDeletionOptions {
  readonly collectionId: number;
  readonly deferredRowFocusNoteIdRef: { current: number | undefined };
  readonly landFocusAfterDelete: Mock;
  readonly loadNotes: Mock<() => Promise<never[]>>;
  readonly notes: DomainTypes.Note[];
  readonly orderedNotes: DomainTypes.Note[];
  readonly pendingSlideshowLandingRef: { current: undefined };
  readonly requestConfirmation: Mock<(_options: unknown) => Promise<boolean>>;
  readonly selectedIdSet: Set<number>;
  readonly selectedIds: number[];
  readonly setActionError: Mock;
  readonly setNotes: Mock;
  readonly setSelectedIds: Mock;
  readonly slideshowNotes: DomainTypes.Note[];
}
type DeletionController = Readonly<ReturnType<typeof useTableNoteDeletion>>;
interface NoteDeletionSetup {
  readonly options: NoteDeletionOptions;
  readonly result: { readonly current: DeletionController };
}
const { api, DEFERRED_ROW_FOCUS_NOTE_ID } = vi.hoisted(() => {
    const returnValue = {
      DEFERRED_ROW_FOCUS_NOTE_ID: 5,
      api: {
        deleteNote: vi.fn(),
      },
    };
    return returnValue;
  }),
  expectSelectedFilterDropsDeleted =
    function expectSelectedFilterDropsDeleted(confirming: {
      readonly options: {
        readonly setSelectedIds: (
          updater:
            | readonly number[]
            | ((current: readonly number[]) => readonly number[]),
        ) => void;
      };
    }): void {
      const filterSelected = vi.mocked(confirming.options.setSelectedIds).mock
        .calls[0]?.[0];

      if (typeof filterSelected !== "function") {
        throw new TypeError("Expected a selection updater");
      }

      expect(filterSelected([1, 2])).toStrictEqual([2]);
    },
  loadNotes = async function loadNotes(): Promise<never[]> {
    await Promise.resolve();
    return [];
  },
  runDeleteNote = async function runDeleteNote(
    result: Readonly<NoteDeletionSetup>["result"],
    options?: { readonly fromSlideshow?: boolean },
  ): Promise<void> {
    await act(async () => {
      await result.current.handleDeleteNote(1, options);
    });
  },
  shouldConfirm = async function shouldConfirm(
    _options: unknown,
  ): Promise<boolean> {
    await Promise.resolve();
    return true;
  },
  shouldRefuse = async function shouldRefuse(
    _options: unknown,
  ): Promise<boolean> {
    await Promise.resolve();
    return false;
  };
vi.mock("../../src/lib/api", () => ({ default: api }));

{
  type ConfirmOptions = Parameters<
    Parameters<typeof useTableNoteDeletion>[0]["requestConfirmation"]
  >[0];
  const { makeImage, makeNote } = fixturesModule,
    note = makeNote({
      id: 1,
      images: [
        makeImage({
          localPath: "/thumb.jpg",
          type: "front",
          variant: "thumbnail",
        }),
      ],
    }),
    setupTest = function setupTest(
      registerCleanup: (cleanup: () => void) => void,
    ): void {
      registerCleanup(() => {
        Object.defineProperty(navigator, "clipboard", {
          configurable: true,
          value: undefined,
        });
      });
      vi.clearAllMocks();
      api.deleteNote.mockResolvedValue({ note });
    },
    createDefaultOptions =
      function createDefaultOptions(): NoteDeletionOptions {
        return {
          collectionId: 1,
          deferredRowFocusNoteIdRef: {
            current: DEFERRED_ROW_FOCUS_NOTE_ID,
          },
          landFocusAfterDelete: vi.fn(),
          loadNotes: vi.fn(loadNotes),
          notes: [note],
          orderedNotes: [note],
          pendingSlideshowLandingRef: { current: undefined },
          requestConfirmation: vi.fn(shouldConfirm),
          selectedIdSet: new Set([1]),
          selectedIds: [1],
          setActionError: vi.fn(),
          setNotes: vi.fn(),
          setSelectedIds: vi.fn(),
          slideshowNotes: [note],
        };
      },
    setup = function setup(
      overrides: Readonly<Record<string, unknown>> = {},
    ): NoteDeletionSetup {
      const options = { ...createDefaultOptions(), ...overrides },
        { result } = renderHook(() => useTableNoteDeletion(options));
      return { options, result };
    },
    deleteSlideshowOnly = async function deleteSlideshowOnly(
      shouldConfirmDelete: (options: ConfirmOptions) => Promise<boolean>,
    ): Promise<void> {
      const { result } = setup({
        notes: [],
        requestConfirmation: shouldConfirmDelete,
      });
      await runDeleteNote(result, { fromSlideshow: true });
    },
    confirmSingleDelete =
      async function confirmSingleDelete(): Promise<NoteDeletionSetup> {
        const confirming = setup();
        await runDeleteNote(confirming.result);
        return confirming;
      },
    expectThumbnailHidesOnError =
      function expectThumbnailHidesOnError(confirming: {
        readonly options: {
          readonly requestConfirmation: (
            options: ConfirmOptions,
          ) => Promise<boolean>;
        };
      }): void {
        const confirmation = vi.mocked(confirming.options.requestConfirmation)
            .mock.calls[0]?.[0],
          image = render(confirmation.children).container.querySelector("img");
        if (!image) {
          throw new Error("missing confirmation thumbnail");
        }
        fireEvent.error(image);

        expect(image).toHaveProperty("hidden", true);
      },
    runBulkDelete = async function runBulkDelete(
      result: Readonly<NoteDeletionSetup>["result"],
    ): Promise<void> {
      await act(async () => {
        await result.current.handleBulkDelete();
      });
    },
    verifyIgnoresEmptySelection =
      async function verifyIgnoresEmptySelection(): Promise<void> {
        const empty = setup({ selectedIds: [] }),
          declined = setup({
            requestConfirmation: vi.fn(shouldRefuse),
          });
        await runBulkDelete(empty.result);

        expect(api.deleteNote).not.toHaveBeenCalled();

        await runBulkDelete(declined.result);

        expect(api.deleteNote).not.toHaveBeenCalled();
      },
    verifyDeletesSelectedNotes =
      async function verifyDeletesSelectedNotes(): Promise<void> {
        const { result, options } = setup();
        await runBulkDelete(result);

        expect(api.deleteNote).toHaveBeenCalledWith(1, 1);
        expect(options.landFocusAfterDelete).toHaveBeenCalled();
        expect(options.setSelectedIds).toHaveBeenCalledWith([]);

        api.deleteNote.mockRejectedValueOnce(new Error("bulk failed"));
        await runBulkDelete(result);

        expect(options.deferredRowFocusNoteIdRef.current).toBeUndefined();
        expect(options.setActionError).toHaveBeenCalledWith("bulk failed");
      },
    verifySlideshowOnlyNote =
      async function verifySlideshowOnlyNote(): Promise<void> {
        const shouldConfirmDelete =
          vi.fn<(options: ConfirmOptions) => Promise<boolean>>(shouldRefuse);
        await deleteSlideshowOnly(shouldConfirmDelete);

        expect(shouldConfirmDelete).toHaveBeenCalled();
        expect(api.deleteNote).not.toHaveBeenCalled();

        {
          const confirming = await confirmSingleDelete();
          expectThumbnailHidesOnError(confirming);
          expectSelectedFilterDropsDeleted(confirming);
        }
      },
    verifyDeleteFailure =
      async function verifyDeleteFailure(): Promise<NoteDeletionSetup> {
        api.deleteNote.mockRejectedValueOnce(new Error("delete failed"));
        const deletion = setup();
        await act(async () => {
          const deleted = await deletion.result.current.handleDeleteNote(1);

          expect(deleted).toBe(false);
        });

        expect(deletion.options.setActionError).toHaveBeenCalledWith(
          "delete failed",
        );

        return deletion;
      },
    verifyCopyFailure = async function verifyCopyFailure(
      copyNoteDetails: (note: DomainTypes.Note) => Promise<void>,
      setActionError: (message: string) => unknown,
    ): Promise<void> {
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: {
          writeText: vi.fn(() => {
            throw new Error("denied");
          }),
        },
      });
      await act(async () => {
        await copyNoteDetails(note);
      });

      expect(setActionError).toHaveBeenCalledWith(
        "Could not copy note details to clipboard.",
      );
    },
    verifyDeleteAndClipboardFailures =
      async function verifyDeleteAndClipboardFailures(): Promise<void> {
        const deletion = await verifyDeleteFailure();
        await verifyCopyFailure(
          deletion.result.current.handleCopyNoteDetails,
          deletion.options.setActionError,
        );
      };

  describe("useTableNoteDeletion bulk delete 1", () => {
    test("ignores empty selection and declined confirmation", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, verifyIgnoresEmptySelection);
    });
  });

  describe("useTableNoteDeletion bulk delete 2", () => {
    test("deletes selected notes and clears the selection", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, verifyDeletesSelectedNotes);
    });
  });

  describe("useTableNoteDeletion single delete and copy 1", () => {
    test("finds a slideshow-only note and hides a broken thumbnail", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, verifySlideshowOnlyNote);
    });
  });

  describe("useTableNoteDeletion single delete and copy 2", () => {
    test("reports delete and clipboard failures", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, verifyDeleteAndClipboardFailures);
    });
  });
}
