import type { Dispatch, RefObject, SetStateAction } from "react";
import { type Mock, expect, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import type DomainTypes from "../../src/types/domain";
import fixturesModule from "../support/fixtures";
import tableColumnsModule from "../../src/lib/table-columns";
import useTableFind from "../../src/lib/use-table-find";

// The third row is the only one whose denomination contains "alpha".
const { dataColumns } = tableColumnsModule,
  { makeNote } = fixturesModule,
  setupTest = function setupTest(): void {
    document.body.replaceChildren();
  },
  ALPHABET_NOTE_ID = 3,
  note = function note(
    id: number,
    overrides: Readonly<Partial<DomainTypes.Note>> = {},
  ): DomainTypes.Note {
    return makeNote({
      catalog_number: "",
      denomination: `NOTE-${id}`,
      display_order: id,
      grade: "",
      grading_company: "",
      id,
      issue_date: "",
      serial: "",
      tags: [],
      ...overrides,
    });
  },
  // The pressed key and its `preventDefault` spy kept apart, so an assertion
  // Names the mock instead of reaching it through the KeyboardEvent method.
  shortcut = function shortcut(
    overrides: Readonly<Partial<LockedDOMKeyboardEvent>> = {},
  ): {
    event: KeyboardEvent;
    preventDefault: ReturnType<typeof vi.fn>;
  } {
    const event = new KeyboardEvent("keydown", {
      altKey: false,
      ctrlKey: false,
      key: "",
      metaKey: false,
      shiftKey: false,
      ...overrides,
    });

    return {
      event,
      preventDefault: vi.spyOn(event, "preventDefault"),
    };
  },
  setup = function setup(overrides: Readonly<Partial<FindOptions>> = {}): {
    input: HTMLInputElement;
    onCloseFocus: Mock;
    onRevealMatch: Mock;
    onSearchAll: Mock;
    props: {
      readonly allRows: readonly DomainTypes.Note[];
      readonly hasActiveFilters?: boolean;
      readonly onCloseFocus?: (noteId: number | undefined) => void;
      readonly onRevealMatch?: (noteId: number) => void;
      readonly onSearchAll?: () => void;
      readonly resetKey?: unknown;
      readonly rows: readonly DomainTypes.Note[];
      readonly searchColumns: readonly DomainTypes.TableColumn[];
    };
    rerender: (properties_?: {
      readonly allRows: readonly DomainTypes.Note[];
      readonly hasActiveFilters?: boolean;
      readonly onCloseFocus?: (noteId: number | undefined) => void;
      readonly onRevealMatch?: (noteId: number) => void;
      readonly onSearchAll?: () => void;
      readonly resetKey?: unknown;
      readonly rows: readonly DomainTypes.Note[];
      readonly searchColumns: readonly DomainTypes.TableColumn[];
    }) => void;
    result: {
      current: {
        barProps: {
          canSearchAll: boolean;
          currentIndex: number;
          filtersActive: boolean;
          inputRef: RefObject<HTMLInputElement | null>;
          matchCount: number;
          onClose: () => void;
          onQueryChange: Dispatch<SetStateAction<string>>;
          onSearchAll: () => void;
          onStep: (direction: number) => void;
          pending: boolean;
          query: string;
        };
        canSearchAll: boolean;
        close: () => void;
        currentIndex: number;
        currentMatchId: number | undefined;
        handleShortcut: (event: LockedDOMKeyboardEvent) => boolean;
        inputRef: RefObject<HTMLInputElement | null>;
        isOpen: boolean;
        marksByNoteId: Map<number, Record<string, readonly string[]>>;
        matches: readonly DomainTypes.Note[];
        open: () => void;
        pending: boolean;
        query: string;
        queryActive: boolean;
        searchAll: () => void;
        setQuery: Dispatch<SetStateAction<string>>;
        status: string;
        step: (direction: number) => void;
      };
    };
    unmount: () => void;
  } {
    const rows = [
        note(1, { denomination: "alpha" }),
        note(2, { denomination: "beta" }),
        note(ALPHABET_NOTE_ID, { denomination: "alphabet" }),
      ],
      onCloseFocus = vi.fn<(noteId: number | undefined) => void>(),
      onRevealMatch = vi.fn<(noteId: number) => void>(),
      onSearchAll = vi.fn<() => void>(),
      properties: FindOptions = {
        allRows: rows,
        hasActiveFilters: false,
        onCloseFocus,
        onRevealMatch,
        onSearchAll,
        rows,
        searchColumns: dataColumns,
        ...overrides,
      },
      view = renderHook((next) => useTableFind(next), {
        initialProps: properties,
      }),
      input = document.createElement("input");

    document.body.append(input);
    view.result.current.inputRef.current = input;

    return {
      ...view,
      input,
      onCloseFocus,
      onRevealMatch,
      onSearchAll,
      props: properties,
    };
  },
  expectAlphaSearchState = function expectAlphaSearchState(
    result: FindSearchResultView,
  ): void {
    expect(result.current.currentMatchId).toBe(1);
    expect(result.current.marksByNoteId.get(1)).toStrictEqual({
      denomination: ["alpha"],
    });
    expect(result.current.barProps.matchCount).toBe(2);
    expect(result.current.status).toBe(" · Find 1 of 2");
  },
  pressShortcut = function pressShortcut(
    result: FindShortcutResultView,
    overrides: Readonly<Partial<LockedDOMKeyboardEvent>>,
  ): void {
    const { event, preventDefault } = shortcut(overrides);
    let isHandled = false;

    act(() => {
      isHandled = result.current.handleShortcut(event);
    });

    expect(isHandled).toBe(true);
    expect(preventDefault).toHaveBeenCalled();
  },
  setFindQueryAndWait = async function setFindQueryAndWait(
    result: FindQueryResultView,
    query: string,
    expectedMatchId: number,
  ): Promise<void> {
    act(() => {
      result.current.setQuery(query);
    });
    await waitFor(() => {
      expect(result.current.currentMatchId).toBe(expectedMatchId);
    });
  },
  findHarness = {
    ALPHABET_NOTE_ID,
    expectAlphaSearchState,
    note,
    pressShortcut,
    setFindQueryAndWait,
    setup,
    setupTest,
    shortcut,
  };

type FindOptions = Parameters<typeof useTableFind>[0];

interface FindSearchResultView {
  readonly current: {
    readonly barProps: { readonly matchCount: number };
    readonly currentMatchId: number | undefined;
    readonly marksByNoteId: {
      readonly get: (
        noteId: number,
      ) => Readonly<Record<string, readonly string[]>> | undefined;
    };
    readonly status: string;
  };
}

interface FindShortcutResultView {
  readonly current: {
    readonly handleShortcut: (event: LockedDOMKeyboardEvent) => boolean;
  };
}

interface FindQueryResultView {
  readonly current: {
    readonly currentMatchId: number | undefined;
    readonly setQuery: (value: string) => void;
  };
}

export default findHarness;
