/* oxlint-disable eslint/max-lines-per-function, eslint/max-statements, eslint/one-var -- Add note button test keeps props and DOM assertions together. */
import { describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen } from "@solidjs/testing-library";
import AddNoteButton from "../src/components/add-note-button";
import solidHarness from "./support/solid-harness";

const { flushStagedWrites } = solidHarness;

describe("add note button", () => {
  test("renders the label, shortcut, and click handler", () => {
    expect.hasAssertions();

    const onClick = vi.fn<() => void>();
    render(() => <AddNoteButton onClick={onClick} shortcut="a" />);
    flushStagedWrites();

    const button = screen.getByRole("button", { name: "Add note" });

    expect(button).toHaveClass("button", "button-primary");
    expect(button).toHaveAttribute("data-shortcut", "a");
    expect(button).toHaveTextContent("Add note");

    fireEvent.click(button);

    expect(onClick).toHaveBeenCalledTimes(1);
    expect(button.querySelector("svg")).toHaveAttribute("focusable", "false");
  });

  test("disables the button and omits a missing handler", () => {
    expect.hasAssertions();

    render(() => <AddNoteButton disabled />);
    flushStagedWrites();

    expect(screen.getByRole("button", { name: "Add note" })).toBeDisabled();
  });
});
