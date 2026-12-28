/* oxlint-disable eslint/max-lines, eslint/max-lines-per-function, eslint/max-statements, vitest/max-expects, eslint/one-var, typescript/prefer-readonly-parameter-types -- Scenario suites keep fixture setup and assertions together; scenario test bodies keep setup and assertions together; scenario tests assert related UI outcomes together; scenario tests declare setup and asserted elements near their use; DOM fixtures pass mutable elements and events by design. */
import { describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen, within } from "@solidjs/testing-library";
import BulkOwnershipPanel from "../src/components/bulk-ownership-panel";
import BulkTagPanel from "../src/components/bulk-tag-panel";
import fixturesModule from "./support/fixtures";
import requireElement from "./support/dom";
import solidHarness from "./support/solid-harness";

const { makeNote, makeTag } = fixturesModule,
  { flushStagedWrites } = solidHarness,
  click = function click(element: Element): void {
    fireEvent.click(element);
    flushStagedWrites();
  },
  notes = [
    makeNote({
      id: 1,
      owned: true,
      tags: [
        makeTag({ id: 1, name: "Hoard" }),
        makeTag({ id: 2, name: "hoard" }),
        makeTag({ id: 3, name: " " }),
        makeTag({ id: 4, name: "Silver" }),
      ],
    }),
    makeNote({
      id: 2,
      owned: false,
      tags: [makeTag({ id: 1, name: "Hoard" })],
    }),
  ];

describe("bulk ownership panel", () => {
  test("stages a radio choice and applies it", () => {
    expect.hasAssertions();

    const onApply = vi.fn<(isOwned: boolean) => void>();
    render(() => {
      const result = (
        <BulkOwnershipPanel
          anchor={undefined}
          notes={notes}
          onApply={onApply}
          onClose={vi.fn<() => void>()}
        />
      );
      return result;
    });
    flushStagedWrites();

    const dialog = screen.getByRole("dialog", { name: "Ownership" }),
      apply = within(dialog).getByRole("button", {
        name: "Apply to 2 notes",
      });

    expect(dialog).toHaveTextContent(
      "2 selected notes · set one state for all",
    );
    expect(
      within(dialog).getByRole("radio", { name: "Owned" }),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByRole("radio", { name: "Unowned" }),
    ).toBeInTheDocument();
    expect(within(dialog).getByRole("radio", { name: "Owned" })).toHaveFocus();
    expect(apply).toBeDisabled();

    click(within(dialog).getByRole("radio", { name: "Unowned" }));

    expect(apply).toBeEnabled();
    expect(dialog).toHaveTextContent("Selected notes will be marked unowned.");

    click(apply);

    expect(onApply).toHaveBeenCalledWith(false);
  });

  test("escape closes the panel unless a save is running", () => {
    expect.hasAssertions();

    const onClose = vi.fn<() => void>();
    render(() => {
      const result = (
        <BulkOwnershipPanel
          anchor={undefined}
          notes={notes}
          onApply={vi.fn<() => void>()}
          onClose={onClose}
        />
      );
      return result;
    });
    flushStagedWrites();
    fireEvent.keyDown(screen.getByRole("dialog", { name: "Ownership" }), {
      key: "Escape",
    });
    flushStagedWrites();

    expect(onClose).toHaveBeenCalledTimes(1);

    render(() => {
      const result = (
        <BulkOwnershipPanel
          anchor={undefined}
          notes={notes}
          onApply={vi.fn<() => void>()}
          onClose={onClose}
          saving
        />
      );
      return result;
    });
    flushStagedWrites();
    const dialogs = screen.getAllByRole("dialog", { name: "Ownership" }),
      savingDialog = requireElement(dialogs.at(-1));

    fireEvent.keyDown(savingDialog, { key: "Escape" });
    flushStagedWrites();

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(
      within(savingDialog).getByRole("button", { name: "Close" }),
    ).toBeDisabled();
  });

  test("uses singular wording for one selected note", () => {
    expect.hasAssertions();

    const single = makeNote({ id: 9, owned: false, tags: [] });
    render(() => {
      const result = (
        <BulkOwnershipPanel
          anchor={undefined}
          notes={[single]}
          onApply={vi.fn<() => void>()}
          onClose={vi.fn<() => void>()}
        />
      );
      return result;
    });
    flushStagedWrites();

    const dialog = screen.getByRole("dialog", { name: "Ownership" });

    expect(dialog).toHaveTextContent("1 selected note · set one state for all");
    expect(
      within(dialog).getByRole("button", { name: "Apply to 1 note" }),
    ).toBeInTheDocument();
  });

  test("an error focuses the panel", () => {
    expect.hasAssertions();

    render(() => {
      const result = (
        <BulkOwnershipPanel
          anchor={undefined}
          error="Ownership could not be saved."
          notes={notes}
          onApply={vi.fn<() => void>()}
          onClose={vi.fn<() => void>()}
        />
      );
      return result;
    });
    flushStagedWrites();

    const dialog = screen.getByRole("dialog", { name: "Ownership" });

    expect(dialog).toHaveTextContent("Ownership could not be saved.");
    expect(dialog).toHaveFocus();
  });

  test("traps Tab between panel controls", () => {
    expect.hasAssertions();

    render(() => {
      const result = (
        <BulkOwnershipPanel
          anchor={undefined}
          notes={notes}
          onApply={vi.fn<() => void>()}
          onClose={vi.fn<() => void>()}
        />
      );
      return result;
    });
    flushStagedWrites();
    const dialog = screen.getByRole("dialog", { name: "Ownership" }),
      cancel = within(dialog).getByRole("button", { name: "Cancel" });
    cancel.focus();
    fireEvent.keyDown(cancel, { key: "Tab" });
    flushStagedWrites();

    expect(within(dialog).getByRole("button", { name: "Close" })).toHaveFocus();

    const close = within(dialog).getByRole("button", { name: "Close" });

    close.focus();
    fireEvent.keyDown(close, { key: "Tab", shiftKey: true });
    flushStagedWrites();

    expect(
      within(dialog).getByRole("button", { name: "Cancel" }),
    ).toHaveFocus();
  });

  test("the close, cancel, and primary buttons report actions", () => {
    expect.hasAssertions();

    const onClose = vi.fn<() => void>(),
      onApply = vi.fn<() => void>();
    render(() => {
      const result = (
        <BulkOwnershipPanel
          anchor={undefined}
          notes={notes}
          onApply={onApply}
          onClose={onClose}
        />
      );
      return result;
    });
    flushStagedWrites();
    const dialog = screen.getByRole("dialog", { name: "Ownership" });

    click(within(dialog).getByRole("button", { name: "Cancel" }));

    expect(onClose).toHaveBeenCalledTimes(1);

    click(within(dialog).getByRole("button", { name: "Close" }));

    expect(onClose).toHaveBeenCalledTimes(2);

    click(within(dialog).getByRole("radio", { name: "Owned" }));
    click(within(dialog).getByRole("button", { name: "Apply to 2 notes" }));

    expect(onApply).toHaveBeenCalledWith(true);
  });
});

describe("bulk tag panel", () => {
  test("stages removals, additions, and applies both", () => {
    expect.hasAssertions();

    const onApply =
      vi.fn<
        (change: {
          readonly add: readonly string[];
          readonly remove: readonly string[];
        }) => void
      >();
    render(() => {
      const result = (
        <BulkTagPanel
          anchor={undefined}
          notes={notes}
          onApply={onApply}
          onClearAll={vi.fn<() => void>()}
          onClose={vi.fn<() => void>()}
          vocabulary={["Gold", "Silver"]}
        />
      );
      return result;
    });
    flushStagedWrites();

    const dialog = screen.getByRole("dialog", { name: "Tags" }),
      input = within(dialog).getByRole("combobox", { name: "Add a tag" }),
      apply = within(dialog).getByRole("button", {
        name: "Apply to 2 notes",
      });

    expect(dialog).toHaveTextContent("Hoard");
    expect(dialog).toHaveTextContent("2/2");
    expect(dialog).toHaveTextContent("Silver");
    expect(dialog).toHaveTextContent("1/2");
    expect(apply).toBeDisabled();

    click(
      within(dialog).getByRole("button", {
        name: "Remove Silver from the selected notes",
      }),
    );

    expect(
      within(dialog).getByRole("button", { name: "Undo removal of Silver" }),
    ).toBeInTheDocument();

    fireEvent.input(input, { target: { value: "Gold" } });
    flushStagedWrites();
    fireEvent.keyDown(input, { key: "Enter" });
    flushStagedWrites();

    expect(dialog).toHaveTextContent("Gold");
    expect(apply).toBeEnabled();

    click(apply);

    expect(onApply).toHaveBeenCalledWith({
      add: ["Gold"],
      remove: ["Silver"],
    });
  });

  test("re-adding a staged removal clears it and repeat removals dedupe", () => {
    expect.hasAssertions();

    const onApply =
      vi.fn<
        (change: {
          readonly add: readonly string[];
          readonly remove: readonly string[];
        }) => void
      >();
    render(() => {
      const result = (
        <BulkTagPanel
          anchor={undefined}
          notes={notes}
          onApply={onApply}
          onClearAll={vi.fn<() => void>()}
          onClose={vi.fn<() => void>()}
        />
      );
      return result;
    });
    flushStagedWrites();

    const dialog = screen.getByRole("dialog", { name: "Tags" }),
      input = within(dialog).getByRole("combobox", { name: "Add a tag" }),
      removeSilver = within(dialog).getByRole("button", {
        name: "Remove Silver from the selected notes",
      });

    fireEvent.click(removeSilver);
    fireEvent.click(removeSilver);
    flushStagedWrites();
    fireEvent.input(input, { target: { value: "Silver" } });
    flushStagedWrites();
    fireEvent.keyDown(input, { key: "Enter" });
    flushStagedWrites();

    click(within(dialog).getByRole("button", { name: "Apply to 2 notes" }));

    expect(onApply).toHaveBeenCalledWith({ add: ["Silver"], remove: [] });
  });

  test("removing a staged addition drops it from the add list", () => {
    expect.hasAssertions();

    const onApply =
      vi.fn<
        (change: {
          readonly add: readonly string[];
          readonly remove: readonly string[];
        }) => void
      >();
    render(() => {
      const result = (
        <BulkTagPanel
          anchor={undefined}
          notes={notes}
          onApply={onApply}
          onClearAll={vi.fn<() => void>()}
          onClose={vi.fn<() => void>()}
        />
      );
      return result;
    });
    flushStagedWrites();

    const dialog = screen.getByRole("dialog", { name: "Tags" }),
      input = within(dialog).getByRole("combobox", { name: "Add a tag" });

    fireEvent.input(input, { target: { value: "Silver" } });
    flushStagedWrites();
    fireEvent.keyDown(input, { key: "Enter" });
    flushStagedWrites();
    click(
      within(dialog).getByRole("button", {
        name: "Remove Silver from the selected notes",
      }),
    );
    click(within(dialog).getByRole("button", { name: "Apply to 2 notes" }));

    expect(onApply).toHaveBeenCalledWith({ add: [], remove: ["Silver"] });
  });

  test("close and cancel report the close callback", () => {
    expect.hasAssertions();

    const onClose = vi.fn<() => void>();
    render(() => {
      const result = (
        <BulkTagPanel
          anchor={undefined}
          notes={notes}
          onApply={vi.fn<() => void>()}
          onClearAll={vi.fn<() => void>()}
          onClose={onClose}
        />
      );
      return result;
    });
    flushStagedWrites();
    const dialog = screen.getByRole("dialog", { name: "Tags" });

    click(within(dialog).getByRole("button", { name: "Cancel" }));
    click(within(dialog).getByRole("button", { name: "Close" }));

    expect(onClose).toHaveBeenCalledTimes(2);
  });

  test("undo restores a staged removal and clear all names the union", () => {
    expect.hasAssertions();

    const onClearAll = vi.fn<(names: readonly string[]) => void>();
    render(() => {
      const result = (
        <BulkTagPanel
          anchor={undefined}
          notes={notes}
          onApply={vi.fn<() => void>()}
          onClearAll={onClearAll}
          onClose={vi.fn<() => void>()}
        />
      );
      return result;
    });
    flushStagedWrites();

    const dialog = screen.getByRole("dialog", { name: "Tags" });

    click(
      within(dialog).getByRole("button", {
        name: "Remove Hoard from the selected notes",
      }),
    );
    click(
      within(dialog).getByRole("button", { name: "Undo removal of Hoard" }),
    );

    expect(
      within(dialog).queryByRole("button", { name: "Undo removal of Hoard" }),
    ).toBeNull();

    click(within(dialog).getByRole("button", { name: "Clear all tags…" }));

    expect(onClearAll).toHaveBeenCalledWith(["Hoard", "Silver"]);
  });

  test("shows vocabulary loading and unavailable hints and an empty state", () => {
    expect.hasAssertions();

    render(() => {
      const result = (
        <BulkTagPanel
          anchor={undefined}
          notes={[]}
          onApply={vi.fn<() => void>()}
          onClearAll={vi.fn<() => void>()}
          onClose={vi.fn<() => void>()}
          vocabularyError="no tags"
          vocabularyLoading
        />
      );
      return result;
    });
    flushStagedWrites();

    const dialog = screen.getByRole("dialog", { name: "Tags" });

    expect(dialog).toHaveTextContent("Loading suggestions…");
    expect(dialog).toHaveTextContent("The selection carries no tags yet.");
    expect(
      within(dialog).getByRole("button", { name: "Clear all tags…" }),
    ).toBeDisabled();
  });

  test("exposes suggestion counts in the add-tag list", () => {
    expect.hasAssertions();

    render(() => {
      const result = (
        <BulkTagPanel
          anchor={undefined}
          notes={notes}
          onApply={vi.fn<() => void>()}
          onClearAll={vi.fn<() => void>()}
          onClose={vi.fn<() => void>()}
          vocabulary={["Gold"]}
        />
      );
      return result;
    });
    flushStagedWrites();
    const dialog = screen.getByRole("dialog", { name: "Tags" }),
      input = within(dialog).getByRole("combobox", { name: "Add a tag" });
    fireEvent.input(input, { target: { value: "S" } });
    flushStagedWrites();

    const option = screen.getByRole("option", { name: /Silver/ });

    expect(option).toHaveTextContent("1/2");
  });
});

describe("bulk tag panel vocabulary errors", () => {
  test("names unavailable suggestions when loading is over", () => {
    expect.hasAssertions();

    render(() => {
      const result = (
        <BulkTagPanel
          anchor={undefined}
          notes={notes}
          onApply={vi.fn<() => void>()}
          onClearAll={vi.fn<() => void>()}
          onClose={vi.fn<() => void>()}
          vocabularyError="unavailable"
        />
      );
      return result;
    });
    flushStagedWrites();

    expect(screen.getByRole("dialog", { name: "Tags" })).toHaveTextContent(
      "Suggestions unavailable · the selection's own tags are still listed.",
    );
  });
});
