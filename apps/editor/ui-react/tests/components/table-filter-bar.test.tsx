import type { ComponentProps, JSX } from "react";
import { type Mock, describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import type DomainTypes from "../../src/types/domain";
import { MemoryRouter } from "react-router-dom";
import TableFilterBar from "../../src/components/table-filter-bar";
import runWithSetupModule from "../support/run-with-setup";
import tableColumnsModule from "../../src/lib/table-columns";
import tableFiltersModule from "../../src/lib/table-filters";

type FilterBarProperties = ComponentProps<typeof TableFilterBar>;

interface FilterBarOverrides {
  readonly availableWidth?: number;
  readonly chipUnits?: FilterBarProperties["chipUnits"];
  readonly conditions?: readonly DomainTypes.FilterCondition[];
  readonly defaultField?: DomainTypes.FilterField;
  readonly hasRows?: boolean;
  readonly onConditionsChange?: FilterBarProperties["onConditionsChange"];
  readonly onEscape?: () => void;
  readonly onFirstRow?: () => void;
  readonly popoverClassName?: string;
  readonly searchColumns?: readonly DomainTypes.TableColumn[];
  readonly tagNames?: readonly string[];
}

type ConditionsUpdater = (
  updater:
    | readonly DomainTypes.FilterCondition[]
    | ((
        current: readonly DomainTypes.FilterCondition[],
      ) => readonly DomainTypes.FilterCondition[]),
) => void;

type RenderBarResult = ReturnType<typeof render> & {
  readonly onConditionsChange: Mock<ConditionsUpdater>;
};

const { getTableColumn, tagsColumnKey } = tableColumnsModule,
  { makeCondition } = tableFiltersModule,
  tagsField = "tags",
  requireColumn = function requireColumn(key: string): DomainTypes.TableColumn {
    const column = getTableColumn(key);
    if (!column) {
      throw new Error(`Missing table column ${key}`);
    }
    return column;
  },
  searchColumns = [requireColumn("denomination"), requireColumn(tagsColumnKey)],
  filterBarElement = function filterBarElement(
    properties: FilterBarOverrides,
    onConditionsChange: NonNullable<FilterBarProperties["onConditionsChange"]>,
  ): JSX.Element {
    return (
      <MemoryRouter>
        <TableFilterBar
          conditions={[]}
          hasRows
          onConditionsChange={onConditionsChange}
          searchColumns={searchColumns}
          tagNames={["Silver", "Gold"]}
          {...properties}
        />
      </MemoryRouter>
    );
  },
  renderBar = function renderBar(
    properties: FilterBarOverrides = {},
  ): RenderBarResult {
    const onConditionsChange =
        vi.fn<NonNullable<FilterBarProperties["onConditionsChange"]>>(),
      view = render(filterBarElement(properties, onConditionsChange));
    return { ...view, onConditionsChange };
  },
  findUpdater = function findUpdater(
    function_:
      | readonly DomainTypes.FilterCondition[]
      | ((
          current: readonly DomainTypes.FilterCondition[],
        ) => readonly DomainTypes.FilterCondition[]),
  ): readonly DomainTypes.FilterCondition[] {
    expect(function_).toBeTypeOf("function");

    if (typeof function_ === "function") {
      return function_([]);
    }
    return function_;
  },
  chooseTagSuggestion =
    function chooseTagSuggestion(): Mock<ConditionsUpdater> {
      const { onConditionsChange } = renderBar({
          defaultField: tagsField,
        }),
        input = screen.getByLabelText("Filter Tags");

      fireEvent.change(input, { target: { value: "si" } });

      expect(
        screen.getByRole("listbox", { name: "Tag suggestions" }),
      ).toBeInTheDocument();

      fireEvent.keyDown(input, { key: "ArrowDown" });
      fireEvent.keyDown(input, { key: "Enter" });

      return onConditionsChange;
    },
  setupTest = function setupTest(): void {
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
      callback(0);
      return 1;
    });
  },
  openDenominationEditor = function openDenominationEditor(): HTMLElement {
    const condition = makeCondition("denomination", "20");
    renderBar({ conditions: [condition] });

    fireEvent.click(
      screen.getByRole("button", { name: "Edit Denomination filter 20" }),
    );
    return screen.getByLabelText("Edit Denomination filter");
  },
  runSuggestionsOpen = function runSuggestionsOpen(): void {
    const onConditionsChange = chooseTagSuggestion();

    expect(onConditionsChange).toHaveBeenCalled();

    {
      const parsed = findUpdater(onConditionsChange.mock.calls[0][0]);

      expect(parsed[0].value).toBe("Silver");
    }

    expect(
      screen.queryByRole("listbox", { name: "Tag suggestions" }),
    ).toBeNull();
  },
  runEscapeCloses = function runEscapeCloses(): void {
    renderBar({ defaultField: tagsField });
    const input = screen.getByLabelText("Filter Tags");
    fireEvent.change(input, { target: { value: "si" } });

    {
      const notCancelled = fireEvent.keyDown(input, { key: "Escape" });

      expect(notCancelled).toBe(false);
    }

    expect(
      screen.queryByRole("listbox", { name: "Tag suggestions" }),
    ).toBeNull();
    expect(input).toHaveValue("si");
  },
  runUpArrowClosed = function runUpArrowClosed(): void {
    renderBar({ defaultField: tagsField });
    const input = screen.getByLabelText("Filter Tags"),
      notCancelled = fireEvent.keyDown(input, { key: "ArrowUp" });

    expect(notCancelled).toBe(false);
  },
  runOutsidePresses = function runOutsidePresses(): void {
    renderBar({ defaultField: tagsField });
    const input = screen.getByLabelText("Filter Tags");
    fireEvent.change(input, { target: { value: "si" } });

    expect(
      screen.getByRole("listbox", { name: "Tag suggestions" }),
    ).toBeInTheDocument();

    fireEvent.mouseDown(document.body);

    expect(
      screen.queryByRole("listbox", { name: "Tag suggestions" }),
    ).toBeNull();
  },
  runChevronToggle = function runChevronToggle(): void {
    renderBar({ defaultField: tagsField });
    const toggle = screen.getByRole("button", {
      name: "Show tag suggestions",
    });

    fireEvent.click(toggle);

    expect(
      screen.getByRole("listbox", { name: "Tag suggestions" }),
    ).toBeInTheDocument();
    expect(toggle).toHaveAttribute("aria-expanded", "true");

    fireEvent.click(toggle);

    expect(
      screen.queryByRole("listbox", { name: "Tag suggestions" }),
    ).toBeNull();
  },
  runEditChipEscape = function runEditChipEscape(): void {
    const editor = openDenominationEditor();

    expect(editor).toHaveFocus();

    fireEvent.keyDown(editor, { key: "Escape" });

    expect(screen.queryByLabelText("Edit Denomination filter")).toBeNull();
  },
  runDownArrowBlurs = function runDownArrowBlurs(): void {
    const blur = vi
      .spyOn(HTMLInputElement.prototype, "blur")
      .mockImplementation(() => {});
    renderBar({ hasRows: false });
    {
      const input = screen.getByLabelText("Filter Catalog");

      fireEvent.keyDown(input, { key: "ArrowDown" });
    }

    expect(blur).toHaveBeenCalled();
  },
  runDownArrowRows = function runDownArrowRows(): void {
    const onFirstRow = vi.fn<() => void>();
    renderBar({ hasRows: true, onFirstRow });
    {
      const input = screen.getByLabelText("Filter Catalog"),
        notCancelled = fireEvent.keyDown(input, { key: "ArrowDown" });

      expect(notCancelled).toBe(false);
    }

    expect(onFirstRow).toHaveBeenCalled();
  };

describe("table filter bar tag suggestions", () => {
  test("opens on typing, picks a suggestion, and stays queryable", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runSuggestionsOpen);
  });

  test("escape closes suggestions without clearing the draft", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runEscapeCloses);
  });

  test("up arrow on a closed tag list stays in the field", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runUpArrowClosed);
  });
});

describe("table filter bar tag suggestion dismissal", () => {
  test("outside presses close suggestions", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runOutsidePresses);
  });

  test("the chevron toggles suggestions open and closed", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runChevronToggle);
  });
});

describe("table filter bar chips and keys", () => {
  test("editing a chip cancels on Escape", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runEditChipEscape);
  });

  test("down arrow blurs the field when there are no rows", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runDownArrowBlurs);
  });

  test("down arrow still prevents default and hands off when rows exist", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runDownArrowRows);
  });
});
