import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import type DomainTypes from "../../src/types/domain";
import fixturesModule from "../support/fixtures";
import runWithSetupModule from "../support/run-with-setup";
import useTableReorder from "../../src/lib/use-table-reorder";

const { api, MISSING_NOTE_ID, LAST_NOTE_ID, REORDER_SAVE_DEBOUNCE_MS } =
    vi.hoisted(() => {
      const returnValue = {
        LAST_NOTE_ID: 3,
        MISSING_NOTE_ID: 999,
        REORDER_SAVE_DEBOUNCE_MS: 250,
        api: {
          reorderNotes: vi.fn(),
        },
      };
      return returnValue;
    }),
  createPanelReferences = function createPanelReferences(
    initial: DomainTypes.Note[],
  ) {
    return {
      focusedRowIdRef: { current: 1 as number | undefined },
      notesCollectionIdRef: { current: 1 as number | undefined },
      notesRef: { current: initial },
      selectedIdsRef: { current: [] as number[] },
    };
  };

vi.mock("../../src/lib/api", () => {
  const returnValue = {
    default: {
      reorderNotes: api.reorderNotes,
    },
  };
  return returnValue;
});

{
  const { makeNote } = fixturesModule,
    notes = function notes() {
      return [
        makeNote({ display_order: 1, id: 1 }),
        makeNote({ display_order: 2, id: 2 }),
        makeNote({ display_order: 3, id: 3 }),
      ];
    },
    createReorderOptions = function createReorderOptions(
      initial: DomainTypes.Note[],
      overrides: Record<string, unknown>,
    ) {
      const {
          focusedRowIdRef,
          notesCollectionIdRef,
          notesRef,
          selectedIdsRef,
        } = createPanelReferences(initial),
        options = {
          collectionId: 1 as number | undefined,
          focusRowByNoteId: vi.fn(),
          focusedRowIdRef,
          notes: initial,
          notesCollectionIdRef,
          notesRef,
          reorderRail: true,
          selectedIdsRef,
          setActionError: vi.fn(),
          setNotes: vi.fn(
            (
              next:
                | DomainTypes.Note[]
                | ((current: DomainTypes.Note[]) => DomainTypes.Note[]),
            ) => {
              if (typeof next === "function") {
                notesRef.current = next(notesRef.current);
              } else {
                notesRef.current = next;
              }
            },
          ),
          ...overrides,
        };

      return {
        focusedRowIdRef,
        notesCollectionIdRef,
        notesRef,
        options,
        selectedIdsRef,
      };
    },
    setup = function setup(overrides: Record<string, unknown> = {}) {
      const initial = notes(),
        {
          focusedRowIdRef,
          notesCollectionIdRef,
          notesRef,
          options,
          selectedIdsRef,
        } = createReorderOptions(initial, overrides),
        { result, unmount } = renderHook(() =>
          useTableReorder(options as never),
        );

      return {
        focusedRowIdRef,
        notesCollectionIdRef,
        notesRef,
        options,
        result,
        selectedIdsRef,
        unmount,
      };
    },
    deferReorderResponse = function deferReorderResponse() {
      let resolve!: (value: unknown) => void;
      api.reorderNotes.mockReturnValueOnce(
        new Promise((resource) => {
          resolve = resource;
        }),
      );
      return resolve;
    },
    setupTest = function setupTest(): void {
      vi.clearAllMocks();
      api.reorderNotes.mockImplementation(async (ids: number[]) => {
        const returnValue = {
          notes: ids.map((id, index) =>
            makeNote({ display_order: index + 1, id }),
          ),
        };
        return returnValue;
      });
    };

  describe("useTableReorder guards", () => {
    test("ignores invalid row reorders, selections, keyboard moves, and notches", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const { result, options } = setup();

        act(() => {
          result.current.handleRowReorder(MISSING_NOTE_ID, 1);
          result.current.handleRowReorder(1, -1);
          result.current.handleSelectionReorder(1);
          result.current.handleUndoReorder();
        });

        expect(api.reorderNotes).not.toHaveBeenCalled();
        expect(options.setNotes).not.toHaveBeenCalled();

        act(() => {
          void result.current.handleReorder(undefined, 2, "before");
          void result.current.handleReorder(MISSING_NOTE_ID, 2, "before");
          void result.current.handleReorder(1, 1, "before");
          void result.current.handleReorder(2, 1, "after");
        });

        expect(api.reorderNotes).not.toHaveBeenCalled();
      });
    });

    test("does nothing for keyboard moves without a collection or focused row", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const noCollection = setup({ collectionId: undefined });
        act(() => {
          noCollection.result.current.handleKeyboardReorder(1);
          noCollection.result.current.handleRowReorder(1, 1);
          void noCollection.result.current.handleReorder(1, 2, "before");
        });

        expect(api.reorderNotes).not.toHaveBeenCalled();

        noCollection.unmount();

        {
          const noFocus = setup();
          act(() => {
            noFocus.focusedRowIdRef.current = undefined;
            noFocus.result.current.handleKeyboardReorder(1);
          });
        }

        expect(api.reorderNotes).not.toHaveBeenCalled();
      });
    });

    test("blocks selection and drag reorders while a save is in flight", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const resolve = deferReorderResponse(),
          { result, options } = setup();

        act(() => {
          result.current.handleRowReorder(1, 1);
        });
        await waitFor(() => expect(result.current.reorderLoading).toBe(true));

        act(() => {
          result.current.handleSelectionReorder(1);
          void result.current.handleReorder(1, 2, "before");
        });

        expect(api.reorderNotes).toHaveBeenCalledTimes(1);

        await act(async () => {
          resolve({
            notes: [
              makeNote({ display_order: 1, id: 2 }),
              makeNote({ display_order: 2, id: 1 }),
              makeNote({ display_order: 3, id: 3 }),
            ],
          });
        });
        await waitFor(() => expect(result.current.reorderLoading).toBe(false));

        expect(options.setNotes).toHaveBeenCalled();
      });
    });
  });

  describe("useTableReorder persistence", () => {
    test("saves a keyboard burst on unmount", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        vi.useFakeTimers();
        const { result, unmount, notesRef } = setup();

        act(() => {
          result.current.handleKeyboardReorder(1);
        });

        expect(notesRef.current.map((note) => note.id)).toStrictEqual([
          2,
          1,
          LAST_NOTE_ID,
        ]);

        unmount();

        expect(api.reorderNotes).toHaveBeenCalledWith([2, 1, LAST_NOTE_ID], 1);
      });
    });

    test("flushes a keyboard burst after the debounce and records undo", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        vi.useFakeTimers();
        const { result, options } = setup();

        act(() => {
          result.current.handleKeyboardReorder(1);
        });
        await act(async () => {
          vi.advanceTimersByTime(REORDER_SAVE_DEBOUNCE_MS);
          await Promise.resolve();
        });

        expect(api.reorderNotes).toHaveBeenCalledWith([2, 1, LAST_NOTE_ID], 1);
        expect(options.setNotes).toHaveBeenCalled();

        await act(async () => {
          vi.advanceTimersByTime(0);
        });

        expect(result.current.reorderAnnouncement).toBe(
          "Moved to position 2 of 3",
        );
      });
    });

    test("rolls back a failed keyboard save and drops queued moves", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        vi.useFakeTimers();
        const error = new Error("save failed");
        api.reorderNotes.mockRejectedValueOnce(error);
        {
          const { result, options, notesRef } = setup();

          act(() => {
            result.current.handleKeyboardReorder(1);
          });
          await act(async () => {
            vi.advanceTimersByTime(REORDER_SAVE_DEBOUNCE_MS);
            await Promise.resolve();
          });

          expect(notesRef.current.map((note) => note.id)).toStrictEqual([
            1,
            2,
            LAST_NOTE_ID,
          ]);
          expect(options.setActionError).toHaveBeenCalledWith("save failed");
        }
      });
    });

    test("commits a dragged order immediately", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const { result } = setup();

        await act(async () => {
          await result.current.handleReorder(1, LAST_NOTE_ID, "after");
        });

        expect(api.reorderNotes).toHaveBeenCalledWith([2, LAST_NOTE_ID, 1], 1);

        await act(async () => {
          await Promise.resolve();
        });

        await act(async () => {
          await result.current.handleReorder(LAST_NOTE_ID, 1, "after");
        });

        expect(api.reorderNotes).toHaveBeenLastCalledWith(
          [2, 1, LAST_NOTE_ID],
          1,
        );
      });
    });

    test("moves selection runs and skips blocked runs", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const { result, selectedIdsRef } = setup();

        selectedIdsRef.current = [1, 2];
        await act(async () => {
          result.current.handleSelectionReorder(1);
        });

        expect(api.reorderNotes).toHaveBeenCalledWith([LAST_NOTE_ID, 1, 2], 1);

        api.reorderNotes.mockClear();
        selectedIdsRef.current = [1, 2, LAST_NOTE_ID];
        await act(async () => {
          result.current.handleSelectionReorder(-1);
        });

        expect(api.reorderNotes).not.toHaveBeenCalled();
      });
    });
  });
}
