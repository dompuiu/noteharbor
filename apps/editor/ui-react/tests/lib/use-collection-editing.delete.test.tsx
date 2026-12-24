import { describe, expect, test, vi } from "vitest";
import { act } from "@testing-library/react";
import deferred from "../support/deferred";
import useCollectionEditingSupport from "./use-collection-editing.support";

interface EditingSetup {
  readonly result: {
    readonly current: {
      readonly editing: {
        readonly deleting: boolean;
        readonly handleDelete: () => Promise<void>;
      };
    };
  };
}

const { setup } = useCollectionEditingSupport,
  deleteEditing = async function deleteEditing(
    view: EditingSetup,
  ): Promise<void> {
    await act(async () => {
      await view.result.current.editing.handleDelete();
    });
  },
  expectDeleteWithoutCollectionSkips =
    async function expectDeleteWithoutCollectionSkips(): Promise<void> {
      const none = setup({ collection: undefined, isNew: false });
      await deleteEditing(none);

      expect(none.options.confirm).not.toHaveBeenCalled();

      none.unmount();
    },
  expectDeclinedDeleteSkips =
    async function expectDeclinedDeleteSkips(): Promise<void> {
      const declined = setup({
        confirm: vi.fn(async () => {
          await Promise.resolve();
          return false;
        }),
      });
      await deleteEditing(declined);

      expect(declined.options.deleteCollection).not.toHaveBeenCalled();

      declined.unmount();
    },
  expectFailedDeleteReported =
    async function expectFailedDeleteReported(): Promise<void> {
      const failing = setup({
        deleteCollection: vi.fn(async () => {
          await Promise.resolve();
          throw new Error("Delete failed.");
        }),
      });
      await deleteEditing(failing);

      expect(failing.result.current.editing.nameError).toBe("Delete failed.");
      expect(failing.result.current.editing.deleting).toBe(false);
    },
  pressDelete = async function pressDelete(view: EditingSetup): Promise<void> {
    await act(async () => {
      await view.result.current.editing.handleDelete();
    });
  },
  startPendingDelete = async function startPendingDelete(
    view: EditingSetup,
  ): Promise<{ readonly promise: Promise<void> }> {
    let promise = Promise.resolve();

    await act(async () => {
      promise = view.result.current.editing.handleDelete();
      await Promise.resolve();
    });

    expect(view.result.current.editing.deleting).toBe(true);

    return { promise };
  },
  registerMissingCollectionDeleteTest =
    function registerMissingCollectionDeleteTest(): void {
      test("requires a collection for inline rename and delete", async () => {
        expect.hasAssertions();

        const { result } = setup({ collection: undefined, isNew: false });

        await expect(
          result.current.editing.handleInlineRename("Name"),
        ).rejects.toThrow("That collection no longer exists.");
        await expect(
          result.current.editing.handleInlineDelete(),
        ).rejects.toThrow("That collection no longer exists.");
      });
    },
  registerInlineDeleteTest = function registerInlineDeleteTest(): void {
    test("inline delete lands on the returned neighbour", async () => {
      expect.hasAssertions();

      const { result, options } = setup({
        deleteCollection: vi.fn(async () => {
          await Promise.resolve();
          return { nextCollectionId: 7 };
        }),
      });
      await act(async () => {
        await result.current.editing.handleInlineDelete();
      });

      expect(options.deleteCollection).toHaveBeenCalledWith(1);
      expect(result.current.location.pathname).toBe(
        "/catalog/collections/7/view",
      );
    });
  },
  registerDeleteFailureTests = function registerDeleteFailureTests(): void {
    test("delete skips without a collection or confirmation and reports failures", async () => {
      expect.hasAssertions();

      await expectDeleteWithoutCollectionSkips();
      await expectDeclinedDeleteSkips();
      await expectFailedDeleteReported();
    });
  },
  registerSecondDeleteTest = function registerSecondDeleteTest(): void {
    test("a second delete while one is running is ignored", async () => {
      expect.hasAssertions();

      const pending = deferred<{ nextCollectionId: number | undefined }>(),
        { result, options } = setup({
          deleteCollection: vi.fn(async () => pending.promise),
        }),
        { promise } = await startPendingDelete({ result });
      await pressDelete({ result });

      expect(options.deleteCollection).toHaveBeenCalledTimes(1);

      await act(async () => {
        pending.resolve({ nextCollectionId: undefined });
        await promise;
      });
    });
  };

describe("useCollectionEditing save and delete", () => {
  registerMissingCollectionDeleteTest();
  registerInlineDeleteTest();
  registerDeleteFailureTests();
  registerSecondDeleteTest();
});
