import { type Mock, describe, expect, test, vi } from "vitest";
import { act, fireEvent, render, renderHook } from "@testing-library/react";
import type DomainTypes from "../../src/types/domain";
import fixturesModule from "../support/fixtures";
import runWithSetupModule from "../support/run-with-setup";
import useTableNoteDeletion from "../../src/lib/use-table-note-deletion";

const { api, DEFERRED_ROW_FOCUS_NOTE_ID } = vi.hoisted(() => {
    const returnValue = {
      DEFERRED_ROW_FOCUS_NOTE_ID: 5,
      api: {
        deleteNote: vi.fn(),
      },
    };
    return returnValue;
  }),
  runDeleteNote = async function runDeleteNote(
    result: {
      readonly current: {
        readonly handleDeleteNote: (
          noteId: number,
          options?: { readonly fromSlideshow?: boolean },
        ) => Promise<boolean>;
      };
    },
    options?: { readonly fromSlideshow?: boolean },
  ): Promise<void> {
    await act(async () => {
      await result.current.handleDeleteNote(1, options);
    });
  },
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
    setup = function setup(overrides: Readonly<Record<string, unknown>> = {}): {
      options: {
        collectionId: number;
        deferredRowFocusNoteIdRef: { current: number | undefined };
        landFocusAfterDelete: Mock;
        loadNotes: Mock<() => Promise<never[]>>;
        notes: DomainTypes.Note[];
        orderedNotes: DomainTypes.Note[];
        pendingSlideshowLandingRef: { current: undefined };
        requestConfirmation: Mock<(_options: unknown) => Promise<boolean>>;
        selectedIdSet: Set<number>;
        selectedIds: number[];
        setActionError: Mock;
        setNotes: Mock;
        setSelectedIds: Mock;
        slideshowNotes: DomainTypes.Note[];
      };
      result: {
        current: {
          handleBulkDelete: (reportWorkStarted?: () => void) => Promise<void>;
          handleCopyNoteDetails: (note: DomainTypes.Note) => Promise<void>;
          handleDeleteNote: (
            noteId: number,
            { fromSlideshow }?: { readonly fromSlideshow?: boolean },
          ) => Promise<boolean>;
        };
      };
    } {
      const options = {
        collectionId: 1,
        deferredRowFocusNoteIdRef: {
          current: DEFERRED_ROW_FOCUS_NOTE_ID as number | undefined,
        },
        landFocusAfterDelete: vi.fn(),
        loadNotes: vi.fn(async () => {
          await Promise.resolve();
          return [];
        }),
        notes: [note],
        orderedNotes: [note],
        pendingSlideshowLandingRef: { current: undefined },
        requestConfirmation: vi.fn(async (_options: unknown) => {
          await Promise.resolve();
          return true;
        }),
        selectedIdSet: new Set([1]),
        selectedIds: [1],
        setActionError: vi.fn(),
        setNotes: vi.fn(),
        setSelectedIds: vi.fn(),
        slideshowNotes: [note],
        ...overrides,
      };
      {
        const { result } = renderHook(() => useTableNoteDeletion(options));
        return { options, result };
      }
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
      async function confirmSingleDelete(): Promise<SetupResult> {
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
      };

  type SetupResult = ReturnType<typeof setup>;

  describe("useTableNoteDeletion bulk delete", () => {
    test("ignores empty selection and declined confirmation", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const empty = setup({ selectedIds: [] });
        await act(async () => {
          await empty.result.current.handleBulkDelete();
        });

        expect(api.deleteNote).not.toHaveBeenCalled();

        {
          const declined = setup({
            requestConfirmation: vi.fn(async () => {
              await Promise.resolve();
              return false;
            }),
          });
          await act(async () => {
            await declined.result.current.handleBulkDelete();
          });
        }

        expect(api.deleteNote).not.toHaveBeenCalled();
      });
    });

    test("deletes selected notes and clears the selection", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const { result, options } = setup();
        await act(async () => {
          await result.current.handleBulkDelete();
        });

        expect(api.deleteNote).toHaveBeenCalledWith(1, 1);
        expect(options.landFocusAfterDelete).toHaveBeenCalled();
        expect(options.setSelectedIds).toHaveBeenCalledWith([]);

        api.deleteNote.mockRejectedValueOnce(new Error("bulk failed"));
        await act(async () => {
          await result.current.handleBulkDelete();
        });

        expect(options.deferredRowFocusNoteIdRef.current).toBeUndefined();
        expect(options.setActionError).toHaveBeenCalledWith("bulk failed");
      });
    });
  });

  describe("useTableNoteDeletion single delete and copy", () => {
    test("finds a slideshow-only note and hides a broken thumbnail", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const shouldConfirmDelete = vi.fn<
          (options: ConfirmOptions) => Promise<boolean>
        >(async () => {
          await Promise.resolve();
          return false;
        });
        await deleteSlideshowOnly(shouldConfirmDelete);

        expect(shouldConfirmDelete).toHaveBeenCalled();
        expect(api.deleteNote).not.toHaveBeenCalled();

        {
          const confirming = await confirmSingleDelete();
          expectThumbnailHidesOnError(confirming);
          expectSelectedFilterDropsDeleted(confirming);
        }
      });
    });

    test("reports delete and clipboard failures", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        api.deleteNote.mockRejectedValueOnce(new Error("delete failed"));
        const { result, options } = setup();

        await act(async () => {
          const deleted = await result.current.handleDeleteNote(1);

          expect(deleted).toBe(false);
        });

        expect(options.setActionError).toHaveBeenCalledWith("delete failed");

        Object.defineProperty(navigator, "clipboard", {
          configurable: true,
          value: {
            writeText: vi.fn(() => {
              throw new Error("denied");
            }),
          },
        });
        await act(async () => {
          await result.current.handleCopyNoteDetails(note);
        });

        expect(options.setActionError).toHaveBeenCalledWith(
          "Could not copy note details to clipboard.",
        );
      });
    });
  });
}
