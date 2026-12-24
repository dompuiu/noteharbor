import { describe, expect, test, vi } from "vitest";
import { act } from "@testing-library/react";
import deferred from "../support/deferred";
import fixturesModule from "../support/fixtures";
import useCollectionEditingSupport from "./use-collection-editing.support";

const { expectEmptyCollectionsCancel, setup } = useCollectionEditingSupport,
  { makeCollection } = fixturesModule,
  saveNameChange = async function saveNameChange(
    result: {
      readonly current: {
        readonly editing: {
          readonly changeName: (value: string) => void;
          readonly handleSave: () => Promise<void>;
        };
      };
    },
    value: string,
  ): Promise<void> {
    act(() => {
      result.current.editing.changeName(value);
    });
    await act(async () => {
      await result.current.editing.handleSave();
    });
  },
  startPendingSave = async function startPendingSave(view: {
    readonly current: {
      readonly editing: { readonly handleSave: () => Promise<void> };
    };
  }): Promise<void> {
    let save = Promise.resolve();
    act(() => {
      save = view.current.editing.handleSave();
    });
    return save;
  },
  expectCancelStillSaving = function expectCancelStillSaving(result: {
    readonly current: {
      readonly editing: {
        readonly handleCancel: () => void;
        readonly saving: boolean;
      };
    };
  }): void {
    expect(result.current.editing.saving).toBe(true);

    act(() => {
      result.current.editing.handleCancel();
    });

    expect(result.current.editing.saving).toBe(true);
  },
  exerciseSaveIgnoredOutsideEdit =
    async function exerciseSaveIgnoredOutsideEdit(): Promise<void> {
      const view = setup({ editMode: false, isNew: false });
      await act(async () => {
        await view.result.current.editing.handleSave();
      });

      expect(view.options.renameCollection).not.toHaveBeenCalled();

      view.unmount();
    },
  exerciseBlankNameSaveRejected =
    async function exerciseBlankNameSaveRejected(): Promise<void> {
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
    },
  exerciseRenameFailure =
    async function exerciseRenameFailure(): Promise<void> {
      const { result, options } = setup();
      await saveNameChange(result, "Renamed");

      expect(options.renameCollection).toHaveBeenCalledWith(1, "Renamed");

      options.renameCollection.mockRejectedValueOnce(new Error("Save failed."));
      await saveNameChange(result, "Again");

      expect(result.current.editing.saveError).toBe("Save failed.");
    },
  exerciseDraftCreate = async function exerciseDraftCreate(): Promise<void> {
    const view = setup({ collection: undefined, isNew: true });
    await act(async () => {
      await view.result.current.editing.handleSave();
    });

    expect(view.options.createCollection).toHaveBeenCalledWith(undefined);

    view.unmount();
  },
  exerciseMissingCreatedId =
    async function exerciseMissingCreatedId(): Promise<void> {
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
    },
  exerciseCancelWhileSaving =
    async function exerciseCancelWhileSaving(): Promise<void> {
      const pending = deferred<ReturnType<typeof makeCollection>>(),
        { result, options } = setup({
          collection: undefined,
          createCollection: vi.fn(async () => pending.promise),
          isNew: true,
        }),
        save = startPendingSave(result);

      expectCancelStillSaving(result);

      await act(async () => {
        pending.resolve(makeCollection({ id: 9 }));
        await save;
      });

      expect(options.createCollection).toHaveBeenCalled();
    },
  exerciseDraftCancel = function exerciseDraftCancel(): void {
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
  },
  registerSaveGuardTest = function registerSaveGuardTest(): void {
    test("ignores save outside edit and with a blank name", async () => {
      expect.hasAssertions();

      await exerciseSaveIgnoredOutsideEdit();
      await exerciseBlankNameSaveRejected();
    });
  },
  registerRenameFailureTest = function registerRenameFailureTest(): void {
    test("renames an existing collection and catches a blank save error", async () => {
      expect.hasAssertions();

      await exerciseRenameFailure();
    });
  },
  registerDraftCreateTest = function registerDraftCreateTest(): void {
    test("creates a draft collection and reports a missing created id", async () => {
      expect.hasAssertions();

      await exerciseDraftCreate();
      await exerciseMissingCreatedId();
    });
  },
  registerCancelWhileSavingTest =
    function registerCancelWhileSavingTest(): void {
      test("cancel while saving is ignored until the save finishes", async () => {
        expect.hasAssertions();

        await exerciseCancelWhileSaving();
      });
    },
  registerDraftCancelTest = function registerDraftCancelTest(): void {
    test("cancelling a draft collection discards it and navigates", () => {
      expect.hasAssertions();

      exerciseDraftCancel();
    });
  };

describe("useCollectionEditing save and delete", () => {
  registerSaveGuardTest();
  registerRenameFailureTest();
  registerDraftCreateTest();
  registerCancelWhileSavingTest();
  registerDraftCancelTest();
});
