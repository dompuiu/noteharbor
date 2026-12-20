import type { ReactNode } from "react";
import { act, renderHook } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { describe, expect, test, vi } from "vitest";
import { deferred } from "../test/deferred";
import { makeCollection } from "../test/fixtures";
import { useCollectionEditing } from "./useCollectionEditing";

const setup = function setup(overrides: Record<string, unknown> = {}) {
  const collection = makeCollection({ id: 1, name: "Vault" }),
    toastShow = vi.fn(),
    options = {
      beginPendingCollection: vi.fn(),
      collection,
      collectionId: 1,
      collections: [collection],
      confirm: vi.fn(async () => true),
      confirmOpen: false,
      createCollection: vi.fn(async () => makeCollection({ id: 2 })),
      deleteCollection: vi.fn(async () => ({ nextCollectionId: undefined })),
      discardPendingCollection: vi.fn(() => true),
      editMode: true,
      isNew: false,
      loadingCollections: false,
      pendingCollection: undefined,
      renameCollection: vi.fn(async () => makeCollection()),
      toastHost: { current: { show: toastShow } },
      updatePendingCollectionName: vi.fn(),
      ...overrides,
    },
    wrapper = ({ children }: { children: ReactNode }) => (
      <MemoryRouter initialEntries={["/catalog/collections/1/view"]}>
        {children}
      </MemoryRouter>
    ),
    { result, unmount } = renderHook(
      () => ({
        editing: useCollectionEditing(options as never),
        location: useLocation(),
      }),
      { wrapper },
    );
  return { options, result, toastShow, unmount };
};

describe("useCollectionEditing name draft", () => {
  test("validates, commits, and cancels the name field", () => {
    expect.hasAssertions();

    const { result, options } = setup(),
      preventDefault = vi.fn(),
      blur = vi.fn();

    act(() => result.current.editing.changeName("   "));
    act(() =>
      result.current.editing.handleNameKeyDown({
        currentTarget: { blur },
        key: "Enter",
        preventDefault,
      } as never),
    );

    expect(preventDefault).toHaveBeenCalled();
    expect(blur).toHaveBeenCalled();
    expect(result.current.editing.nameError).toBe(
      "A collection name is required.",
    );

    act(() => result.current.editing.changeName("Vault"));

    expect(result.current.editing.nameDraft).toBe("Vault");

    act(() => result.current.editing.changeName("  New Vault  "));
    act(() => result.current.editing.commitName());

    expect(result.current.editing.nameDraft).toBe("New Vault");
    expect(result.current.editing.dirty).toBe(true);

    act(() => result.current.editing.changeName("Vault"));
    act(() => result.current.editing.commitName());

    expect(result.current.editing.nameDraft).toBe("Vault");

    act(() =>
      result.current.editing.handleNameKeyDown({
        currentTarget: { blur },
        key: "Escape",
        preventDefault: vi.fn(),
        stopPropagation: vi.fn(),
      } as never),
    );

    expect(result.current.location.pathname).toBe(
      "/catalog/collections/1/view",
    );
    expect(options.renameCollection).not.toHaveBeenCalled();
  });

  test("commitName is a no-op without a collection or draft", () => {
    expect.hasAssertions();

    const { result } = setup({
      collection: undefined,
      editMode: true,
      isNew: false,
    });
    act(() => result.current.editing.commitName());

    expect(result.current.editing.nameDraft).toBe("Collection");
  });

  test("tracks draft collection names through the provider", () => {
    expect.hasAssertions();

    const { result, options } = setup({
      collection: undefined,
      editMode: true,
      isNew: true,
      pendingCollection: { name: "Collection" },
    });

    act(() => result.current.editing.changeNewCollectionName("New one"));

    expect(options.updatePendingCollectionName).toHaveBeenCalledWith("New one");
    expect(options.beginPendingCollection).toHaveBeenCalled();
    expect(result.current.editing.dirty).toBe(true);
  });
});

describe("useCollectionEditing save and delete", () => {
  test("ignores save outside edit and with a blank name", async () => {
    expect.hasAssertions();

    const view = setup({ editMode: false, isNew: false });
    await act(async () => {
      await view.result.current.editing.handleSave();
    });

    expect(view.options.renameCollection).not.toHaveBeenCalled();

    view.unmount();
    {
      const editing = setup();
      act(() => editing.result.current.editing.changeName(" "));
      await act(async () => {
        await editing.result.current.editing.handleSave();
      });

      expect(editing.result.current.editing.nameError).toBe(
        "A collection name is required.",
      );
    }
  });

  test("renames an existing collection and catches a blank save error", async () => {
    expect.hasAssertions();

    const { result, options } = setup();
    act(() => result.current.editing.changeName("Renamed"));
    await act(async () => {
      await result.current.editing.handleSave();
    });

    expect(options.renameCollection).toHaveBeenCalledWith(1, "Renamed");

    options.renameCollection.mockRejectedValueOnce(new Error("Save failed."));
    act(() => result.current.editing.changeName("Again"));
    await act(async () => {
      await result.current.editing.handleSave();
    });

    expect(result.current.editing.saveError).toBe("Save failed.");
  });

  test("creates a draft collection and reports a missing created id", async () => {
    expect.hasAssertions();

    const view = setup({ collection: undefined, isNew: true });
    await act(async () => {
      await view.result.current.editing.handleSave();
    });

    expect(view.options.createCollection).toHaveBeenCalledWith(undefined);

    view.unmount();
    {
      const broken = setup({
        collection: undefined,
        createCollection: vi.fn(async () => ({ id: undefined })),
        isNew: true,
      });
      await act(async () => {
        await broken.result.current.editing.handleSave();
      });

      expect(broken.result.current.editing.saveError).toBe(
        "Could not save the collection.",
      );
    }
  });

  test("cancel while saving is ignored until the save finishes", async () => {
    expect.hasAssertions();

    const pending = deferred<ReturnType<typeof makeCollection>>(),
      { result, options } = setup({
        collection: undefined,
        createCollection: vi.fn(() => pending.promise),
        isNew: true,
      });

    let save!: Promise<void>;
    act(() => {
      save = result.current.editing.handleSave();
    });

    expect(result.current.editing.saving).toBe(true);

    act(() => result.current.editing.handleCancel());

    expect(result.current.editing.saving).toBe(true);

    await act(async () => {
      pending.resolve(makeCollection({ id: 9 }));
      await save;
    });

    expect(options.createCollection).toHaveBeenCalled();
  });

  test("cancelling a draft collection discards it and navigates", () => {
    expect.hasAssertions();

    const view = setup({
      collection: undefined,
      collections: [makeCollection({ id: 4 })],
      isNew: true,
    });
    act(() => view.result.current.editing.handleCancel());

    expect(view.options.discardPendingCollection).toHaveBeenCalled();
    expect(view.toastShow).toHaveBeenCalled();
    expect(view.result.current.location.pathname).toBe(
      "/catalog/collections/4/view",
    );

    view.unmount();
    {
      const empty = setup({
        collection: undefined,
        collections: [],
        discardPendingCollection: vi.fn(() => false),
        isNew: true,
      });
      act(() => empty.result.current.editing.handleCancel());

      expect(empty.result.current.location.pathname).toBe(
        "/catalog/collections",
      );
    }
  });

  test("requires a collection for inline rename and delete", async () => {
    expect.hasAssertions();

    const { result } = setup({ collection: undefined, isNew: false });

    await expect(
      result.current.editing.handleInlineRename("Name"),
    ).rejects.toThrow("That collection no longer exists.");
    await expect(result.current.editing.handleInlineDelete()).rejects.toThrow(
      "That collection no longer exists.",
    );
  });

  test("inline delete lands on the returned neighbour", async () => {
    expect.hasAssertions();

    const { result, options } = setup({
      deleteCollection: vi.fn(async () => ({ nextCollectionId: 7 })),
    });
    await act(async () => {
      await result.current.editing.handleInlineDelete();
    });

    expect(options.deleteCollection).toHaveBeenCalledWith(1);
    expect(result.current.location.pathname).toBe(
      "/catalog/collections/7/view",
    );
  });

  test("delete skips without a collection or confirmation and reports failures", async () => {
    expect.hasAssertions();

    const none = setup({ collection: undefined, isNew: false });
    await act(async () => {
      await none.result.current.editing.handleDelete();
    });

    expect(none.options.confirm).not.toHaveBeenCalled();

    none.unmount();

    {
      const declined = setup({ confirm: vi.fn(async () => false) });
      await act(async () => {
        await declined.result.current.editing.handleDelete();
      });

      expect(declined.options.deleteCollection).not.toHaveBeenCalled();

      declined.unmount();
    }

    {
      const failing = setup({
        deleteCollection: vi.fn(async () => {
          throw new Error("Delete failed.");
        }),
      });
      await act(async () => {
        await failing.result.current.editing.handleDelete();
      });

      expect(failing.result.current.editing.nameError).toBe("Delete failed.");
      expect(failing.result.current.editing.deleting).toBe(false);
    }
  });

  test("a second delete while one is running is ignored", async () => {
    expect.hasAssertions();

    const pending = deferred<{ nextCollectionId: number | undefined }>(),
      { result, options } = setup({
        deleteCollection: vi.fn(() => pending.promise),
      });

    let first!: Promise<void>;
    await act(async () => {
      first = result.current.editing.handleDelete();
    });

    expect(result.current.editing.deleting).toBe(true);

    await act(async () => {
      await result.current.editing.handleDelete();
    });

    expect(options.deleteCollection).toHaveBeenCalledTimes(1);

    await act(async () => {
      pending.resolve({ nextCollectionId: undefined });
      await first;
    });
  });
});
