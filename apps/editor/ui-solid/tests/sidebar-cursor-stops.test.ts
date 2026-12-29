/* oxlint-disable eslint/max-lines-per-function, eslint/max-statements, eslint/no-magic-numbers, eslint/one-var, eslint/sort-imports, typescript/prefer-readonly-parameter-types, unicorn-js/consistent-arrow-return-style, unicorn-js/no-keyword-prefix, vitest/max-expects, vitest/padding-around-all -- Cursor stop helpers inspect DOM attributes and immutable stop lists. */
import { describe, expect, test } from "vitest";
import sidebarCursorStopsModule from "../src/lib/sidebar-cursor-stops";
import type { CursorStop, SidebarItem } from "../src/components/sidebar-model";

const { stopFromActiveElement, stopFromCursorIndex } = sidebarCursorStopsModule,
  item = (key: string): SidebarItem => ({
    icon: "list",
    key,
    label: key,
    to: `/${key}`,
  }),
  stops: readonly CursorStop[] = [
    { key: "pin", kind: "pin" },
    { item: item("first"), key: "first", kind: "item" },
    { item: item("second"), key: "second", kind: "item" },
  ],
  makeRow = function makeRow(indexValue?: string): {
    readonly link: HTMLButtonElement;
    readonly nav: HTMLElement;
    readonly row: HTMLElement;
  } {
    const nav = document.createElement("nav"),
      row = document.createElement("div"),
      link = document.createElement("button");
    row.className = "sidebar-row";
    link.className = "sidebar-link";
    if (indexValue !== undefined) {
      link.dataset.sidebarIndex = indexValue;
    }
    row.append(link);
    nav.append(row);
    document.body.append(nav);
    link.focus();
    return { link, nav, row };
  },
  runStopFromCursorIndex = function runStopFromCursorIndex(): void {
    expect(stopFromCursorIndex(stops, 0)).toBeUndefined();
    expect(stopFromCursorIndex(stops, 1)?.key).toBe("first");
    expect(stopFromCursorIndex(stops, 2)?.key).toBe("second");
    expect(stopFromCursorIndex(stops, 9)).toBeUndefined();
    expect(stopFromCursorIndex(stops, -1)?.key).toBe("second");
  },
  runStopFromActiveElement = function runStopFromActiveElement(): void {
    const outside = document.createElement("button");
    document.body.append(outside);
    outside.focus();
    expect(
      stopFromActiveElement(stops, { current: document.body }),
    ).toBeUndefined();

    expect(
      stopFromActiveElement(stops, {
        current: document.createElement("nav"),
      }),
    ).toBeUndefined();

    const { link, nav } = makeRow("1");
    expect(stopFromActiveElement(stops, { current: nav })?.key).toBe("first");

    link.dataset.sidebarIndex = "not-a-number";
    expect(stopFromActiveElement(stops, { current: nav })).toBeUndefined();

    link.dataset.sidebarIndex = "0";
    expect(stopFromActiveElement(stops, { current: nav })).toBeUndefined();

    link.dataset.sidebarIndex = "9";
    expect(stopFromActiveElement(stops, { current: nav })).toBeUndefined();

    nav.remove();
    outside.remove();
  },
  runMissingLink = function runMissingLink(): void {
    const nav = document.createElement("nav"),
      row = document.createElement("div"),
      active = document.createElement("button");
    row.className = "sidebar-row";
    active.className = "sidebar-link";
    row.append(active);
    nav.append(row);
    document.body.append(nav);
    active.focus();

    expect(stopFromActiveElement(stops, { current: nav })).toBeUndefined();

    nav.remove();
  },
  runNoRow = function runNoRow(): void {
    const nav = document.createElement("nav"),
      active = document.createElement("button");
    nav.append(active);
    document.body.append(nav);
    active.focus();

    expect(stopFromActiveElement(stops, { current: nav })).toBeUndefined();

    nav.remove();
  };

describe("sidebar cursor stop helpers", () => {
  test("resolves item stops by cursor index", () => {
    expect.hasAssertions();

    runStopFromCursorIndex();
  });

  test("resolves the focused sidebar link to its item stop", () => {
    expect.hasAssertions();

    runStopFromActiveElement();
  });

  test("ignores rows without a sidebar link", () => {
    expect.hasAssertions();

    runMissingLink();
  });

  test("ignores focus outside a sidebar row", () => {
    expect.hasAssertions();

    runNoRow();
  });
});
