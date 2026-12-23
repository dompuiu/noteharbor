import { describe, expect, test, vi } from "vitest";
import { act } from "@testing-library/react";
import deferred from "../support/deferred";
import fixturesModule from "../support/fixtures";
import useCollectionEditingSupport from "./use-collection-editing.support";

const { expectEmptyCollectionsCancel, setup } = useCollectionEditingSupport,
  { makeCollection } = fixturesModule;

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
      act(() => {
        editing.result.current.editing.changeName(" ");
      });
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
    act(() => {
      result.current.editing.changeName("Renamed");
    });
    await act(async () => {
      await result.current.editing.handleSave();
    });

    expect(options.renameCollection).toHaveBeenCalledWith(1, "Renamed");

    options.renameCollection.mockRejectedValueOnce(new Error("Save failed."));
    act(() => {
      result.current.editing.changeName("Again");
    });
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
        createCollection: vi.fn(async () => {
          await Promise.resolve();
          return { id: undefined };
        }),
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
        createCollection: vi.fn(async () => pending.promise),
        isNew: true,
      });

    let save = Promise.resolve();
    act(() => {
      save = result.current.editing.handleSave();
    });

    expect(result.current.editing.saving).toBe(true);

    act(() => {
      result.current.editing.handleCancel();
    });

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
    act(() => {
      view.result.current.editing.handleCancel();
    });

    expect(view.options.discardPendingCollection).toHaveBeenCalled();
    expect(view.toastShow).toHaveBeenCalled();
    expect(view.result.current.location.pathname).toBe(
      "/catalog/collections/4/view",
    );

    view.unmount();
    expectEmptyCollectionsCancel();
  });
});
