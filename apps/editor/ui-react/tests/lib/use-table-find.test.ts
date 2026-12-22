import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import type DomainTypes from "../../src/types/domain";
import fixturesModule from "../support/fixtures";
import runWithSetupModule from "../support/run-with-setup";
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
    overrides: Partial<DomainTypes.Note> = {},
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
  shortcut = function shortcut(overrides: Partial<KeyboardEvent> = {}): {
    event: KeyboardEvent;
    preventDefault: ReturnType<typeof vi.fn>;
  } {
    const preventDefault = vi.fn();

    return {
      event: {
        altKey: false,
        ctrlKey: false,
        key: "",
        metaKey: false,
        preventDefault,
        shiftKey: false,
        ...overrides,
      } as unknown as KeyboardEvent,
      preventDefault,
    };
  },
  setup = function setup(overrides: Partial<FindOptions> = {}) {
    const rows = [
        note(1, { denomination: "alpha" }),
        note(2, { denomination: "beta" }),
        note(ALPHABET_NOTE_ID, { denomination: "alphabet" }),
      ],
      onCloseFocus = vi.fn(),
      onRevealMatch = vi.fn(),
      onSearchAll = vi.fn(),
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
    result: ReturnType<typeof setup>["result"],
  ): void {
    expect(result.current.currentMatchId).toBe(1);
    expect(result.current.marksByNoteId.get(1)).toStrictEqual({
      denomination: ["alpha"],
    });
    expect(result.current.barProps.matchCount).toBe(2);
    expect(result.current.status).toBe(" · Find 1 of 2");
  },
  pressShortcut = function pressShortcut(
    result: ReturnType<typeof setup>["result"],
    overrides: Partial<KeyboardEvent>,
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
    result: ReturnType<typeof setup>["result"],
    query: string,
    expectedMatchId: number,
  ): Promise<void> {
    act(() => result.current.setQuery(query));
    await waitFor(() =>
      expect(result.current.currentMatchId).toBe(expectedMatchId),
    );
  };

type FindOptions = Parameters<typeof useTableFind>[0];

describe("useTableFind", () => {
  test("opens, searches the painted rows and marks the matches", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { result, input } = setup();

      act(() => result.current.open());

      expect(result.current.isOpen).toBe(true);

      await waitFor(() => expect(input).toHaveFocus());

      act(() => result.current.setQuery("alpha"));

      await waitFor(() => {
        const returnValue = expect(
          result.current.matches.map((entry) => entry.id),
        ).toStrictEqual([1, ALPHABET_NOTE_ID]);
        return returnValue;
      });

      expectAlphaSearchState(result);
    });
  });

  test("steps through matches with wrap-around", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { result } = setup();

      act(() => result.current.open());
      act(() => result.current.setQuery("alpha"));
      await waitFor(() => expect(result.current.matches).toHaveLength(2));

      act(() => result.current.step(1));

      expect(result.current.currentMatchId).toBe(ALPHABET_NOTE_ID);

      act(() => result.current.step(1));

      expect(result.current.currentMatchId).toBe(1);
    });
  });

  test("falls back to the first match when the current one disappears", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { result, rerender, props } = setup();

      act(() => result.current.open());
      act(() => result.current.setQuery("alpha"));
      await waitFor(() => expect(result.current.currentMatchId).toBe(1));

      {
        const nextRows = [note(ALPHABET_NOTE_ID, { denomination: "alphabet" })];

        rerender({ ...props, allRows: nextRows, rows: nextRows });
      }

      await waitFor(() =>
        expect(result.current.currentMatchId).toBe(ALPHABET_NOTE_ID),
      );
    });
  });

  test("close clears the query and hands the match id to the screen", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { result, onCloseFocus } = setup();

      act(() => result.current.open());
      act(() => result.current.setQuery("beta"));
      await waitFor(() => expect(result.current.currentMatchId).toBe(2));

      act(() => result.current.close());

      expect(onCloseFocus).toHaveBeenCalledWith(2);
      expect(result.current.isOpen).toBe(false);
      expect(result.current.query).toBe("");
      expect(result.current.matches).toStrictEqual([]);
    });
  });

  test("offers Search all only when the wider scope has a match", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const rows = [note(2, { denomination: "beta" })],
        allRows = [...rows, note(1, { denomination: "alpha" })],
        { result, input, onSearchAll } = setup({
          allRows,
          hasActiveFilters: true,
          rows,
        });

      act(() => result.current.open());
      act(() => result.current.setQuery("alpha"));
      await waitFor(() => expect(result.current.canSearchAll).toBe(true));

      act(() => result.current.searchAll());

      expect(onSearchAll).toHaveBeenCalledTimes(1);
      expect(result.current.currentMatchId).toBeUndefined();
      expect(input).toHaveFocus();
    });
  });

  test("does not offer Search all for a query nothing can match", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const rows = [note(2, { denomination: "beta" })],
        { result } = setup({ hasActiveFilters: true, rows });

      act(() => result.current.open());
      act(() => result.current.setQuery("nonsense"));

      await waitFor(() => expect(result.current.pending).toBe(false));

      expect(result.current.canSearchAll).toBe(false);
    });
  });

  test("handles ctrl+F, F3 and Escape", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { result, onCloseFocus } = setup();

      pressShortcut(result, { ctrlKey: true, key: "f" });

      expect(result.current.isOpen).toBe(true);

      await setFindQueryAndWait(result, "alpha", 1);

      pressShortcut(result, { key: "F3" });

      expect(result.current.currentMatchId).toBe(ALPHABET_NOTE_ID);

      pressShortcut(result, { key: "Escape" });

      expect(result.current.isOpen).toBe(false);
      expect(onCloseFocus).toHaveBeenCalledWith(ALPHABET_NOTE_ID);
    });
  });

  test("ignores keys it does not own", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { result } = setup();

      expect(result.current.handleShortcut(shortcut({ key: "a" }).event)).toBe(
        false,
      );
      expect(result.current.handleShortcut(shortcut({ key: "F3" }).event)).toBe(
        false,
      );
      expect(
        result.current.handleShortcut(shortcut({ key: "Escape" }).event),
      ).toBe(false);
    });
  });

  test("resets when the reset key changes", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { result, rerender, props } = setup({ resetKey: 1 });

      act(() => result.current.open());
      act(() => result.current.setQuery("alpha"));
      await waitFor(() => expect(result.current.matches).toHaveLength(2));

      rerender({ ...props, resetKey: 2 });

      expect(result.current.isOpen).toBe(false);
      expect(result.current.query).toBe("");
    });
  });
});
