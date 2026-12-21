import { describe, expect, test, vi } from "vitest";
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
  tagsField = tagsColumnKey as DomainTypes.FilterField,
  searchColumns = [
    getTableColumn("denomination")!,
    getTableColumn(tagsColumnKey)!,
  ],
  renderBar = function renderBar(
    properties: Partial<FilterBarProperties> = {},
  ) {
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
    function_: unknown,
  ): DomainTypes.FilterCondition[] {
    expect(function_).toBeTypeOf("function");

    return (
      function_ as (
        current: DomainTypes.FilterCondition[],
      ) => DomainTypes.FilterCondition[]
    )([]);
  },
  chooseTagSuggestion = function chooseTagSuggestion() {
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

describe("table filter bar tag suggestions", () => {
  test("opens on typing, picks a suggestion, and stays queryable", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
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

    await runWithSetupModule(setupTest, async () => {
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

    await runWithSetupModule(setupTest, async () => {
      renderBar({ defaultField: tagsField });
      const input = screen.getByLabelText("Filter Tags"),
        notCancelled = fireEvent.keyDown(input, { key: "ArrowUp" });

      expect(notCancelled).toBe(false);
    });
  });

  test("outside presses close suggestions", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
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

    await runWithSetupModule(setupTest, async () => {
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

    await runWithSetupModule(setupTest, async () => {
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

    await runWithSetupModule(setupTest, async () => {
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

    await runWithSetupModule(setupTest, async () => {
      const onFirstRow = vi.fn();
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
