import { act, waitFor } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import fixturesModule from "../support/fixtures";
import runWithSetupModule from "../support/run-with-setup";
import setupModule from "./use-table-reorder-harness";

type ReorderController = ReturnType<
  typeof setupModule.setup
>["result"]["current"];

interface ReorderControllerView {
  readonly current: {
    readonly handleReorder: ReorderController["handleReorder"];
    readonly handleRowReorder: ReorderController["handleRowReorder"];
    readonly handleSelectionReorder: ReorderController["handleSelectionReorder"];
    readonly reorderLoading: ReorderController["reorderLoading"];
  };
}

const { api, MISSING_NOTE_ID } = vi.hoisted(() => {
    const returnValue = {
      MISSING_NOTE_ID: 999,
      api: {
        reorderNotes: vi.fn(),
      },
    };
    return returnValue;
  }),
  noopResolve = function noopResolve(): void {},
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
  const { setup } = setupModule,
    { makeNote } = fixturesModule,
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
    },
    verifyInvalidRowActions = function verifyInvalidRowActions(): void {
      const { result, options } = setup();
      act(() => {
        result.current.handleRowReorder(MISSING_NOTE_ID, 1);
        result.current.handleRowReorder(1, -1);
        result.current.handleSelectionReorder(1);
        result.current.handleUndoReorder();
      });

      expect(api.reorderNotes).not.toHaveBeenCalled();
      expect(options.setNotes).not.toHaveBeenCalled();
    },
    verifyInvalidReorderCalls = function verifyInvalidReorderCalls(): void {
      const { result } = setup();
      act(() => {
        void result.current.handleReorder(undefined, 2, "before");
        void result.current.handleReorder(MISSING_NOTE_ID, 2, "before");
        void result.current.handleReorder(1, 1, "before");
        void result.current.handleReorder(2, 1, "after");
      });

      expect(api.reorderNotes).not.toHaveBeenCalled();
    },
    verifyInvalidReorders = function verifyInvalidReorders(): void {
      verifyInvalidRowActions();
      verifyInvalidReorderCalls();
    },
    verifyNoFocusKeyboard = function verifyNoFocusKeyboard(): void {
      const noFocus = setup();
      act(() => {
        noFocus.focusedRowIdRef.current = undefined;
        noFocus.result.current.handleKeyboardReorder(1);
      });

      expect(api.reorderNotes).not.toHaveBeenCalled();
    },
    verifyNoKeyboardWithoutContext =
      function verifyNoKeyboardWithoutContext(): void {
        const noCollection = setup({ collectionId: undefined });
        act(() => {
          noCollection.result.current.handleKeyboardReorder(1);
          noCollection.result.current.handleRowReorder(1, 1);
          void noCollection.result.current.handleReorder(1, 2, "before");
        });

        expect(api.reorderNotes).not.toHaveBeenCalled();

        noCollection.unmount();
        verifyNoFocusKeyboard();
      },
    verifyInFlightCalls = async function verifyInFlightCalls(
      result: ReorderControllerView,
    ): Promise<void> {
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
    },
    finishInFlightReorder = async function finishInFlightReorder(
      result: ReorderControllerView,
      resolve: (value: unknown) => void,
    ): Promise<void> {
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
    },
    verifyInFlightBlocks =
      async function verifyInFlightBlocks(): Promise<void> {
        const resolve = deferReorderResponse(),
          { result, options } = setup();
        await verifyInFlightCalls(result);
        await finishInFlightReorder(result, resolve);

        expect(options.setNotes).toHaveBeenCalled();
      };

  describe("useTableReorder guards 1", () => {
    test("ignores invalid row reorders, selections, keyboard moves, and notches", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, verifyInvalidReorders);
    });

    test("does nothing for keyboard moves without a collection or focused row", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, verifyNoKeyboardWithoutContext);
    });
  });

  describe("useTableReorder guards 2", () => {
    test("blocks selection and drag reorders while a save is in flight", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, verifyInFlightBlocks);
    });
  });
}
