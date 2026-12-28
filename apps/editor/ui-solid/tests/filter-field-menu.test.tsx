/* oxlint-disable eslint/max-lines-per-function, eslint/max-statements, vitest/max-expects, eslint/one-var -- Scenario test bodies keep setup and assertions together; scenario tests assert related UI outcomes together; scenario tests declare setup and asserted elements near their use. */
import { describe, expect, test, vi } from "vitest";
import { fireEvent, screen } from "@solidjs/testing-library";
import FilterFieldMenu from "../src/components/filter-field-menu";
import renderInRouter from "./support/render-in-router";
import solidHarness from "./support/solid-harness";

const { flushStagedWrites } = solidHarness,
  options = [
    { key: "all", label: "All fields" },
    { key: "denomination", label: "Denomination" },
    { key: "catalog_number", label: "Catalog number" },
  ];

describe("filter field menu", () => {
  test("opens the selected field and picks another one", () => {
    expect.hasAssertions();

    const onChange = vi.fn<(key: string) => void>();
    renderInRouter(() => {
      const result = (
        <FilterFieldMenu
          onChange={onChange}
          options={options}
          value="denomination"
        />
      );
      return result;
    });
    flushStagedWrites();
    const trigger = screen.getByRole("button", {
      name: "Filter field: Denomination",
    });

    fireEvent.click(trigger);
    flushStagedWrites();

    const menu = screen.getByRole("menu", { name: "Filter field" }),
      selected = screen.getByRole("menuitemradio", {
        name: "Denomination",
      });

    expect(menu).toHaveClass("table-filter-menu");
    expect(selected).toHaveAttribute("aria-checked", "true");
    expect(selected).toHaveFocus();

    fireEvent.keyDown(menu, { key: "ArrowDown" });
    flushStagedWrites();

    expect(
      screen.getByRole("menuitemradio", { name: "Catalog number" }),
    ).toHaveFocus();

    fireEvent.click(screen.getByRole("menuitemradio", { name: "All fields" }));
    flushStagedWrites();

    expect(onChange).toHaveBeenCalledWith("all");
    expect(screen.queryByRole("menu")).toBeNull();
  });

  test("falls back to All fields when the value is unknown", () => {
    expect.hasAssertions();

    renderInRouter(() => {
      const result = (
        <FilterFieldMenu
          onChange={vi.fn<() => void>()}
          options={options}
          popoverClassName="extra"
          value="missing"
        />
      );
      return result;
    });
    flushStagedWrites();
    const trigger = screen.getByRole("button", {
      name: "Filter field: All fields",
    });

    fireEvent.click(trigger);
    flushStagedWrites();

    expect(screen.getByRole("menu", { name: "Filter field" })).toHaveClass(
      "extra",
    );
  });
});
