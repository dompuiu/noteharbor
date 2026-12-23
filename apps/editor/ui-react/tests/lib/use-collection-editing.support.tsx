import { type Location, MemoryRouter, useLocation } from "react-router-dom";
import { type Mock, expect, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import type DomainTypes from "../../src/types/domain";
import type { JSX } from "react";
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
  useCollectionEditingSupport = {
    changeAndExpectName,
    commitAndExpectName,
    enterNameKey,
    expectEmptyCollectionsCancel,
    expectEscapeKeepsCollection,
    expectInvalidBlankName,
    setup,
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

type EditingResult = EditingResultView;
type EditingOptions = EditingOptionsView;

export default useCollectionEditingSupport;
