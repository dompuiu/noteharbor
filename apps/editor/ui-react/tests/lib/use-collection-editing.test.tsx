import { describe, expect, test, vi } from "vitest";
import { act } from "@testing-library/react";
import useCollectionEditingSupport from "./use-collection-editing.support";

const {
    changeAndExpectName,
    commitAndExpectName,
    expectEscapeKeepsCollection,
    expectInvalidBlankName,
    setup,
  } = useCollectionEditingSupport,
  setupPendingCollection = function setupPendingCollection(): ReturnType<
    typeof setup
  > {
    return setup({
      collection: undefined,
      editMode: true,
      isNew: true,
      pendingCollection: { name: "Collection" },
    });
  },
  registerNameDraftTest = function registerNameDraftTest(): void {
    test("validates, commits, and cancels the name field", () => {
      expect.hasAssertions();

      const { result, options } = setup(),
        preventDefault = vi.fn<() => void>(),
        blur = vi.fn<() => void>();

      expectInvalidBlankName(result, preventDefault, blur);
      changeAndExpectName(result, "Vault", "Vault");
      commitAndExpectName(result, "  New Vault  ", "New Vault");

      expect(result.current.editing.dirty).toBe(true);

      commitAndExpectName(result, "Vault", "Vault");
      expectEscapeKeepsCollection(result, options, blur);
    });
  },
  registerCommitNoopTest = function registerCommitNoopTest(): void {
    test("commitName is a no-op without a collection or draft", () => {
      expect.hasAssertions();

      const { result } = setup({
        collection: undefined,
        editMode: true,
        isNew: false,
      });
      act(() => {
        result.current.editing.commitName();
      });

      expect(result.current.editing.nameDraft).toBe("Collection");
    });
  },
  registerDraftNameTest = function registerDraftNameTest(): void {
    test("tracks draft collection names through the provider", () => {
      expect.hasAssertions();

      const { result, options } = setupPendingCollection();

      act(() => {
        result.current.editing.changeNewCollectionName("New one");
      });

      expect(options.updatePendingCollectionName).toHaveBeenCalledWith(
        "New one",
      );
      expect(options.beginPendingCollection).toHaveBeenCalled();
      expect(result.current.editing.dirty).toBe(true);
    });
  };

describe("useCollectionEditing name draft", () => {
  registerNameDraftTest();
  registerCommitNoopTest();
  registerDraftNameTest();
});
