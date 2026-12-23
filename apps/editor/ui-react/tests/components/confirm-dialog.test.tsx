import { type Mock, describe, expect, test, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import confirmDialogModule from "../../src/components/confirm-dialog";
import userEvent from "@testing-library/user-event";

const { ConfirmDialog } = confirmDialogModule,
  renderDialog = function renderDialog(properties = {}): {
    onCancel: Mock;
    onConfirm: Mock;
  } {
    const onCancel = vi.fn((): void => {}),
      onConfirm = vi.fn((): void => {});
    render(
      <ConfirmDialog
        cancelLabel="Keep editing"
        confirmLabel="Discard"
        onCancel={onCancel}
        onConfirm={onConfirm}
        title="Discard changes?"
        {...properties}
      />,
    );
    return { onCancel, onConfirm };
  };

describe("confirm dialog", () => {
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

  test("the safe choice is focused by default", () => {
    expect.hasAssertions();

    renderDialog();

    expect(screen.getByRole("button", { name: "Keep editing" })).toHaveFocus();
  });

  test("confirm reports the confirm choice", async () => {
    expect.hasAssertions();

    const { onCancel, onConfirm } = renderDialog(),
      user = userEvent.setup();

    await user.click(screen.getByRole("button", { name: "Discard" }));

    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onCancel).not.toHaveBeenCalled();
  });

  test("cancel reports the cancel choice", async () => {
    expect.hasAssertions();

    const { onCancel, onConfirm } = renderDialog(),
      user = userEvent.setup();

    await user.click(screen.getByRole("button", { name: "Keep editing" }));

    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  test("escape abandons without confirming", async () => {
    expect.hasAssertions();

    const { onCancel, onConfirm } = renderDialog(),
      user = userEvent.setup();

    await user.keyboard("{Escape}");

    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  test("tab keeps focus inside the dialog", async () => {
    expect.hasAssertions();

    renderDialog();
    const user = userEvent.setup(),
      cancel = screen.getByRole("button", { name: "Keep editing" }),
      confirm = screen.getByRole("button", { name: "Discard" });

    await user.tab();

    expect(confirm).toHaveFocus();

    await user.tab();

    expect(cancel).toHaveFocus();

    await user.tab({ shift: true });

    expect(confirm).toHaveFocus();
  });
});
