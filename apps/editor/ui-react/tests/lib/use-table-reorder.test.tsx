import { act, waitFor } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import fixturesModule from "../support/fixtures";
import runWithSetupModule from "../support/run-with-setup";
import setupModule from "./use-table-reorder-harness";

const { api, MISSING_NOTE_ID } = vi.hoisted(() => {
    const returnValue = {
      MISSING_NOTE_ID: 999,
      api: {
        reorderNotes: vi.fn(),
      },
    };
    return returnValue;
  }),
  noopResolve = function noopResolve(): void {};

vi.mock("../../src/lib/api", () => {
  const returnValue = {
    default: {
      reorderNotes: api.reorderNotes,
    },
  };
  return returnValue;
});

{
  const { setup } = setupModule,
    { makeNote } = fixturesModule,
    deferReorderResponse = function deferReorderResponse(): (
      value: unknown,
    ) => void {
      let resolve: (value: unknown) => void = noopResolve;
      api.reorderNotes.mockReturnValueOnce(
        new Promise((resource) => {
          resolve = resource;
        }),
      );
      return resolve;
    },
    setupTest = function setupTest(): void {
      vi.clearAllMocks();
      api.reorderNotes.mockImplementation(async (ids: readonly number[]) => {
        await Promise.resolve();
        return {
          notes: ids.map((id, index) =>
            makeNote({ display_order: index + 1, id }),
          ),
        };
      });
    };

  describe("useTableReorder guards", () => {
    test("ignores invalid row reorders, selections, keyboard moves, and notches", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, () => {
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

      await runWithSetupModule(setupTest, () => {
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
        await waitFor(() => {
          expect(result.current.reorderLoading).toBe(true);
        });

        act(() => {
          result.current.handleSelectionReorder(1);
          void result.current.handleReorder(1, 2, "before");
        });

        expect(api.reorderNotes).toHaveBeenCalledTimes(1);

        act(() => {
          resolve({
            notes: [
              makeNote({ display_order: 1, id: 2 }),
              makeNote({ display_order: 2, id: 1 }),
              makeNote({ display_order: 3, id: 3 }),
            ],
          });
        });
        await waitFor(() => {
          expect(result.current.reorderLoading).toBe(false);
        });

        expect(options.setNotes).toHaveBeenCalled();
      });
    });
  });
}
