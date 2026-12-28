/* oxlint-disable eslint/max-lines, eslint/max-lines-per-function, eslint/max-statements, vitest/max-expects, eslint/one-var -- Scenario suites keep fixture setup and assertions together; scenario test bodies keep setup and assertions together; scenario tests assert related UI outcomes together; scenario tests declare setup and asserted elements near their use. */
import { describe, expect, test, vi } from "vitest";
import bulkPanelLayoutModule from "../src/components/bulk-panel-layout";
import collectTagNames from "../src/lib/tag-names";
import dialogFocusModule from "../src/lib/dialog-focus";
import domTypeGuards from "../src/lib/dom-guards";
import fixturesModule from "./support/fixtures";
import keyboardModule from "../src/lib/keyboard";
import listboxChromeModule from "../src/lib/listbox-chrome";
import menuNavigation from "../src/lib/menu-navigation";
import tagsModule from "../src/lib/tags";

const PANEL_WIDTH = 360,
  VIEWPORT_HEIGHT_SHARE = 0.7,
  { directionOf, hasModifierPressed, isNativeControl } = keyboardModule,
  { ariaControlsFor, highlightedClassName, optionRefFor } = listboxChromeModule,
  { normalizeTag, splitTagInput, tagKey } = tagsModule,
  { makeNote, makeTag } = fixturesModule,
  callWrong = function callWrong(
    guard: (value: LockedElement) => unknown,
    value: unknown,
  ): void {
    expect(() => {
      Reflect.apply(guard, undefined, [value]);
    }).toThrow(TypeError);
  };

describe("dom guards", () => {
  test("returns the narrowed runtime values", () => {
    expect.hasAssertions();

    const element = document.createElement("div"),
      form = document.createElement("form"),
      input = document.createElement("input");

    expect(domTypeGuards.requireElement(element)).toBe(element);
    expect(domTypeGuards.requireHTMLElement(element)).toBe(element);
    expect(domTypeGuards.requireHTMLFormElement(form)).toBe(form);
    expect(domTypeGuards.requireHTMLInputElement(input)).toBe(input);
    expect(domTypeGuards.requireNode(element)).toBe(element);
  });

  test("rejects values of the wrong runtime type", () => {
    expect.hasAssertions();

    callWrong(
      (value: LockedElement): unknown => domTypeGuards.requireElement(value),
      document.createTextNode("x"),
    );
    callWrong(
      (value: LockedElement): unknown =>
        domTypeGuards.requireHTMLElement(value),
      document.createTextNode("x"),
    );
    callWrong(
      (value: LockedElement): unknown =>
        domTypeGuards.requireHTMLFormElement(value),
      document.createElement("div"),
    );
    callWrong(
      (value: LockedElement): unknown =>
        domTypeGuards.requireHTMLInputElement(value),
      document.createElement("div"),
    );
    callWrong(
      (value: LockedElement): unknown => domTypeGuards.requireNode(value),
      "not-a-node",
    );
  });
});

describe("bulk panel layout and dialog focus", () => {
  test("handles a missing panel, an empty panel, and non-Tab keys", () => {
    expect.hasAssertions();

    bulkPanelLayoutModule.trapPanelTab(
      new KeyboardEvent("keydown", { key: "Tab" }),
    );
    bulkPanelLayoutModule.trapPanelTab(
      new KeyboardEvent("keydown", { key: "Tab" }),
      document.createElement("div"),
    );

    expect(
      dialogFocusModule(
        new KeyboardEvent("keydown", { key: "Escape" }),
        // eslint-disable-next-line unicorn/no-useless-undefined -- Checks a missing dialog container.
        undefined,
      ),
    ).toBe(false);
    expect(
      dialogFocusModule(
        new KeyboardEvent("keydown", { key: "Tab" }),
        // eslint-disable-next-line unicorn/no-useless-undefined -- Checks a missing dialog container.
        undefined,
      ),
    ).toBe(true);
  });

  test("leaves Tab alone when focus starts outside the panel", () => {
    expect.hasAssertions();

    const container = document.createElement("div"),
      first = document.createElement("button"),
      outside = document.createElement("button");
    container.append(first);
    document.body.append(container, outside);
    outside.focus();

    const handled = dialogFocusModule(
      new KeyboardEvent("keydown", { key: "Tab" }),
      container,
    );

    expect(handled).toBe(false);

    container.remove();
    outside.remove();
  });

  test("wraps from the dialog container itself", () => {
    expect.hasAssertions();

    const container = document.createElement("div"),
      first = document.createElement("button"),
      last = document.createElement("button");
    container.tabIndex = -1;
    container.append(first, last);
    document.body.append(container);
    container.focus();

    const handled = dialogFocusModule(
      new KeyboardEvent("keydown", { key: "Tab" }),
      container,
    );

    expect(handled).toBe(true);
    expect(first).toHaveFocus();

    const inside = dialogFocusModule(
      new KeyboardEvent("keydown", { key: "Tab" }),
      container,
    );

    expect(inside).toBe(false);

    container.remove();
  });

  test("positions the bulk panel from a measured selection bar", () => {
    expect.hasAssertions();

    const anchor = document.createElement("div");
    anchor.getBoundingClientRect = (): DOMRect => {
      const result = {
        bottom: 640,
        height: 40,
        left: 400,
        right: 600,
        toJSON: (): Record<string, never> => ({}),
        top: 600,
        width: 200,
        x: 400,
        y: 600,
      };
      return result;
    };

    expect(
      bulkPanelLayoutModule.panelLayout(anchor, PANEL_WIDTH),
    ).toStrictEqual({
      bottom: 174,
      left: 320,
      maxHeight: window.innerHeight * VIEWPORT_HEIGHT_SHARE,
      width: PANEL_WIDTH,
    });
  });
});

describe("keyboard helpers", () => {
  test("maps arrows and letters to directions", () => {
    expect.hasAssertions();

    expect(directionOf({ key: "ArrowUp" })).toBe("up");
    expect(directionOf({ key: "ArrowRight" })).toBe("right");
    expect(directionOf({ key: "ArrowDown" })).toBe("down");
    expect(directionOf({ key: "ArrowLeft" })).toBe("left");
    expect(directionOf({ key: "h" })).toBe("left");
    expect(directionOf({ key: "J" })).toBe("down");
    expect(directionOf({ key: "k" })).toBe("up");
    expect(directionOf({ key: "l" })).toBe("right");
    expect(directionOf({ key: "x" })).toBeUndefined();
  });

  test("detects modifier presses and native controls", () => {
    expect.hasAssertions();

    expect(
      hasModifierPressed({ altKey: false, ctrlKey: false, metaKey: true }),
    ).toBe(true);
    expect(
      hasModifierPressed({ altKey: false, ctrlKey: false, metaKey: false }),
    ).toBe(false);

    const button = document.createElement("button"),
      child = document.createElement("span"),
      plain = document.createElement("div");
    button.append(child);

    expect(isNativeControl(button)).toBe(true);
    expect(isNativeControl(child)).toBe(true);
    expect(isNativeControl(plain)).toBe(false);
    expect(isNativeControl()).toBe(false);
  });
});

describe("menu navigation", () => {
  test("moves focus through enabled items and wraps", () => {
    expect.hasAssertions();

    const panel = document.createElement("div"),
      first = document.createElement("button"),
      disabled = document.createElement("button"),
      last = document.createElement("button");
    first.setAttribute("role", "menuitem");
    disabled.setAttribute("role", "menuitem");
    disabled.disabled = true;
    last.setAttribute("role", "menuitem");
    panel.append(first, disabled, last);
    document.body.append(panel);

    first.focus();
    menuNavigation(
      new KeyboardEvent("keydown", { key: "ArrowDown" }),
      panel,
      '[role="menuitem"]',
    );

    expect(last).toHaveFocus();

    menuNavigation(
      new KeyboardEvent("keydown", { key: "ArrowDown" }),
      panel,
      '[role="menuitem"]',
    );

    expect(first).toHaveFocus();

    menuNavigation(
      new KeyboardEvent("keydown", { key: "End" }),
      panel,
      '[role="menuitem"]',
    );

    expect(last).toHaveFocus();

    menuNavigation(
      new KeyboardEvent("keydown", { key: "Home" }),
      panel,
      '[role="menuitem"]',
    );

    expect(first).toHaveFocus();

    menuNavigation(
      new KeyboardEvent("keydown", { key: "x" }),
      panel,
      '[role="menuitem"]',
    );

    expect(first).toHaveFocus();

    menuNavigation(
      new KeyboardEvent("keydown", { key: "ArrowUp" }),
      panel,
      '[role="menuitem"]',
    );

    expect(last).toHaveFocus();

    last.blur();
    menuNavigation(
      new KeyboardEvent("keydown", { key: "ArrowDown" }),
      panel,
      '[role="menuitem"]',
    );

    expect(first).toHaveFocus();

    menuNavigation(
      new KeyboardEvent("keydown", { key: "ArrowDown" }),
      undefined,
      '[role="menuitem"]',
    );

    expect(first).toHaveFocus();

    panel.remove();
  });
});

describe("listbox chrome", () => {
  test("resolves aria controls, highlight classes, and option refs", () => {
    expect.hasAssertions();

    expect(ariaControlsFor(true, "listbox-id")).toBe("listbox-id");
    expect(ariaControlsFor(false, "listbox-id")).toBeUndefined();
    expect(highlightedClassName(true)).toBe(" is-highlighted");
    expect(highlightedClassName(false)).toBe("");

    const scroll = vi.fn<() => void>(),
      highlightedReference = optionRefFor(true, scroll),
      plainReference = optionRefFor(false, scroll);

    expect(highlightedReference).toBe(scroll);
    expect(plainReference).toBeUndefined();
  });
});

describe("tag names and normalization", () => {
  test("normalizes, keys, and splits comma-separated input", () => {
    expect.hasAssertions();

    expect(normalizeTag("  silver   proof  ")).toBe("silver proof");
    expect(tagKey("  Silver PROOF ")).toBe("silver proof");
    expect(splitTagInput(" one, two ,, three ")).toStrictEqual([
      "one",
      "two",
      "three",
    ]);
  });

  test("collects distinct tag names sorted by locale", () => {
    expect.hasAssertions();

    const names = collectTagNames([
      makeNote({
        tags: [
          makeTag({ name: "Silver" }),
          makeTag({ name: "gold" }),
          makeTag({ name: " silver " }),
        ],
      }),
      makeNote({ tags: [] }),
    ]);

    expect(names).toStrictEqual(["gold", "Silver"]);
    expect(collectTagNames()).toStrictEqual([]);
  });
});
