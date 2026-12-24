import { type Mock, describe, expect, test, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import ConnectionError from "../../src/components/connection-error";
import userEvent from "@testing-library/user-event";

const renderError = function renderError(properties = {}): {
    onRetry: Mock;
    unmount: () => void;
  } {
    const onRetry = vi.fn<() => void>(),
      view = render(
        <ConnectionError onRetry={onRetry} reason="server" {...properties} />,
      );
    return { onRetry, unmount: view.unmount };
  },
  expectServerAlertExcludesRetry =
    function expectServerAlertExcludesRetry(): void {
      const alert = screen.getByRole("alert");

      expect(alert).toHaveTextContent(
        "Start the editor server, then try again.",
      );
      expect(alert).not.toContainElement(
        screen.getByRole("button", { name: "Try again" }),
      );
    };

describe("connection error server reason", () => {
  test("each reason names the part that failed", () => {
    expect.hasAssertions();

    const { unmount } = renderError();

    expect(
      screen.getByRole("heading", { name: "Can't reach the editor server." }),
    ).toBeInTheDocument();

    unmount();
    renderError({ reason: "database" });

    expect(
      screen.getByRole("heading", { name: "Can't reach the database." }),
    ).toBeInTheDocument();
  });
});

describe("connection error fallback reason", () => {
  test("an unknown reason falls back to the generic copy", () => {
    expect.hasAssertions();

    renderError({ reason: "unexpected" });

    expect(
      screen.getByRole("heading", { name: "Can't check the connection." }),
    ).toBeInTheDocument();
  });
});

describe("connection error focus and alert", () => {
  test("focus moves to the message and the alert excludes the retry button", () => {
    expect.hasAssertions();

    renderError();

    const heading = screen.getByRole("heading", {
      name: "Can't reach the editor server.",
    });

    expect(heading).toHaveFocus();

    expectServerAlertExcludesRetry();
  });
});

describe("connection error reassuring copy", () => {
  test("the message says the notes are unaffected", () => {
    expect.hasAssertions();

    renderError();

    expect(
      screen.getByText("Your notes stay on this device and aren't affected."),
    ).toBeInTheDocument();
  });
});

describe("connection error retry action", () => {
  test("retry reports the click", async () => {
    expect.hasAssertions();

    const { onRetry } = renderError(),
      user = userEvent.setup();

    await user.click(screen.getByRole("button", { name: "Try again" }));

    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});

describe("connection error checking state", () => {
  test("checking disables retry and announces the state", () => {
    expect.hasAssertions();

    renderError({ checking: true });

    const retry = screen.getByRole("button", { name: "Checking…" });

    expect(retry).toBeDisabled();
    expect(screen.getByRole("status")).toHaveTextContent(
      "Checking the connection…",
    );
  });
});
