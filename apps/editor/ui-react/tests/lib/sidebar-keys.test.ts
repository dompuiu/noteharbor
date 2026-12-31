import { describe, expect, test } from "vitest";
import sidebarKeysModule from "../../src/lib/sidebar-keys";

const { shiftArrowDirection, shouldIgnoreSidebarKey, sidebarKeyCommand } =
    sidebarKeysModule,
  key = function key(
    keyName: string,
    modifiers: Readonly<
      Partial<Readonly<Pick<LockedDOMKeyboardEvent, "shiftKey" | "metaKey">>>
    > = {},
  ): KeyboardEvent {
    return new KeyboardEvent("keydown", {
      altKey: false,
      ctrlKey: false,
      key: keyName,
      metaKey: false,
      shiftKey: false,
      ...modifiers,
    });
  },
  inside = { cursorOpen: true, inSidebar: true },
  outside = { cursorOpen: false, inSidebar: false },
  registerBAndCursorTests = function registerBAndCursorTests(): void {
    test("opens the rail on b from the page", () => {
      expect.hasAssertions();
      expect(sidebarKeyCommand(key("b"), outside)).toBe("open");
      expect(sidebarKeyCommand(key("x"), outside)).toBe("none");
    });

    test("moves the cursor through its stops", () => {
      expect.hasAssertions();
      expect(sidebarKeyCommand(key("ArrowDown"), inside)).toBe("next");
      expect(sidebarKeyCommand(key("j"), inside)).toBe("next");
      expect(sidebarKeyCommand(key("ArrowUp"), inside)).toBe("previous");
      expect(sidebarKeyCommand(key("k"), inside)).toBe("previous");
    });
  },
  registerJumpAndTabTests = function registerJumpAndTabTests(): void {
    test("jumps to the first and last cursor stops", () => {
      expect.hasAssertions();
      expect(sidebarKeyCommand(key("Home"), inside)).toBe("first");
      expect(sidebarKeyCommand(key("End"), inside)).toBe("last");
    });

    test("takes Tab over only once the cursor is open", () => {
      expect.hasAssertions();
      expect(sidebarKeyCommand(key("Tab"), inside)).toBe("tab-next");
      expect(sidebarKeyCommand(key("Tab", { shiftKey: true }), inside)).toBe(
        "tab-previous",
      );
      expect(
        sidebarKeyCommand(key("Tab"), { cursorOpen: false, inSidebar: true }),
      ).toBe("none");
    });
  },
  registerActivateTest = function registerActivateTest(): void {
    test("activates the cursor stop on Enter or Space", () => {
      expect.hasAssertions();
      expect(sidebarKeyCommand(key("Enter"), inside)).toBe("activate");
      expect(sidebarKeyCommand(key(" "), inside)).toBe("activate");
    });
  };

describe("shouldIgnoreSidebarKey", () => {
  test("ignores shortcuts the browser or the page owns", () => {
    expect.hasAssertions();
    expect(shouldIgnoreSidebarKey(key("b", { metaKey: true }))).toBe(true);
    expect(shouldIgnoreSidebarKey(key("b", { shiftKey: true }))).toBe(true);
  });

  test("lets the rail's own shifted keys through", () => {
    expect.hasAssertions();
    expect(shouldIgnoreSidebarKey(key("Tab", { shiftKey: true }))).toBe(false);
    expect(shouldIgnoreSidebarKey(key("ArrowUp", { shiftKey: true }))).toBe(
      false,
    );
    expect(shouldIgnoreSidebarKey(key("b"))).toBe(false);
  });
});

describe("shiftArrowDirection", () => {
  test("reads a shifted arrow as a jump direction", () => {
    expect.hasAssertions();
    expect(shiftArrowDirection(key("ArrowDown", { shiftKey: true }))).toBe(1);
    expect(shiftArrowDirection(key("ArrowUp", { shiftKey: true }))).toBe(-1);
  });

  test("ignores unshifted arrows and other shifted keys", () => {
    expect.hasAssertions();
    expect(shiftArrowDirection(key("ArrowDown"))).toBeUndefined();
    expect(shiftArrowDirection(key("Tab", { shiftKey: true }))).toBeUndefined();
  });
});

describe("sidebarKeyCommand", () => {
  registerBAndCursorTests();
  registerJumpAndTabTests();
  registerActivateTest();
});
