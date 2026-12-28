/* oxlint-disable eslint/max-lines-per-function, eslint/max-statements, eslint/one-var, typescript/prefer-readonly-parameter-types -- Scenario test bodies keep setup and assertions together; scenario tests declare setup and asserted elements near their use; DOM fixtures pass mutable elements and events by design. */
import { type Mock, describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen } from "@solidjs/testing-library";
import type { JSX } from "@solidjs/web";
import confirmDialogModule from "../src/components/confirm-dialog";
import solidHarness from "./support/solid-harness";

const { ConfirmDialog, useConfirmation } = confirmDialogModule,
  { flushStagedWrites } = solidHarness,
  renderDialog = function renderDialog(
    properties: {
      readonly body?: string;
      readonly cancelLabel?: string;
      readonly children?: JSX.Element;
      readonly confirmLabel?: string;
    } = {},
  ): { readonly onCancel: Mock; readonly onConfirm: Mock } {
    const onCancel = vi.fn<() => void>(),
      onConfirm = vi.fn<() => void>();
    render((): JSX.Element => {
      const result = (
        <ConfirmDialog
          body={properties.body}
          cancelLabel={properties.cancelLabel ?? "Keep editing"}
          confirmLabel={properties.confirmLabel ?? "Discard"}
          onCancel={onCancel}
          onConfirm={onConfirm}
          title="Discard changes?"
        >
          {properties.children}
        </ConfirmDialog>
      );
      return result;
    });
    flushStagedWrites();
    return { onCancel, onConfirm };
  },
  pressKey = function pressKey(key: string, isShiftKey = false): void {
    fireEvent.keyDown(document, { key, shiftKey: isShiftKey });
    flushStagedWrites();
  };

describe("confirm dialog content", () => {
  test("renders the title, body, and both labels", () => {
    expect.hasAssertions();

    renderDialog({ body: "Your changes will be lost." });

    expect(
      screen.getByRole("heading", { name: "Discard changes?" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Your changes will be lost.")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Keep editing" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Discard" })).toBeInTheDocument();
  });
});

describe("confirm dialog safe focus", () => {
  test("the safe choice is focused by default", () => {
    expect.hasAssertions();

    renderDialog();

    expect(screen.getByRole("button", { name: "Keep editing" })).toHaveFocus();
  });
});

describe("confirm dialog confirm choice", () => {
  test("confirm reports the confirm choice", () => {
    expect.hasAssertions();

    const { onCancel, onConfirm } = renderDialog();

    fireEvent.click(screen.getByRole("button", { name: "Discard" }));
    flushStagedWrites();

    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onCancel).not.toHaveBeenCalled();
  });
});

describe("confirm dialog cancel choice", () => {
  test("cancel reports the cancel choice", () => {
    expect.hasAssertions();

    const { onCancel, onConfirm } = renderDialog();

    fireEvent.click(screen.getByRole("button", { name: "Keep editing" }));
    flushStagedWrites();

    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });
});

describe("confirm dialog escape choice", () => {
  test("escape abandons without confirming", () => {
    expect.hasAssertions();

    const { onCancel, onConfirm } = renderDialog();

    pressKey("Escape");

    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });
});

describe("confirm dialog focus trap", () => {
  test("tab keeps focus inside the dialog", () => {
    expect.hasAssertions();

    renderDialog();
    const cancel = screen.getByRole("button", { name: "Keep editing" }),
      confirm = screen.getByRole("button", { name: "Discard" });

    cancel.focus();
    pressKey("Tab");

    expect(cancel).toHaveFocus();

    pressKey("Tab", true);

    expect(confirm).toHaveFocus();

    pressKey("Tab");

    expect(cancel).toHaveFocus();
  });

  test("ignores Tab when the dialog has no focusable buttons", () => {
    expect.hasAssertions();

    renderDialog();
    screen.getByRole("button", { name: "Keep editing" }).remove();
    screen.getByRole("button", { name: "Discard" }).remove();

    expect(() => {
      pressKey("Tab");
    }).not.toThrow();
  });
});

describe("confirm dialog detail", () => {
  test("renders supplied children in the detail block", () => {
    expect.hasAssertions();

    renderDialog({ children: <p>Two notes are selected.</p> });

    expect(screen.getByText("Two notes are selected.")).toBeInTheDocument();
  });
});

describe("confirmation controller", () => {
  test("resolves true on confirm and restores focus", async () => {
    expect.hasAssertions();

    const apiState: {
      current?: ReturnType<typeof useConfirmation>;
    } = {};
    const Harness = function Harness(): JSX.Element {
        apiState.current = useConfirmation();
        return <>{apiState.current.dialog}</>;
      },
      opener = document.createElement("button");
    document.body.append(opener);
    opener.focus();
    render((): JSX.Element => <Harness />);
    flushStagedWrites();
    const pending = apiState.current?.confirm({ title: "Delete?" });
    flushStagedWrites();

    expect(apiState.current?.isOpen).toBe(true);
    expect(screen.getByRole("dialog", { name: "Delete?" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
    flushStagedWrites();

    await expect(pending).resolves.toBe(true);
    expect(apiState.current?.isOpen).toBe(false);
    expect(opener).toHaveFocus();

    opener.remove();
  });

  test("a request with no active element still resolves on cancel", async () => {
    expect.hasAssertions();

    const apiState: {
      current?: ReturnType<typeof useConfirmation>;
    } = {};
    const Harness = function Harness(): JSX.Element {
      apiState.current = useConfirmation();
      return <>{apiState.current.dialog}</>;
    };
    render((): JSX.Element => <Harness />);
    flushStagedWrites();
    const activeElement = vi.spyOn(document, "activeElement", "get");
    // eslint-disable-next-line unicorn/no-null -- jsdom reports no focused element as null.
    activeElement.mockReturnValue(null);
    const pending = apiState.current?.confirm({ title: "No focus?" });
    activeElement.mockRestore();
    flushStagedWrites();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    flushStagedWrites();

    await expect(pending).resolves.toBe(false);
  });

  test("a second request cancels the first and cancel resolves false", async () => {
    expect.hasAssertions();

    const apiState: {
      current?: ReturnType<typeof useConfirmation>;
    } = {};
    const Harness = function Harness(): JSX.Element {
      apiState.current = useConfirmation();
      return <>{apiState.current.dialog}</>;
    };
    render((): JSX.Element => <Harness />);
    flushStagedWrites();
    const first = apiState.current?.confirm({ title: "First?" }),
      second = apiState.current?.confirm({ title: "Second?" });
    flushStagedWrites();

    await expect(first).resolves.toBe(false);
    expect(screen.getByRole("dialog", { name: "Second?" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    flushStagedWrites();

    await expect(second).resolves.toBe(false);
  });
});
