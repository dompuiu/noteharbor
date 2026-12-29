/* oxlint-disable typescript/prefer-readonly-parameter-types, eslint/sort-imports, eslint/one-var, eslint/max-statements, eslint/max-lines-per-function, vitest/padding-around-all, unicorn/no-null, vitest/no-conditional-in-test, unicorn-js/prefer-smaller-scope, solid/reactivity -- The harness mirrors the production filter bar props with local signals. */
import { createSignal } from "solid-js";
import { describe, expect, test, vi } from "vitest";
import { fireEvent, screen } from "@solidjs/testing-library";
import type { JSX } from "@solidjs/web";
import TableFilterBar from "../src/components/table-filter-bar";
import fixturesModule from "./support/fixtures";
import renderInRouter from "./support/render-in-router";
import solidHarness from "./support/solid-harness";
import tableColumnsModule from "../src/lib/table-columns";

type FilterCondition = ReturnType<typeof fixturesModule.makeCondition>;
type FilterColumn = NonNullable<
  ReturnType<typeof tableColumnsModule.getTableColumn>
>;

const { makeCondition } = fixturesModule,
  { getTableColumn } = tableColumnsModule,
  { flushStagedWrites } = solidHarness;

const columnFor = function columnFor(key: string): FilterColumn {
  const column = getTableColumn(key);
  if (column === undefined) {
    throw new TypeError(`Missing table column: ${key}`);
  }
  return column;
};

describe("table filter bar hidden chip branches", () => {
  test("commits an edit made from the hidden chips popover", () => {
    expect.hasAssertions();
    localStorage.clear();
    const initial = [
        makeCondition({ field: "serial", id: "c1", value: "SER-1" }),
        makeCondition({
          field: "tags",
          id: "c2",
          negated: true,
          value: "rare",
        }),
        makeCondition({ field: "serial", id: "c3", value: "SER-2" }),
      ],
      [conditions, setConditions] =
        createSignal<readonly FilterCondition[]>(initial),
      Probe = function Probe(): JSX.Element {
        return (
          <TableFilterBar
            availableWidth={60}
            conditions={conditions()}
            handleReference={{ current: null }}
            hasRows={true}
            onConditionsChange={(updater): void => {
              setConditions((current) => {
                if (typeof updater === "function") {
                  return [...updater(current)];
                }
                return [...updater];
              });
            }}
            onFirstRow={vi.fn<() => void>()}
            searchColumns={[columnFor("serial"), columnFor("tags")]}
            tagNames={["alpha", "beta"]}
          />
        );
      },
      rendered = renderInRouter(() => <Probe />);
    flushStagedWrites();

    fireEvent.click(screen.getByRole("button", { name: /more filter/ }));
    flushStagedWrites();

    const dialog = screen.getByRole("dialog", { name: "More filters" });
    fireEvent.click(
      screen.getByRole("button", { name: "Edit Tags filter rare" }),
    );
    flushStagedWrites();

    const input = screen.getByRole("textbox", { name: "Edit Tags filter" });
    expect(dialog).toContainElement(input);
    fireEvent.input(input, { target: { value: "!common" } });
    flushStagedWrites();
    fireEvent.blur(input);
    flushStagedWrites();

    const edited = conditions().find((condition) => condition.id === "c2");
    expect(edited?.value).toBe("common");
    expect(edited?.negated).toBe(true);
    rendered.unmount();
  });
});
