import { type Location, MemoryRouter, useLocation } from "react-router-dom";
import { type Mock, expect, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import type DomainTypes from "../../src/types/domain";
import type { JSX } from "react";
import fixturesModule from "../support/fixtures";
import keyboardModule from "./use-collection-editing.keyboard";
import useCollectionEditing from "../../src/lib/use-collection-editing";

var { makeCollection } = fixturesModule;

interface CollectionStateOptions {
  beginPendingCollection: Mock;
  collection: DomainTypes.Collection;
  collectionId: number;
  collections: DomainTypes.Collection[];
  confirmOpen: boolean;
  editMode: boolean;
  isNew: boolean;
  loadingCollections: boolean;
  pendingCollection: undefined;
  toastHost: { current: { show: Mock } };
  updatePendingCollectionName: Mock;
}

interface CollectionActionOptions {
  confirm: Mock<() => Promise<boolean>>;
  createCollection: Mock<() => Promise<DomainTypes.Collection>>;
  deleteCollection: Mock<() => Promise<{ nextCollectionId: undefined }>>;
  discardPendingCollection: Mock<() => boolean>;
  renameCollection: Mock<() => Promise<DomainTypes.Collection>>;
}

interface CollectionOptions
  extends CollectionStateOptions, CollectionActionOptions {}

interface CollectionEditingResult {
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
}

interface CollectionSetup {
  options: CollectionOptions;
  result: CollectionEditingResult;
  toastShow: Mock;
  unmount: () => void;
}

const { makeNameKeyEventFromDom } = keyboardModule,
  BLANK_INPUT_WIDTH = 3,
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
  emptyDeleteResult = function emptyDeleteResult(): {
    nextCollectionId: undefined;
  } {
    return { nextCollectionId: undefined };
  },
  makeResolvedFactory = function makeResolvedFactory<T>(
    create: () => T,
  ): Mock<() => Promise<T>> {
    return vi.fn(async () => {
      await Promise.resolve();
      return create();
    });
  },
  makeCollectionStateOptions = function makeCollectionStateOptions(
    collection: DomainTypes.Collection,
    readToast: () => Mock,
  ): CollectionStateOptions {
    return {
      beginPendingCollection: vi.fn(),
      collection,
      collectionId: 1,
      collections: [collection],
      confirmOpen: false,
      editMode: true,
      isNew: false,
      loadingCollections: false,
      pendingCollection: undefined,
      toastHost: { current: { show: readToast() } },
      updatePendingCollectionName: vi.fn(),
    };
  },
  makeCollectionActionOptions =
    function makeCollectionActionOptions(): CollectionActionOptions {
      return {
        confirm: makeResolvedFactory(() => true),
        createCollection: makeResolvedFactory(() => makeCollection({ id: 2 })),
        deleteCollection: makeResolvedFactory(emptyDeleteResult),
        discardPendingCollection: vi.fn(() => true),
        renameCollection: makeResolvedFactory(() => makeCollection()),
      };
    },
  makeCollectionOptions = function makeCollectionOptions(
    collection: DomainTypes.Collection,
    readToast: () => Mock,
    overrides: Readonly<Record<string, unknown>>,
  ): CollectionOptions {
    return {
      ...makeCollectionStateOptions(collection, readToast),
      ...makeCollectionActionOptions(),
      ...overrides,
    };
  },
  setup = function setup(
    overrides: Readonly<Record<string, unknown>> = {},
  ): CollectionSetup {
    const collection = makeCollection({ id: 1, name: "Vault" }),
      toastShow = vi.fn(),
      options = makeCollectionOptions(collection, () => toastShow, overrides),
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
    const event = makeNameKeyEventFromDom(blur, key, preventDefault);
    act(() => {
      result.current.editing.handleNameKeyDown(event);
    });
  },
  changeNameDraft = function changeNameDraft(
    result: EditingResult,
    value: string,
  ): void {
    act(() => {
      result.current.editing.changeName(value);
    });
  },
  expectInvalidBlankName = function expectInvalidBlankName(
    result: EditingResult,
    preventDefault: () => void,
    blur: () => void,
  ): void {
    changeNameDraft(result, " ".repeat(BLANK_INPUT_WIDTH));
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
    changeNameDraft(result, value);

    expect(result.current.editing.nameDraft).toBe(expected);
  },
  commitAndExpectName = function commitAndExpectName(
    result: EditingResult,
    value: string,
    expected: string,
  ): void {
    changeNameDraft(result, value);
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
