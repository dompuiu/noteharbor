/* oxlint-disable eslint/max-lines-per-function, eslint/max-statements, eslint/one-var -- Scenario test bodies keep setup and assertions together; scenario tests declare setup and asserted elements near their use. */
import { describe, expect, test, vi } from "vitest";
import { fireEvent, screen } from "@solidjs/testing-library";
import ColumnPickerModule from "../src/components/column-picker";
import type DomainTypes from "../src/types/domain";
import TableOverflowMenu from "../src/components/table-overflow-menu";
import renderInRouter from "./support/render-in-router";
import solidHarness from "./support/solid-harness";

const { ColumnPicker } = ColumnPickerModule,
  { flushStagedWrites } = solidHarness,
  makeColumn = function makeColumn(
    key: string,
    label: string,
  ): DomainTypes.TableColumn {
    return {
      align: "left",
      filterable: true,
      hideable: true,
      isTags: false,
      key,
      kind: "data",
      label,
      matchMode: undefined,
      multiple: false,
      normalize: undefined,
      slideshowFilter: true,
      sortable: true,
      sticky: false,
      width: undefined,
    };
  },
  columns = [
    makeColumn("denomination", "Denomination"),
    makeColumn("grade", "Grade"),
  ];

describe("column picker", () => {
  test("toggles a visible column from the checkbox menu", () => {
    expect.hasAssertions();

    const onToggle = vi.fn<(key: string) => void>();
    renderInRouter(() => {
      const result = (
        <ColumnPicker
          columns={columns}
          disabledColumnKey="grade"
          onToggle={onToggle}
          visibleColumnKeys={["denomination"]}
        />
      );
      return result;
    });
    flushStagedWrites();
    fireEvent.click(screen.getByRole("button", { name: "Columns" }));
    flushStagedWrites();

    const menu = screen.getByRole("dialog", { name: "Visible columns" }),
      denomination = screen.getByRole("checkbox", {
        name: "Denomination",
      }),
      grade = screen.getByRole("checkbox", { name: "Grade" });

    expect(menu).toHaveClass("table-columns-menu");
    expect(denomination).toBeChecked();
    expect(denomination).toHaveFocus();
    expect(grade).toBeDisabled();

    fireEvent.click(denomination);
    flushStagedWrites();

    expect(onToggle).toHaveBeenCalledWith("denomination");
  });

  test("rejects a changed last visible column checkbox", () => {
    expect.hasAssertions();

    const onToggle = vi.fn<(key: string) => void>();
    renderInRouter(() => {
      const result = (
        <ColumnPicker
          columns={columns}
          disabledColumnKey="grade"
          onToggle={onToggle}
          visibleColumnKeys={["denomination"]}
        />
      );
      return result;
    });
    flushStagedWrites();
    fireEvent.click(screen.getByRole("button", { name: "Columns" }));
    flushStagedWrites();

    const grade = screen.getByRole("checkbox", { name: "Grade" });
    fireEvent.change(grade, { target: { checked: true } });
    flushStagedWrites();

    expect(grade).not.toBeChecked();
    expect(onToggle).not.toHaveBeenCalled();
  });
});

describe("table overflow menu", () => {
  test("renders reset view and column choices", () => {
    expect.hasAssertions();

    const onToggleColumn = vi.fn<(key: string) => void>(),
      onResetView = vi.fn<() => void>();
    renderInRouter(() => {
      const result = (
        <TableOverflowMenu
          canResetView
          columns={columns}
          disabledColumnKey="grade"
          onResetView={onResetView}
          onToggleColumn={onToggleColumn}
          resetTitle="Reset sorting and columns"
          visibleColumnKeys={["denomination"]}
        />
      );
      return result;
    });
    flushStagedWrites();
    fireEvent.click(screen.getByRole("button", { name: "View options" }));
    flushStagedWrites();

    const reset = screen.getByRole("button", { name: "Reset view" });

    expect(reset).toHaveAttribute("title", "Reset sorting and columns");
    expect(reset).toHaveFocus();

    fireEvent.click(screen.getByRole("checkbox", { name: "Denomination" }));
    flushStagedWrites();

    expect(onToggleColumn).toHaveBeenCalledWith("denomination");

    fireEvent.click(reset);
    flushStagedWrites();

    expect(onResetView).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("dialog", { name: "View options" })).toBeNull();
  });

  test("hides Reset view when the view cannot be reset", () => {
    expect.hasAssertions();

    renderInRouter(() => {
      const result = (
        <TableOverflowMenu
          canResetView={false}
          columns={columns}
          disabledColumnKey="grade"
          onToggleColumn={vi.fn<() => void>()}
          resetTitle="Reset"
          visibleColumnKeys={["denomination"]}
        />
      );
      return result;
    });
    flushStagedWrites();
    fireEvent.click(screen.getByRole("button", { name: "View options" }));
    flushStagedWrites();

    expect(screen.queryByRole("button", { name: "Reset view" })).toBeNull();
    expect(
      screen.getByRole("checkbox", { name: "Denomination" }),
    ).toHaveFocus();
  });
});
