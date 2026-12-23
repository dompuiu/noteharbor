import { type Mock, describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import type { ComponentProps } from "react";
import type DomainTypes from "../../src/types/domain";
import { MemoryRouter } from "react-router-dom";
import TableFilterBar from "../../src/components/table-filter-bar";
import runWithSetupModule from "../support/run-with-setup";
import tableColumnsModule from "../../src/lib/table-columns";
import tableFiltersModule from "../../src/lib/table-filters";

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
  renderBar = function renderBar(
    properties: FilterBarOverrides = {},
  ): ReturnType<typeof render> & {
    readonly onConditionsChange: Mock<
      (
        updater:
          | readonly DomainTypes.FilterCondition[]
          | ((
              current: readonly DomainTypes.FilterCondition[],
            ) => readonly DomainTypes.FilterCondition[]),
      ) => void
    >;
  } {
    const onConditionsChange =
        vi.fn<NonNullable<FilterBarProperties["onConditionsChange"]>>(),
      view = render(
        <MemoryRouter>
          <TableFilterBar
            conditions={[]}
            hasRows
            onConditionsChange={onConditionsChange}
            searchColumns={searchColumns}
            tagNames={["Silver", "Gold"]}
            {...properties}
          />
        </MemoryRouter>,
      );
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
  chooseTagSuggestion = function chooseTagSuggestion(): Mock<
    (
      updater:
        | readonly DomainTypes.FilterCondition[]
        | ((
            current: readonly DomainTypes.FilterCondition[],
          ) => readonly DomainTypes.FilterCondition[]),
    ) => void
  > {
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
  };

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

describe("table filter bar tag suggestions", () => {
  test("opens on typing, picks a suggestion, and stays queryable", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const onConditionsChange = chooseTagSuggestion();

      expect(onConditionsChange).toHaveBeenCalled();

      {
        const parsed = findUpdater(onConditionsChange.mock.calls[0][0]);

        expect(parsed[0].value).toBe("Silver");
      }

      expect(
        screen.queryByRole("listbox", { name: "Tag suggestions" }),
      ).toBeNull();
    });
  });

  test("escape closes suggestions without clearing the draft", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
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
    });
  });

  test("up arrow on a closed tag list stays in the field", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      renderBar({ defaultField: tagsField });
      const input = screen.getByLabelText("Filter Tags"),
        notCancelled = fireEvent.keyDown(input, { key: "ArrowUp" });

      expect(notCancelled).toBe(false);
    });
  });

  test("outside presses close suggestions", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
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
    });
  });

  test("the chevron toggles suggestions open and closed", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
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
    });
  });
});

describe("table filter bar chips and keys", () => {
  test("editing a chip cancels on Escape", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const condition = makeCondition("denomination", "20");
      renderBar({ conditions: [condition] });

      fireEvent.click(
        screen.getByRole("button", {
          name: "Edit Denomination filter 20",
        }),
      );
      {
        const editor = screen.getByLabelText("Edit Denomination filter");

        expect(editor).toHaveFocus();

        fireEvent.keyDown(editor, { key: "Escape" });
      }

      expect(screen.queryByLabelText("Edit Denomination filter")).toBeNull();
    });
  });

  test("down arrow blurs the field when there are no rows", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const blur = vi
        .spyOn(HTMLInputElement.prototype, "blur")
        .mockImplementation(() => {});
      renderBar({ hasRows: false });
      {
        const input = screen.getByLabelText("Filter Catalog");

        fireEvent.keyDown(input, { key: "ArrowDown" });
      }

      expect(blur).toHaveBeenCalled();
    });
  });

  test("down arrow still prevents default and hands off when rows exist", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const onFirstRow = vi.fn<() => void>();
      renderBar({ hasRows: true, onFirstRow });
      {
        const input = screen.getByLabelText("Filter Catalog"),
          notCancelled = fireEvent.keyDown(input, { key: "ArrowDown" });

        expect(notCancelled).toBe(false);
      }

      expect(onFirstRow).toHaveBeenCalled();
    });
  });
});
