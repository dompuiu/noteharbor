/* oxlint-disable eslint/max-lines-per-function, typescript/prefer-readonly-parameter-types, eslint/sort-imports, eslint/one-var, eslint/arrow-body-style, vitest/padding-around-all, unicorn-js/consistent-arrow-return-style, typescript/strict-void-return -- Bulk panel stand-in invokes onPrimary even while disabled to exercise the guard. */
import { describe, expect, test, vi } from "vitest";
import { render, screen } from "@solidjs/testing-library";
import type { JSX } from "@solidjs/web";
import BulkTagPanel from "../src/components/bulk-tag-panel";
import fixturesModule from "./support/fixtures";
import solidHarness from "./support/solid-harness";

vi.mock("../src/components/bulk-panel", () => {
  return {
    default: (properties: {
      readonly onPrimary: () => void;
      readonly primaryDisabled?: boolean;
      readonly primaryLabel: string;
    }): JSX.Element => (
      <div
        data-testid="mock-bulk-panel"
        data-disabled={String(properties.primaryDisabled)}
      >
        <button onClick={properties.onPrimary} type="button">
          {properties.primaryLabel}
        </button>
      </div>
    ),
  };
});

const { makeNote, makeTag } = fixturesModule,
  { flushStagedWrites } = solidHarness;

describe("bulk tag panel apply guard", () => {
  test("ignores a primary action when no tags are staged", () => {
    expect.hasAssertions();
    const onApply = vi.fn(),
      rendered = render(() => (
        <BulkTagPanel
          anchor={undefined}
          notes={[
            makeNote({ id: 1, tags: [makeTag({ id: 1, name: "silver" })] }),
          ]}
          onApply={onApply}
          onClearAll={vi.fn<() => void>()}
          onClose={vi.fn<() => void>()}
        />
      ));
    flushStagedWrites();

    const panel = screen.getByTestId("mock-bulk-panel");
    expect(panel).toHaveAttribute("data-disabled", "true");
    screen.getByRole("button", { name: "Apply to 1 note" }).click();
    flushStagedWrites();
    expect(onApply).not.toHaveBeenCalled();
    rendered.unmount();
  });
});
