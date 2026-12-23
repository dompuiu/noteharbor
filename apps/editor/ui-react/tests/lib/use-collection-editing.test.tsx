import { type Location, MemoryRouter, useLocation } from "react-router-dom";
import { type Mock, describe, expect, test, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import type DomainTypes from "../../src/types/domain";
import type { JSX } from "react";
import deferred from "../support/deferred";
import fixturesModule from "../support/fixtures";
import useCollectionEditing from "../../src/lib/use-collection-editing";

var { makeCollection } = fixturesModule;

const BLANK_INPUT_WIDTH = 3,
  wrapper = ({
    children,
  }: {
    readonly children: LockedReactNode;
  }): JSX.Element => {
    const returnValue = (
      <MemoryRouter initialEntries={["/catalog/collections/1/view"]}>
        {children}
      </MemoryRouter>
    );
    return returnValue;
  },
  setup = function setup(overrides: Readonly<Record<string, unknown>> = {}): {
    options: {
      beginPendingCollection: Mock;
      collection: DomainTypes.Collection;
      collectionId: number;
      collections: DomainTypes.Collection[];
      confirm: Mock<() => Promise<boolean>>;
      confirmOpen: boolean;
      createCollection: Mock<() => Promise<DomainTypes.Collection>>;
      deleteCollection: Mock<() => Promise<{ nextCollectionId: undefined }>>;
      discardPendingCollection: Mock<() => boolean>;
      editMode: boolean;
      isNew: boolean;
      loadingCollections: boolean;
      pendingCollection: undefined;
      renameCollection: Mock<() => Promise<DomainTypes.Collection>>;
      toastHost: { current: { show: Mock } };
      updatePendingCollectionName: Mock;
    };
    result: {
      current: {
        editing: {
          changeName: (value: string) => void;
          changeNewCollectionName: (value: string) => void;
          commitName: () => void;
          deleting: boolean;
          dirty: boolean;
          handleCancel: () => void;
          handleDelete: () => Promise<void>;
          handleInlineDelete: () => Promise<void>;
          handleInlineRename: (name: string) => Promise<void>;
          handleNameKeyDown: (
            event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
          ) => void;
          handleSave: () => Promise<void>;
          nameDraft: string;
          nameError: string;
          nameFieldRef: LockedReferenceObject<LockedHTMLInputElement | null>;
          saveError: string;
          saving: boolean;
        };
        location: Location;
      };
    };
    toastShow: Mock;
    unmount: () => void;
  } {
    const collection = makeCollection({ id: 1, name: "Vault" }),
      toastShow = vi.fn(),
      options = {
        beginPendingCollection: vi.fn(),
        collection,
        collectionId: 1,
        collections: [collection],
        confirm: vi.fn(async () => {
          await Promise.resolve();
          return true;
        }),
        confirmOpen: false,
        createCollection: vi.fn(async () => {
          await Promise.resolve();
          return makeCollection({ id: 2 });
        }),
        deleteCollection: vi.fn(async () => {
          await Promise.resolve();
          return { nextCollectionId: undefined };
        }),
        discardPendingCollection: vi.fn(() => true),
        editMode: true,
        isNew: false,
        loadingCollections: false,
        pendingCollection: undefined,
        renameCollection: vi.fn(async () => {
          await Promise.resolve();
          return makeCollection();
        }),
        toastHost: { current: { show: toastShow } },
        updatePendingCollectionName: vi.fn(),
        ...overrides,
      },
      { result, unmount } = renderHook(
        () => {
          const returnValue = {
            editing: useCollectionEditing(options),
            location: useLocation(),
          };
          return returnValue;
        },
        { wrapper },
      );
    return { options, result, toastShow, unmount };
  },
  enterNameKey = function enterNameKey({
    blur,
    key,
    preventDefault,
    result,
  }: {
    readonly blur: () => void;
    readonly key: string;
    readonly preventDefault: () => void;
    readonly result: EditingResult;
  }): void {
    const input = document.createElement("input"),
      nativeEvent = new KeyboardEvent("keydown", { key });
    Reflect.set(input, "blur", blur);
    act(() => {
      result.current.editing.handleNameKeyDown({
        altKey: false,
        bubbles: true,
        cancelable: true,
        charCode: 0,
        code: "",
        ctrlKey: false,
        currentTarget: input,
        defaultPrevented: false,
        detail: 0,
        eventPhase: 0,
        getModifierState: () => false,
        isDefaultPrevented: () => false,
        isPropagationStopped: () => false,
        isTrusted: true,
        key,
        keyCode: 0,
        locale: "",
        location: 0,
        metaKey: false,
        nativeEvent,
        persist: () => {},
        preventDefault,
        repeat: false,
        shiftKey: false,
        stopPropagation: () => {},
        target: input,
        timeStamp: 0,
        type: "keydown",
        which: 0,
      });
    });
  },
  expectInvalidBlankName = function expectInvalidBlankName(
    result: EditingResult,
    preventDefault: () => void,
    blur: () => void,
  ): void {
    act(() => {
      result.current.editing.changeName(" ".repeat(BLANK_INPUT_WIDTH));
    });
    enterNameKey({
      blur,
      key: "Enter",
      preventDefault,
      result,
    });

    expect(preventDefault).toHaveBeenCalled();
    expect(blur).toHaveBeenCalled();
    expect(result.current.editing.nameError).toBe(
      "A collection name is required.",
    );
  },
  changeAndExpectName = function changeAndExpectName(
    result: EditingResult,
    value: string,
    expected: string,
  ): void {
    act(() => {
      result.current.editing.changeName(value);
    });

    expect(result.current.editing.nameDraft).toBe(expected);
  },
  commitAndExpectName = function commitAndExpectName(
    result: EditingResult,
    value: string,
    expected: string,
  ): void {
    act(() => {
      result.current.editing.changeName(value);
    });
    act(() => {
      result.current.editing.commitName();
    });

    expect(result.current.editing.nameDraft).toBe(expected);
  },
  expectEscapeKeepsCollection = function expectEscapeKeepsCollection(
    result: EditingResult,
    options: EditingOptions,
    blur: () => void,
  ): void {
    enterNameKey({
      blur,
      key: "Escape",
      preventDefault: vi.fn<() => void>(),
      result,
    });

    expect(result.current.location.pathname).toBe(
      "/catalog/collections/1/view",
    );
    expect(options.renameCollection.mock.calls[0]).toBeUndefined();
  },
  expectEmptyCollectionsCancel = function expectEmptyCollectionsCancel(): void {
    const empty = setup({
      collection: undefined,
      collections: [],
      discardPendingCollection: vi.fn(() => false),
      isNew: true,
    });
    act(() => {
      empty.result.current.editing.handleCancel();
    });

    expect(empty.result.current.location.pathname).toBe("/catalog/collections");
  },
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
    };

interface EditingView {
  readonly changeName: (value: string) => void;
  readonly commitName: () => void;
  readonly handleDelete: () => Promise<void>;
  readonly handleNameKeyDown: (
    event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
  ) => void;
  readonly nameDraft: string;
  readonly nameError: string;
}

interface EditingResultView {
  readonly current: {
    readonly editing: EditingView;
    readonly location: { readonly pathname: string };
  };
}

interface EditingOptionsView {
  readonly renameCollection: {
    readonly mock: { readonly calls: readonly unknown[] };
  };
}

type EditingSetup = Readonly<{
  readonly result: EditingResultView;
}>;
type EditingResult = EditingResultView;
type EditingOptions = EditingOptionsView;

describe("useCollectionEditing name draft", () => {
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

  test("tracks draft collection names through the provider", () => {
    expect.hasAssertions();

    const { result, options } = setup({
      collection: undefined,
      editMode: true,
      isNew: true,
      pendingCollection: { name: "Collection" },
    });

    act(() => {
      result.current.editing.changeNewCollectionName("New one");
    });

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

  test("delete skips without a collection or confirmation and reports failures", async () => {
    expect.hasAssertions();

    await expectDeleteWithoutCollectionSkips();
    await expectDeclinedDeleteSkips();
    await expectFailedDeleteReported();
  });

  test("a second delete while one is running is ignored", async () => {
    expect.hasAssertions();

    const pending = deferred<{ nextCollectionId: number | undefined }>(),
      { result, options } = setup({
        deleteCollection: vi.fn(async () => pending.promise),
      });

    let first = Promise.resolve();
    await act(async () => {
      first = result.current.editing.handleDelete();
      await Promise.resolve();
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
