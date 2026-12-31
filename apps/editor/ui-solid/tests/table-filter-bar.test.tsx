/* oxlint-disable eslint/max-lines-per-function, eslint/max-lines, eslint/max-statements, eslint/sort-imports, eslint/no-magic-numbers, eslint/class-methods-use-this, vitest/max-expects, vitest/padding-around-all, typescript/prefer-readonly-parameter-types, unicorn/no-null -- Filter bar tests cover menu, draft commit modes, anchored tag suggestions, chips, edit and outside clicks. */
import TableFilterBar, {
  type TableFilterBarHandle,
} from "../src/components/table-filter-bar";
import { describe, expect, test, vi } from "vitest";
import { fireEvent, screen } from "@solidjs/testing-library";
import type { JSX } from "@solidjs/web";
import { createSignal } from "solid-js";
import FakeResizeObserver from "./support/fake-resize-observer";
import fixturesModule from "./support/fixtures";
import renderInRouter from "./support/render-in-router";
import solidHarness from "./support/solid-harness";
import tableColumnsModule from "../src/lib/table-columns";

type FilterCondition = ReturnType<typeof fixturesModule.makeCondition>;
type FilterColumn = NonNullable<
  ReturnType<typeof tableColumnsModule.getTableColumn>
>;
type ConditionsUpdater =
  | readonly FilterCondition[]
  | ((current: readonly FilterCondition[]) => readonly FilterCondition[]);
type ConditionSignal = ReturnType<typeof createSignal<FilterCondition[]>>;
type ColumnSignal = ReturnType<typeof createSignal<FilterColumn[]>>;
type WidthSignal = ReturnType<typeof createSignal<number | undefined>>;
type BooleanSignal = ReturnType<typeof createSignal<boolean>>;
type TagSignal = ReturnType<typeof createSignal<string[]>>;

class FakeIntersectionObserver implements IntersectionObserver {
  public static instances: FakeIntersectionObserver[] = [];
  public readonly root: Element | Document | null = null;
  public readonly rootMargin = "0px";
  public readonly scrollMargin = "0px";
  public readonly thresholds: readonly number[] = [];
  public readonly callback: IntersectionObserverCallback;
  public readonly observed: Element[] = [];
  public disconnected = false;

  public constructor(callback: IntersectionObserverCallback) {
    this.callback = callback;
    FakeIntersectionObserver.instances.push(this);
  }

  public observe(element: Element): void {
    this.observed.push(element);
  }

  public unobserve(element: Element): void {
    this.observed.splice(this.observed.indexOf(element), 1);
  }

  public disconnect(): void {
    this.disconnected = true;
  }

  public takeRecords(): IntersectionObserverEntry[] {
    return [];
  }

  public notify(): void {
    this.callback([], this);
  }
}

interface FilterBarHarness {
  readonly conditions: ConditionSignal[0];
  readonly handleRef: LockedReferenceObject<TableFilterBarHandle | null>;
  readonly onConditionsChange: (updater: ConditionsUpdater) => void;
  readonly onFirstRow: () => void;
  readonly rendered: ReturnType<typeof renderInRouter>;
  readonly setAvailableWidth: WidthSignal[1];
  readonly setColumns: ColumnSignal[1];
  readonly setConditions: ConditionSignal[1];
  readonly setHasRows: BooleanSignal[1];
  readonly setTagNames: TagSignal[1];
}

const EXPECTED_CHIP_COUNT = 3,
  NARROW_FILTER_WIDTH = 60,
  WIDE_FILTER_WIDTH = 1000,
  { getTableColumn } = tableColumnsModule,
  { makeCondition } = fixturesModule,
  { flushStagedWrites } = solidHarness,
  missingValue = function missingValue(): null {
    const found = document.querySelector(".table-filter-bar-missing-element");
    if (found instanceof Element) {
      throw new TypeError("Expected missing selector to match no element");
    }
    return found;
  },
  requireColumn = function requireColumn(key: string): FilterColumn {
    const column = getTableColumn(key);
    if (column === undefined) {
      throw new TypeError(`Missing table column: ${key}`);
    }
    return column;
  },
  initialConditionsFor = function initialConditionsFor(
    initialConditions: readonly FilterCondition[] | undefined,
  ): FilterCondition[] {
    if (initialConditions === undefined) {
      return [];
    }
    return [...initialConditions];
  },
  hasAlphaTagCondition = function hasAlphaTagCondition(
    conditions: readonly FilterCondition[],
  ): boolean {
    return conditions.some(
      (condition) => condition.field === "tags" && condition.value === "alpha",
    );
  },
  searchColumns = [requireColumn("serial"), requireColumn("tags")],
  renderFilterBar = function renderFilterBar(
    options: Readonly<{
      readonly columns?: readonly FilterColumn[];
      readonly initialConditions?: readonly FilterCondition[];
      readonly initialWidth?: number;
      readonly onEscape?: () => void;
      readonly popoverClassName?: string;
    }> = {},
  ): FilterBarHarness {
    const [conditions, setConditions] = createSignal<FilterCondition[]>(
        initialConditionsFor(options.initialConditions),
      ),
      [availableWidth, setAvailableWidth] = createSignal<number | undefined>(
        options.initialWidth,
      ),
      [hasRows, setHasRows] = createSignal(true),
      [tagNames, setTagNames] = createSignal(["alpha", "beta", "alpine"]),
      [columns, setColumns] = createSignal<FilterColumn[]>([
        ...(options.columns ?? searchColumns),
      ]),
      onConditionsChange = vi.fn<(updater: ConditionsUpdater) => void>(
        (updater) => {
          setConditions((current) => {
            if (typeof updater === "function") {
              return [...updater(current)];
            }
            return [...updater];
          });
        },
      ),
      onFirstRow = vi.fn<() => void>(),
      handleReference: LockedReferenceObject<TableFilterBarHandle | null> = {
        current: missingValue(),
      },
      Probe = function Probe(): JSX.Element {
        return (
          <TableFilterBar
            availableWidth={availableWidth()}
            conditions={conditions()}
            handleReference={handleReference}
            hasRows={hasRows()}
            onConditionsChange={onConditionsChange}
            onEscape={options.onEscape}
            onFirstRow={onFirstRow}
            popoverClassName={options.popoverClassName}
            searchColumns={columns()}
            tagNames={tagNames()}
          />
        );
      },
      rendered = renderInRouter(() => <Probe />);
    flushStagedWrites();
    return {
      conditions,
      handleRef: handleReference,
      onConditionsChange,
      onFirstRow,
      rendered,
      setAvailableWidth,
      setColumns,
      setConditions,
      setHasRows,
      setTagNames,
    };
  };

describe("table filter bar", () => {
  test("switches fields, validates ranges, commits drafts, toggles modes and hands off rows", () => {
    expect.hasAssertions();

    localStorage.clear();
    const onEscape = vi.fn<() => void>(),
      {
        conditions,
        handleRef,
        onConditionsChange,
        onFirstRow,
        rendered,
        setColumns,
        setHasRows,
      } = renderFilterBar({ onEscape });

    expect(
      screen.getByText("New values replace every filter"),
    ).toBeInTheDocument();
    expect(handleRef.current).not.toBeNull();

    // Field menu opens and selects serial.
    fireEvent.click(
      screen.getByRole("button", { name: "Filter field: All fields" }),
    );
    flushStagedWrites();

    expect(
      screen.getByRole("menu", { name: "Filter field" }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("menuitemradio", { name: "Serial" }));
    flushStagedWrites();
    {
      const input = screen.getByRole("searchbox", { name: "Filter Serial" });

      expect(input).toHaveFocus();

      // Too-wide range refused and status shown.
      fireEvent.input(input, { target: { value: "1-101" } });
      flushStagedWrites();
      fireEvent.keyDown(input, { key: "Enter" });
      flushStagedWrites();

      expect(onConditionsChange).not.toHaveBeenCalled();
      expect(screen.getByRole("status")).toHaveTextContent("Up to");

      // Valid commit clears draft and adds chip.
      fireEvent.input(input, { target: { value: "ABC" } });
      flushStagedWrites();
      fireEvent.keyDown(input, { key: "Enter" });
      flushStagedWrites();

      expect(onConditionsChange).toHaveBeenCalled();
      expect(conditions()[0]?.value).toBe("ABC");
      expect(
        screen.getByRole("button", { name: "Edit Serial filter ABC" }),
      ).toBeInTheDocument();

      // Empty commit is ignored.
      fireEvent.keyDown(input, { key: "Enter" });
      flushStagedWrites();
      // Shift+Enter toggles mode; repeat ignored.
      fireEvent.keyDown(input, { key: "Enter", shiftKey: true });
      flushStagedWrites();

      expect(localStorage.getItem("noteharbor.filterCommitMode")).toBe("add");

      {
        const addModeButton = screen.getByRole("button", {
          name: /Switch commit mode to Replace \(currently Add\)/,
        });
        fireEvent.mouseDown(addModeButton);
        fireEvent.click(addModeButton);
        flushStagedWrites();
      }

      expect(localStorage.getItem("noteharbor.filterCommitMode")).toBe(
        "replace",
      );

      fireEvent.keyDown(input, { key: "Enter", repeat: true, shiftKey: true });
      flushStagedWrites();

      expect(localStorage.getItem("noteharbor.filterCommitMode")).toBe(
        "replace",
      );

      // Flip mode while draft present.
      fireEvent.input(input, { target: { value: "XYZ" } });
      flushStagedWrites();
      {
        const flip = screen.getByRole("button", {
          name: /Flip: switch commit mode/,
        });
        fireEvent.mouseDown(flip);
        fireEvent.click(flip);
        flushStagedWrites();

        expect(localStorage.getItem("noteharbor.filterCommitMode")).toBe("add");

        fireEvent.click(flip);
        flushStagedWrites();
      }

      // Add mode commit appends condition.
      fireEvent.input(input, { target: { value: "XYZ" } });
      flushStagedWrites();
      fireEvent.keyDown(input, { key: "Enter" });
      flushStagedWrites();

      expect(conditions().some((condition) => condition.value === "XYZ")).toBe(
        true,
      );
    }

    // Effect resets field when selected column disappears.
    setColumns([requireColumn("tags")]);
    flushStagedWrites();

    expect(
      screen.getByRole("searchbox", { name: "Filter Catalog" }),
    ).toBeInTheDocument();

    // Field menu default field fallback when option missing.
    fireEvent.click(screen.getByRole("button", { name: /Filter field:/ }));
    flushStagedWrites();
    fireEvent.click(screen.getByRole("menuitemradio", { name: "Tags" }));
    flushStagedWrites();

    expect(
      screen.getByRole("searchbox", { name: "Filter Tags" }),
    ).toBeInTheDocument();

    // Arrow down on tags consumes while suggestions are closed; switch to serial to hand off.
    fireEvent.keyDown(screen.getByRole("searchbox", { name: "Filter Tags" }), {
      key: "ArrowDown",
    });

    expect(onFirstRow).not.toHaveBeenCalled();

    setColumns(searchColumns);
    flushStagedWrites();
    fireEvent.click(screen.getByRole("button", { name: /Filter field:/ }));
    flushStagedWrites();
    fireEvent.click(screen.getByRole("menuitemradio", { name: "Serial" }));
    flushStagedWrites();
    {
      const serialInput = screen.getByRole("searchbox", {
        name: "Filter Serial",
      });
      // Arrow down hands off to first row when rows exist; Escape triggers onEscape.
      fireEvent.keyDown(serialInput, { key: "ArrowDown" });

      expect(onFirstRow).toHaveBeenCalledTimes(1);

      fireEvent.keyDown(serialInput, { key: "Escape" });

      expect(onEscape).toHaveBeenCalledTimes(1);

      // Handle ref focus/reset.
      handleRef.current?.focus();

      expect(serialInput).toHaveFocus();

      handleRef.current?.reset();
      flushStagedWrites();

      expect(
        screen.getByRole("searchbox", { name: "Filter Catalog" }),
      ).toHaveFocus();
    }

    setHasRows(false);
    flushStagedWrites();
    rendered.unmount();

    // Separate bar without onEscape tests row handoff and blur fallback.
    {
      const second = renderFilterBar(),
        firstInput = screen.getByRole("searchbox", {
          name: "Filter Catalog",
        });
      fireEvent.keyDown(firstInput, { key: "ArrowDown" });

      expect(second.onFirstRow).toHaveBeenCalledTimes(1);

      fireEvent.keyDown(firstInput, { key: "Escape" });
      second.setHasRows(false);
      flushStagedWrites();
      firstInput.focus();
      fireEvent.keyDown(firstInput, { key: "Escape" });

      expect(document.activeElement).not.toBe(firstInput);

      // Field default prop and commit mode loaded from storage add.
      second.rendered.unmount();
    }

    {
      localStorage.setItem("noteharbor.filterCommitMode", "add");
      const third = renderFilterBar();

      expect(screen.getByText(/Same field ORs/)).toBeInTheDocument();

      third.rendered.unmount();
    }

    {
      // Unavailable storage falls back to replace mode.
      const getItem = vi
          .spyOn(Storage.prototype, "getItem")
          .mockImplementation(() => {
            throw new Error("blocked");
          }),
        fourth = renderFilterBar();

      expect(
        screen.getByText("New values replace every filter"),
      ).toBeInTheDocument();

      fourth.rendered.unmount();
      getItem.mockRestore();
    }
  });

  test("shows tag suggestions, handles arrows/click/outside, and no match state", () => {
    expect.hasAssertions();

    localStorage.clear();
    const { conditions, rendered } = renderFilterBar();
    fireEvent.click(
      screen.getByRole("button", { name: "Filter field: All fields" }),
    );
    flushStagedWrites();
    fireEvent.click(screen.getByRole("menuitemradio", { name: "Tags" }));
    flushStagedWrites();
    {
      const input = screen.getByRole("searchbox", { name: "Filter Tags" });
      // Shift+Arrow ignored; ArrowUp closed no open.
      fireEvent.keyDown(input, { key: "ArrowDown", shiftKey: true });
      fireEvent.keyDown(input, { key: "ArrowUp" });
      // Open suggestions via toggle.
      fireEvent.click(
        screen.getByRole("button", { name: "Show tag suggestions" }),
      );
      flushStagedWrites();

      expect(
        screen.getByRole("listbox", { name: "Tag suggestions" }),
      ).toBeInTheDocument();

      fireEvent.click(
        screen.getByRole("button", { name: "Show tag suggestions" }),
      );
      flushStagedWrites();

      expect(
        screen.queryByRole("listbox", { name: "Tag suggestions" }),
      ).toBeNull();

      // Typing opens and filters.
      fireEvent.input(input, { target: { value: "al" } });
      flushStagedWrites();
      {
        const listbox = screen.getByRole("listbox", {
          name: "Tag suggestions",
        });

        expect(
          screen.getByRole("option", { name: /alpha/ }),
        ).toBeInTheDocument();
        expect(screen.queryByRole("option", { name: /beta/ })).toBeNull();

        // Arrow navigation.
        fireEvent.keyDown(input, { key: "ArrowDown" });
        flushStagedWrites();

        expect(screen.getByRole("option", { name: /alpha/ })).toHaveAttribute(
          "aria-selected",
          "true",
        );

        fireEvent.keyDown(input, { key: "ArrowDown" });
        flushStagedWrites();

        expect(screen.getByRole("option", { name: /alpine/ })).toHaveAttribute(
          "aria-selected",
          "true",
        );

        fireEvent.keyDown(input, { key: "ArrowUp" });
        flushStagedWrites();
        fireEvent.keyDown(input, { key: "ArrowUp" });
        flushStagedWrites();

        expect(screen.getByRole("option", { name: /alpine/ })).toHaveAttribute(
          "aria-selected",
          "true",
        );

        // Hover sets index.
        fireEvent.mouseEnter(screen.getByRole("option", { name: /alpha/ }));
        flushStagedWrites();

        expect(screen.getByRole("option", { name: /alpha/ })).toHaveAttribute(
          "aria-selected",
          "true",
        );

        // Enter picks selected tag.
        fireEvent.keyDown(input, { key: "Enter" });
        flushStagedWrites();

        expect(hasAlphaTagCondition(conditions())).toBe(true);
        expect(
          screen.queryByRole("listbox", { name: "Tag suggestions" }),
        ).toBeNull();

        // Click option picks and closes.
        fireEvent.input(input, { target: { value: "be" } });
        flushStagedWrites();
        fireEvent.mouseDown(screen.getByRole("option", { name: /beta/ }));
        fireEvent.click(screen.getByRole("option", { name: /beta/ }));
        flushStagedWrites();

        expect(
          conditions().some((condition) => condition.value === "beta"),
        ).toBe(true);

        // Escape closes suggestions first.
        fireEvent.input(input, { target: { value: "a" } });
        flushStagedWrites();

        expect(
          screen.getByRole("listbox", { name: "Tag suggestions" }),
        ).toBeInTheDocument();

        fireEvent.keyDown(input, { key: "Escape" });
        flushStagedWrites();

        expect(
          screen.queryByRole("listbox", { name: "Tag suggestions" }),
        ).toBeNull();

        // No matches state and ArrowDown closes.
        fireEvent.input(input, { target: { value: "zzz" } });
        flushStagedWrites();

        expect(screen.getByText("No matching tags.")).toBeInTheDocument();

        fireEvent.keyDown(input, { key: "ArrowDown" });
        flushStagedWrites();

        expect(
          screen.queryByRole("listbox", { name: "Tag suggestions" }),
        ).toBeNull();

        // Blur closes.
        fireEvent.input(input, { target: { value: "a" } });
        flushStagedWrites();
        input.focus();
        input.blur();
        flushStagedWrites();

        expect(
          screen.queryByRole("listbox", { name: "Tag suggestions" }),
        ).toBeNull();

        // Outside mousedown closes; inside mousedown keeps.
        fireEvent.input(input, { target: { value: "a" } });
        flushStagedWrites();
        {
          const inside = listbox;
          inside.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
          flushStagedWrites();

          expect(
            screen.getByRole("listbox", { name: "Tag suggestions" }),
          ).toBeInTheDocument();
        }
        {
          const outside = document.createElement("div");
          document.body.append(outside);
          outside.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
          flushStagedWrites();

          expect(
            screen.queryByRole("listbox", { name: "Tag suggestions" }),
          ).toBeNull();

          outside.remove();
        }
        {
          fireEvent.input(input, { target: { value: "a" } });
          flushStagedWrites();
          const nonNode = new MouseEvent("mousedown"),
            seen = { target: {} };
          Object.defineProperty(nonNode, "target", { value: seen.target });
          document.dispatchEvent(nonNode);
          flushStagedWrites();

          expect(
            screen.getByRole("listbox", { name: "Tag suggestions" }),
          ).toBeInTheDocument();
        }
      }

      // Tag field blur handler closes open list.
      fireEvent.input(input, { target: { value: "a" } });
      flushStagedWrites();

      expect(
        screen.getByRole("listbox", { name: "Tag suggestions" }),
      ).toBeInTheDocument();

      input.focus();
      input.blur();
      flushStagedWrites();
      // Committing a tag condition.
      fireEvent.input(input, { target: { value: "alpha" } });
      flushStagedWrites();
      fireEvent.keyDown(input, { key: "Enter" });
      flushStagedWrites();

      expect(hasAlphaTagCondition(conditions())).toBe(true);
    }

    rendered.unmount();
  });

  test("renders visible and hidden chips, edits, removes, clears and popover actions", () => {
    expect.hasAssertions();

    localStorage.clear();
    const initialConditions = [
        makeCondition({ field: "serial", id: "c1", value: "SER-1" }),
        makeCondition({
          field: "tags",
          id: "c2",
          negated: true,
          value: "rare",
        }),
        makeCondition({ field: "serial", id: "c3", value: "SER-2" }),
      ],
      {
        conditions,
        onConditionsChange,
        rendered,
        setAvailableWidth,
        setConditions,
      } = renderFilterBar({
        initialConditions,
        initialWidth: WIDE_FILTER_WIDTH,
        popoverClassName: "extra-surface",
      });

    expect(
      screen.getAllByRole("button", { name: /Edit .* filter/ }),
    ).toHaveLength(EXPECTED_CHIP_COUNT);

    // Edit chip: focus/select, input, blur commits negated edit.
    fireEvent.click(
      screen.getByRole("button", { name: "Edit Serial filter SER-1" }),
    );
    flushStagedWrites();
    {
      const editInput = screen.getByRole("textbox", {
        name: "Edit Serial filter",
      });
      fireEvent.focus(editInput);
      fireEvent.input(editInput, { target: { value: "!NEW" } });
      flushStagedWrites();
      fireEvent.blur(editInput);
      flushStagedWrites();
    }

    expect(
      conditions().find((condition) => condition.id === "c1"),
    ).toMatchObject({ negated: true, value: "NEW" });

    // Escape cancels editing.
    fireEvent.click(
      screen.getByRole("button", { name: "Edit Serial filter NEW" }),
    );
    flushStagedWrites();
    {
      const editInput2 = screen.getByRole("textbox", {
        name: "Edit Serial filter",
      });
      fireEvent.keyDown(editInput2, { key: "Escape" });
      flushStagedWrites();
    }

    expect(
      screen.getByRole("button", { name: "Edit Serial filter NEW" }),
    ).toBeInTheDocument();

    // Enter commits empty removing chip.
    fireEvent.click(
      screen.getByRole("button", { name: "Edit Serial filter NEW" }),
    );
    flushStagedWrites();
    {
      const editEmpty = screen.getByRole("textbox", {
        name: "Edit Serial filter",
      });
      fireEvent.input(editEmpty, { target: { value: "" } });
      flushStagedWrites();
      fireEvent.keyDown(editEmpty, { key: "Enter" });
      flushStagedWrites();
    }

    expect(conditions().some((condition) => condition.id === "c1")).toBe(false);

    // Enter commits changed value without negation.
    fireEvent.click(
      screen.getByRole("button", { name: "Edit Serial filter SER-2" }),
    );
    flushStagedWrites();
    {
      const editInput3 = screen.getByRole("textbox", {
        name: "Edit Serial filter",
      });
      fireEvent.input(editInput3, { target: { value: "SER-9" } });
      flushStagedWrites();
      fireEvent.keyDown(editInput3, { key: "Enter" });
      flushStagedWrites();
    }

    expect(conditions().find((condition) => condition.id === "c3")?.value).toBe(
      "SER-9",
    );

    // Remove chip via remove button.
    fireEvent.click(
      screen.getByRole("button", { name: "Remove Tags not rare" }),
    );
    flushStagedWrites();

    expect(conditions().some((condition) => condition.id === "c2")).toBe(false);

    // Clear all.
    fireEvent.click(screen.getByRole("button", { name: "Clear all" }));
    flushStagedWrites();

    expect(conditions()).toStrictEqual([]);
    expect(onConditionsChange).toHaveBeenCalled();

    // Hidden chips when width shrinks.
    setConditions(initialConditions);
    setAvailableWidth(NARROW_FILTER_WIDTH);
    flushStagedWrites();
    {
      const more = screen.getByRole("button", { name: /more filter/ });

      expect(more).toBeInTheDocument();

      fireEvent.click(more);
      flushStagedWrites();
    }

    expect(
      screen.getByRole("dialog", { name: "More filters" }),
    ).toBeInTheDocument();

    // Edit hidden chip from popover and remove it.
    fireEvent.click(
      screen.getByRole("button", { name: "Edit Serial filter SER-1" }),
    );
    flushStagedWrites();
    {
      const hiddenEdit = screen.getByRole("textbox", {
        name: "Edit Serial filter",
      });
      fireEvent.input(hiddenEdit, { target: { value: "HIDDEN" } });
      flushStagedWrites();
      fireEvent.blur(hiddenEdit);
      flushStagedWrites();
    }

    expect(conditions().find((condition) => condition.id === "c1")?.value).toBe(
      "HIDDEN",
    );

    // Remove hidden chip via popover.
    fireEvent.click(
      screen.getByRole("button", { name: "Remove Tags not rare" }),
    );
    flushStagedWrites();
    // Grouping label for second condition of same field and OR separators.
    setAvailableWidth(WIDE_FILTER_WIDTH);
    setConditions([
      makeCondition({ field: "serial", id: "g1", value: "A" }),
      makeCondition({ field: "serial", id: "g2", value: "B" }),
      makeCondition({ field: "tags", id: "g3", value: "C" }),
    ]);
    flushStagedWrites();

    expect(screen.getByText("or")).toBeInTheDocument();
    expect(screen.getByText("and")).toBeInTheDocument();

    rendered.unmount();
  });

  test("falls back to default field labels for unknown columns", () => {
    expect.hasAssertions();

    const { rendered } = renderFilterBar({
      columns: [{ ...requireColumn("tags"), key: "unknown-field" }],
    });

    fireEvent.click(screen.getByRole("button", { name: /Filter field:/ }));
    flushStagedWrites();

    expect(
      screen.getByRole("menuitemradio", { name: "Catalog" }),
    ).toBeInTheDocument();

    rendered.unmount();
  });

  test("anchors tag suggestions with observers and scrolls the highlighted option", () => {
    expect.hasAssertions();

    localStorage.clear();
    FakeResizeObserver.instances = [];
    FakeIntersectionObserver.instances = [];
    vi.stubGlobal("ResizeObserver", FakeResizeObserver);
    vi.stubGlobal("IntersectionObserver", FakeIntersectionObserver);
    const { rendered } = renderFilterBar();
    fireEvent.click(screen.getByRole("button", { name: /Filter field:/ }));
    flushStagedWrites();
    fireEvent.click(screen.getByRole("menuitemradio", { name: "Tags" }));
    flushStagedWrites();
    {
      const input = screen.getByRole("searchbox", { name: "Filter Tags" }),
        setBounds = function setBounds(
          left: number,
          bottom: number,
          width: number,
        ): void {
          input.getBoundingClientRect =
            function getBoundingClientRect(): DOMRect {
              return {
                bottom,
                height: bottom - 60,
                left,
                right: left + width,
                toJSON: (): Record<string, never> => ({}),
                top: 60,
                width,
                x: left,
                y: 60,
              };
            };
        };
      setBounds(40, 100, 320);
      fireEvent.click(
        screen.getByRole("button", { name: "Show tag suggestions" }),
      );
      flushStagedWrites();
      {
        const listbox = screen.getByRole("listbox", {
            name: "Tag suggestions",
          }),
          resizeObserver = FakeResizeObserver.instances.at(-1),
          intersectionObserver = FakeIntersectionObserver.instances.at(-1);

        expect(listbox).toHaveStyle({
          left: "40px",
          top: "106px",
          width: "320px",
        });
        expect(resizeObserver?.observed).toContain(document.documentElement);
        expect(intersectionObserver?.observed).toContain(input);

        setBounds(80, 250, 180);
        resizeObserver?.notify();
        flushStagedWrites();

        expect(listbox).toHaveStyle({
          left: "80px",
          top: "256px",
          width: "220px",
        });

        setBounds(60, 300, 260);
        intersectionObserver?.notify();
        flushStagedWrites();

        expect(listbox).toHaveStyle({
          left: "60px",
          top: "306px",
          width: "260px",
        });
      }
      fireEvent.input(input, { target: { value: "al" } });
      flushStagedWrites();
      {
        const options = screen.getAllByRole("option"),
          scrollFns = options.map(() => vi.fn<() => void>());
        for (const [index, option] of options.entries()) {
          option.scrollIntoView = scrollFns[index];
        }
        fireEvent.keyDown(input, { key: "ArrowDown" });
        flushStagedWrites();
        expect(scrollFns[0]).toHaveBeenCalledWith({ block: "nearest" });
        fireEvent.keyDown(input, { key: "ArrowDown" });
        flushStagedWrites();
        expect(scrollFns[1]).toHaveBeenCalledWith({ block: "nearest" });
      }
    }

    rendered.unmount();
  });

  test("reset cancels inline chip editing and inputs use generated ids", () => {
    expect.hasAssertions();

    localStorage.clear();
    const { handleRef, rendered } = renderFilterBar({
        initialConditions: [
          makeCondition({ field: "serial", id: "c1", value: "SER-1" }),
        ],
      }),
      input = screen.getByRole("searchbox", { name: "Filter Catalog" }),
      searchId = input.id;
    expect(searchId).not.toBe("");
    fireEvent.click(
      screen.getByRole("button", { name: "Edit Serial filter SER-1" }),
    );
    flushStagedWrites();
    {
      const editInput = screen.getByRole("textbox", {
        name: "Edit Serial filter",
      });
      expect(editInput).toHaveAttribute("id", `${searchId}-value`);
      handleRef.current?.reset();
      flushStagedWrites();
    }

    expect(
      screen.queryByRole("textbox", { name: "Edit Serial filter" }),
    ).toBeNull();
    expect(
      screen.getByRole("button", { name: "Edit Serial filter SER-1" }),
    ).toBeInTheDocument();
    rendered.unmount();
  });

  test("escape leaves tag suggestions open when there are no matches", () => {
    expect.hasAssertions();

    localStorage.clear();
    const onEscape = vi.fn<() => void>(),
      { rendered } = renderFilterBar({ onEscape });
    fireEvent.click(screen.getByRole("button", { name: /Filter field:/ }));
    flushStagedWrites();
    fireEvent.click(screen.getByRole("menuitemradio", { name: "Tags" }));
    flushStagedWrites();
    {
      const input = screen.getByRole("searchbox", { name: "Filter Tags" });
      fireEvent.input(input, { target: { value: "zzz" } });
      flushStagedWrites();

      expect(screen.getByText("No matching tags.")).toBeInTheDocument();
      fireEvent.keyDown(input, { key: "Escape" });
      flushStagedWrites();

      expect(onEscape).toHaveBeenCalledTimes(1);
      expect(
        screen.getByRole("listbox", { name: "Tag suggestions" }),
      ).toBeInTheDocument();
    }

    rendered.unmount();
  });
});
