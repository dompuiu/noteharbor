/* oxlint-disable eslint/max-lines-per-function, eslint/max-statements, vitest/max-expects, eslint/one-var, typescript/prefer-readonly-parameter-types -- Scenario test bodies keep setup and assertions together; scenario tests assert related UI outcomes together; scenario tests declare setup and asserted elements near their use; DOM fixtures pass mutable elements and events by design. */
import { describe, expect, test, vi } from "vitest";
import { fireEvent, screen, waitFor, within } from "@solidjs/testing-library";
import ActionsMenu from "../src/components/actions-menu";
import type ActionsMenuTypes from "../src/components/actions-menu.types";
import renderInRouter from "./support/render-in-router";
import solidHarness from "./support/solid-harness";

type ActionsMenuItem = ActionsMenuTypes["ActionsMenuItem"];

const { flushStagedWrites } = solidHarness,
  MENU_ITEM_COUNT = 4,
  buildItems = function buildItems(
    onSelect: () => void,
  ): readonly ActionsMenuItem[] {
    return [
      {
        icon: "edit",
        key: "edit",
        label: "Edit note",
        onSelect,
        shortcut: "e",
      },
      {
        href: "https://example.com/note",
        icon: "source",
        key: "source",
        label: "Open source",
      },
      {
        danger: true,
        icon: "delete",
        key: "delete",
        label: "Remove note",
        onSelect,
        separated: true,
      },
      {
        disabled: true,
        icon: "delete",
        key: "archive",
        label: "Archive note",
        onSelect,
      },
    ];
  },
  click = function click(element: Element): void {
    fireEvent.click(element);
    flushStagedWrites();
  };

describe("actions menu", () => {
  test("opens the menu, focuses the first item, and runs a selection", () => {
    expect.hasAssertions();

    const onSelect = vi.fn<() => void>();
    renderInRouter(() => {
      const result = (
        <ActionsMenu items={buildItems(onSelect)} label="Note actions" />
      );
      return result;
    });
    flushStagedWrites();
    const trigger = screen.getByRole("button", { name: "Note actions" });

    expect(trigger).toHaveAttribute("aria-expanded", "false");

    click(trigger);

    const menu = screen.getByRole("menu", { name: "Note actions" }),
      items = within(menu).getAllByRole("menuitem"),
      edit = within(menu).getByRole("menuitem", { name: "Edit note" }),
      source = within(menu).getByRole("menuitem", { name: "Open source" });

    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(items).toHaveLength(MENU_ITEM_COUNT);
    expect(source).toHaveAttribute("target", "_blank");
    expect(source).toHaveAttribute("rel", "noreferrer");
    expect(screen.getByRole("separator")).toBeInTheDocument();
    expect(edit).toHaveFocus();

    expect(
      within(menu).getByRole("menuitem", { name: "Remove note" }),
    ).toHaveClass("row-actions-menu-item--danger");

    fireEvent.click(source);
    flushStagedWrites();

    expect(screen.queryByRole("menu")).toBeNull();

    click(trigger);
    click(screen.getByRole("menuitem", { name: "Remove note" }));

    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("menu")).toBeNull();
  });

  test("navigates items with arrow keys and Escape returns focus", () => {
    expect.hasAssertions();

    renderInRouter(() => {
      const result = (
        <ActionsMenu
          items={buildItems(vi.fn<() => void>())}
          label="Note actions"
        />
      );
      return result;
    });
    flushStagedWrites();
    const trigger = screen.getByRole("button", { name: "Note actions" });

    click(trigger);
    fireEvent.keyDown(screen.getByRole("menu"), { key: "ArrowDown" });
    flushStagedWrites();

    expect(screen.getByRole("menuitem", { name: "Open source" })).toHaveFocus();

    fireEvent.keyDown(screen.getByRole("menu"), { key: "ArrowDown" });
    flushStagedWrites();

    expect(screen.getByRole("menuitem", { name: "Remove note" })).toHaveFocus();

    fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
    flushStagedWrites();

    expect(screen.queryByRole("menu")).toBeNull();
    expect(trigger).toHaveFocus();
  });

  test("opens from the exposed handle", () => {
    expect.hasAssertions();

    type ActionsMenuHandle = ActionsMenuTypes["ActionsMenuHandle"];
    const handleState: { handle?: ActionsMenuHandle } = {};
    renderInRouter(() => {
      const result = (
        <ActionsMenu
          items={buildItems(vi.fn<() => void>())}
          label="Note actions"
          onHandle={(handle) => {
            handleState.handle = handle;
          }}
        />
      );
      return result;
    });
    flushStagedWrites();

    handleState.handle?.open();
    flushStagedWrites();

    expect(
      screen.getByRole("menu", { name: "Note actions" }),
    ).toBeInTheDocument();
  });

  test("closes when the trigger loses focus to outside", async () => {
    expect.hasAssertions();

    renderInRouter(() => {
      const result = (
        <ActionsMenu
          items={buildItems(vi.fn<() => void>())}
          label="Note actions"
        />
      );
      return result;
    });
    flushStagedWrites();
    const trigger = screen.getByRole("button", { name: "Note actions" });
    click(trigger);
    const outside = document.createElement("button");
    document.body.append(outside);
    fireEvent.focusOut(trigger, { relatedTarget: outside });
    flushStagedWrites();
    await waitFor(() => {
      expect(screen.queryByRole("menu")).toBeNull();
    });
    outside.remove();
  });
});
