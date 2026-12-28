import { type Mock, describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen } from "@solidjs/testing-library";
import ConnectionError from "../src/components/connection-error";

// eslint-disable-next-line max-lines-per-function -- renders the card with per-test properties.
const renderError = function renderError(
    properties: {
      readonly checking?: boolean;
      readonly reason?: string;
    } = {},
  ): {
    onRetry: Mock;
    unmount: () => void;
  } {
    const onRetry = vi.fn<() => void>(),
      view = render(() => {
        const content = (
          <ConnectionError
            checking={properties.checking}
            onRetry={onRetry}
            // eslint-disable-next-line typescript/no-unsafe-type-assertion -- Test drives an unknown runtime reason fallback.
            reason={(properties.reason ?? "server") as "server"}
          />
        );
        return content;
      });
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
  test("retry reports the click", () => {
    expect.hasAssertions();

    const { onRetry } = renderError();

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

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
