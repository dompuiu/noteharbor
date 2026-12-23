import { screen, waitFor, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import coreSupportModule from "./notes-table.keyboard.support";
import domTypeGuards from "../../src/lib/dom-guards";
import { expect } from "vitest";

const { focusElementInAct, requireElement } = coreSupportModule,
  appendOutsideButton = function appendOutsideButton(): HTMLButtonElement {
    const outside = document.createElement("button");
    outside.textContent = "Outside";
    document.body.append(outside);
    return outside;
  },
  focusControlAndPressEscape = async function focusControlAndPressEscape(
    user: UserEvent,
    control: LockedHTMLElement,
  ): Promise<void> {
    control.focus();
    await user.keyboard("{Escape}");
  },
  clickHeadingAndExpectBodyFocus =
    async function clickHeadingAndExpectBodyFocus(
      user: UserEvent,
      name: string,
    ): Promise<void> {
      await user.click(screen.getByRole("heading", { name }));

      expect(document.body).toHaveFocus();
    },
  appendSidebarWithButton = function appendSidebarWithButton(): {
    button: HTMLElement;
    sidebar: HTMLElement;
  } {
    const sidebar = document.createElement("nav"),
      button = document.createElement("button");
    button.type = "button";
    button.textContent = "Banknotes";
    sidebar.id = "app-sidebar";
    sidebar.append(button);
    document.body.append(sidebar);
    return {
      button: requireElement(sidebar.querySelector("button"), "sidebar button"),
      sidebar,
    };
  },
  verifySidebarFocusKeepsHighlight =
    async function verifySidebarFocusKeepsHighlight(
      row: LockedHTMLTableRowElement,
    ): Promise<void> {
      const { button, sidebar } = appendSidebarWithButton();
      focusElementInAct(button);

      expect(row).toHaveClass("table-row-link--active");

      {
        const outside = appendOutsideButton();
        focusElementInAct(outside);
        await waitFor(() => {
          expect(row).not.toHaveClass("table-row-link--active");
        });
        sidebar.remove();
        outside.remove();
      }
    },
  shortcutRow = function shortcutRow(
    dialog: LockedHTMLElement,
    matcher: Readonly<RegExp> | string,
    label: string,
  ): HTMLElement {
    return requireElement(
      within(domTypeGuards.requireHTMLElement(dialog))
        .getByText(matcher)
        .closest("li"),
      label,
    );
  },
  keysOfShortcutRow = function keysOfShortcutRow(
    dialog: LockedHTMLElement,
    description: string,
  ): readonly (string | null)[] {
    const row = shortcutRow(dialog, description, `shortcut row ${description}`);
    return Array.from(
      row.querySelectorAll("kbd"),
      (key: LockedElement) => key.textContent,
    );
  },
  expectShortcutRows = function expectShortcutRows(
    dialog: LockedHTMLElement,
    rows: readonly (readonly [string, readonly (string | null)[]])[],
  ): void {
    for (const [description, expected] of rows) {
      expect(keysOfShortcutRow(dialog, description)).toStrictEqual(expected);
    }
  },
  shortcutsSupportModule = {
    appendOutsideButton,
    appendSidebarWithButton,
    clickHeadingAndExpectBodyFocus,
    expectShortcutRows,
    focusControlAndPressEscape,
    keysOfShortcutRow,
    shortcutRow,
    verifySidebarFocusKeepsHighlight,
  };

export default shortcutsSupportModule;
