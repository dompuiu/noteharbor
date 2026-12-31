/* oxlint-disable eslint/max-lines-per-function, eslint/max-statements, eslint/no-magic-numbers, typescript/prefer-readonly-parameter-types, vitest/max-expects, vitest/padding-around-all -- Sidebar key tests map keyboard events to cursor commands. */
import { describe, expect, test } from "vitest";
import sidebarKeysModule from "../src/lib/sidebar-keys";

const { shiftArrowDirection, shouldIgnoreSidebarKey, sidebarKeyCommand } =
    sidebarKeysModule,
  keyEvent = function keyEvent(
    key: string,
    options: Readonly<{
      readonly altKey?: boolean;
      readonly ctrlKey?: boolean;
      readonly metaKey?: boolean;
      readonly shiftKey?: boolean;
    }> = {},
  ): LockedDOMKeyboardEvent {
    return new KeyboardEvent("keydown", {
      altKey: options.altKey === true,
      ctrlKey: options.ctrlKey === true,
      key,
      metaKey: options.metaKey === true,
      shiftKey: options.shiftKey === true,
    });
  },
  runShiftDirections = function runShiftDirections(): void {
    expect(shiftArrowDirection(keyEvent("ArrowDown"))).toBeUndefined();
    expect(shiftArrowDirection(keyEvent("ArrowDown", { shiftKey: true }))).toBe(
      1,
    );
    expect(shiftArrowDirection(keyEvent("ArrowUp", { shiftKey: true }))).toBe(
      -1,
    );
    expect(
      shiftArrowDirection(keyEvent("Enter", { shiftKey: true })),
    ).toBeUndefined();
  },
  runIgnoredKeys = function runIgnoredKeys(): void {
    expect(shouldIgnoreSidebarKey(keyEvent("b", { metaKey: true }))).toBe(true);
    expect(shouldIgnoreSidebarKey(keyEvent("b", { ctrlKey: true }))).toBe(true);
    expect(shouldIgnoreSidebarKey(keyEvent("b", { altKey: true }))).toBe(true);
    expect(shouldIgnoreSidebarKey(keyEvent("Tab", { shiftKey: true }))).toBe(
      false,
    );
    expect(
      shouldIgnoreSidebarKey(keyEvent("ArrowDown", { shiftKey: true })),
    ).toBe(false);
    expect(shouldIgnoreSidebarKey(keyEvent("x", { shiftKey: true }))).toBe(
      true,
    );
    expect(shouldIgnoreSidebarKey(keyEvent("b"))).toBe(false);
  },
  runCommands = function runCommands(): void {
    expect(
      sidebarKeyCommand(keyEvent("b"), {
        cursorOpen: false,
        inSidebar: false,
      }),
    ).toBe("open");
    expect(
      sidebarKeyCommand(keyEvent("x"), {
        cursorOpen: false,
        inSidebar: false,
      }),
    ).toBe("none");
    expect(
      sidebarKeyCommand(keyEvent("Tab"), {
        cursorOpen: false,
        inSidebar: true,
      }),
    ).toBe("none");
    expect(
      sidebarKeyCommand(keyEvent("Tab"), {
        cursorOpen: true,
        inSidebar: true,
      }),
    ).toBe("tab-next");
    expect(
      sidebarKeyCommand(keyEvent("Tab", { shiftKey: true }), {
        cursorOpen: true,
        inSidebar: true,
      }),
    ).toBe("tab-previous");
    expect(
      sidebarKeyCommand(keyEvent("j"), {
        cursorOpen: true,
        inSidebar: true,
      }),
    ).toBe("next");
    expect(
      sidebarKeyCommand(keyEvent("k"), {
        cursorOpen: true,
        inSidebar: true,
      }),
    ).toBe("previous");
    expect(
      sidebarKeyCommand(keyEvent("Home"), {
        cursorOpen: true,
        inSidebar: true,
      }),
    ).toBe("first");
    expect(
      sidebarKeyCommand(keyEvent("End"), {
        cursorOpen: true,
        inSidebar: true,
      }),
    ).toBe("last");
    expect(
      sidebarKeyCommand(keyEvent("Enter"), {
        cursorOpen: true,
        inSidebar: true,
      }),
    ).toBe("activate");
    expect(
      sidebarKeyCommand(keyEvent(" "), {
        cursorOpen: true,
        inSidebar: true,
      }),
    ).toBe("activate");
    expect(
      sidebarKeyCommand(keyEvent("x"), {
        cursorOpen: true,
        inSidebar: true,
      }),
    ).toBe("none");
  };

describe("sidebar keys", () => {
  test("maps shifted arrows to row jumps", () => {
    expect.hasAssertions();
    runShiftDirections();
  });

  test("ignores modifier shortcuts and unrelated shifted keys", () => {
    expect.hasAssertions();
    runIgnoredKeys();
  });

  test("maps keys to cursor commands for inside and outside focus", () => {
    expect.hasAssertions();
    runCommands();
  });
});
