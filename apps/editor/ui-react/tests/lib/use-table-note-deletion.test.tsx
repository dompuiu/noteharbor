import { act, fireEvent, render, renderHook } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import type { ReactNode } from "react";
import fixturesModule from "../support/fixtures";
import runWithSetupModule from "../support/run-with-setup";
import useTableNoteDeletion from "../../src/lib/use-table-note-deletion";

let { makeImage, makeNote } = fixturesModule;

const { api, DEFERRED_ROW_FOCUS_NOTE_ID } = vi.hoisted(() => ({
  DEFERRED_ROW_FOCUS_NOTE_ID: 5,
  api: {
    deleteNote: vi.fn(),
  },
}));

vi.mock("../../src/lib/api", () => ({ default: api }));

{
  const note = makeNote({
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
    };

  let setup = function setup(overrides: Record<string, unknown> = {}) {
      const options = {
        collectionId: 1,
        deferredRowFocusNoteIdRef: {
          current: DEFERRED_ROW_FOCUS_NOTE_ID as number | undefined,
        },
        landFocusAfterDelete: vi.fn(),
        loadNotes: vi.fn(async () => []),
        notes: [note],
        orderedNotes: [note],
        pendingSlideshowLandingRef: { current: undefined },
        requestConfirmation: vi.fn(async (_options: unknown) => true),
        selectedIdSet: new Set([1]),
        selectedIds: [1],
        setActionError: vi.fn(),
        setNotes: vi.fn(),
        setSelectedIds: vi.fn(),
        slideshowNotes: [note],
        ...overrides,
      };
      {
        const { result } = renderHook(() =>
          useTableNoteDeletion(options as never),
        );
        return { options, result };
      }
    },
    runDeleteNote = async function runDeleteNote(
      result: SetupResult["result"],
      noteId: number,
      options: { fromSlideshow?: boolean } | undefined,
    ): Promise<void> {
      await act(async () => {
        await result.current.handleDeleteNote(noteId, options);
      });
    },
    deleteSlideshowOnly = async function deleteSlideshowOnly(
      requestConfirmation: ReturnType<typeof vi.fn>,
    ): Promise<void> {
      const { result } = setup({ notes: [], requestConfirmation });
      await runDeleteNote(result, 1, { fromSlideshow: true });
    },
    confirmSingleDelete =
      async function confirmSingleDelete(): Promise<SetupResult> {
        const confirming = setup();
        await runDeleteNote(confirming.result, 1, undefined);
        return confirming;
      },
    expectThumbnailHidesOnError = function expectThumbnailHidesOnError(
      confirming: SetupResult,
    ): void {
      const confirmation = confirming.options.requestConfirmation.mock
          .calls[0]?.[0] as {
          children?: ReactNode;
        },
        view = render(confirmation.children),
        image = view.container.querySelector("img")!;
      fireEvent.error(image);

      expect(image).toHaveProperty("hidden", true);
    },
    expectSelectedFilterDropsDeleted =
      function expectSelectedFilterDropsDeleted(confirming: SetupResult): void {
        const filterSelected = confirming.options.setSelectedIds.mock
          .calls[0]?.[0] as (ids: number[]) => number[];

        expect(filterSelected([1, 2])).toStrictEqual([2]);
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
            requestConfirmation: vi.fn(async () => false),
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
        const requestConfirmation = vi.fn(async (_options: unknown) => false);
        await deleteSlideshowOnly(requestConfirmation);

        expect(requestConfirmation).toHaveBeenCalled();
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
            writeText: vi.fn(async () => {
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
