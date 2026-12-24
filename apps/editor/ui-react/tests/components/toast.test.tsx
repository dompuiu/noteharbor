import { type JSX, type RefObject, createRef } from "react";
import { act, render, screen } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import type UiTypes from "../../src/types/ui";
import toastModule from "../../src/components/toast";
import userEvent from "@testing-library/user-event";

var { TOAST_DURATION_MS, Toast, ToastHost, ToastProvider, useToastHost } =
  toastModule;

const ONE_SECOND_MS = 1000,
  setupTimedToastHost =
    function setupTimedToastHost(): RefObject<UiTypes.ToastHandle | null> {
      vi.useFakeTimers();
      const toastReference = createRef<UiTypes.ToastHandle>();
      render(<ToastHost toastRef={toastReference} />);
      return toastReference;
    },
  advanceTimers = function advanceTimers(ms: number): void {
    act(() => {
      vi.advanceTimersByTime(ms);
    });
  },
  Raiser = function Raiser(): JSX.Element {
    const toastHost = useToastHost();

    return (
      <button
        onClick={() => {
          const returnValue = toastHost?.current?.show(
            "Couldn't save the new order — it was restored.",
            "danger",
          );
          return returnValue;
        }}
        type="button"
      >
        Fail a move
      </button>
    );
  },
  runPresentationSuccess = function runPresentationSuccess(): void {
    render(<Toast>Tags updated on 2 notes</Toast>);

    const toast = screen.getByRole("status");

    expect(toast).toHaveTextContent("Tags updated on 2 notes");
    expect(toast).toHaveClass("toast", "toast--success");
  },
  runPresentationFailure = function runPresentationFailure(): void {
    render(<Toast tone="danger">Could not save the note.</Toast>);

    const toast = screen.getByRole("alert");

    expect(toast).toHaveTextContent("Could not save the note.");
    expect(toast).toHaveClass("toast", "toast--danger");
  },
  runHostShows = function runHostShows(): void {
    vi.useFakeTimers();
    const toastReference = createRef<UiTypes.ToastHandle>();
    render(<ToastHost toastRef={toastReference} />);

    act(() => {
      toastReference.current?.show("Could not delete the notes.", "danger");
    });

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Could not delete the notes.",
    );

    act(() => {
      vi.advanceTimersByTime(TOAST_DURATION_MS);
    });

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  },
  showMovedAndReplace = function showMovedAndReplace(
    toastReference: Readonly<RefObject<UiTypes.ToastHandle | null>>,
  ): void {
    act(() => {
      toastReference.current?.show("Moved to Other.");
    });
    act(() => {
      advanceTimers(TOAST_DURATION_MS - ONE_SECOND_MS);
      toastReference.current?.show("Tags updated on 2 notes", "success");
    });
  },
  runHostReplaces = function runHostReplaces(): void {
    const toastReference = setupTimedToastHost();

    showMovedAndReplace(toastReference);

    expect(screen.getAllByRole("status")).toHaveLength(1);
    expect(screen.getByRole("status")).toHaveTextContent(
      "Tags updated on 2 notes",
    );

    advanceTimers(TOAST_DURATION_MS - ONE_SECOND_MS);

    expect(screen.getByRole("status")).toBeInTheDocument();

    advanceTimers(ONE_SECOND_MS);

    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  };

describe("toast presentation", () => {
  test("a confirmation is a polite status card with its tone's class", () => {
    expect.hasAssertions();

    runPresentationSuccess();
  });

  test("a failure is an assertive alert card", () => {
    expect.hasAssertions();

    runPresentationFailure();
  });
});

describe("toast host", () => {
  test("shows the message and tone it is handed, then clears itself", () => {
    expect.hasAssertions();

    runHostShows();
  });

  // A replacement message restarts the clock instead of stacking cards.
  test("a second message replaces the first and restarts its timer", () => {
    expect.hasAssertions();

    runHostReplaces();
  });
});

describe("toast provider", () => {
  test("one host serves every surface under it", async () => {
    expect.hasAssertions();

    const user = userEvent.setup();

    render(
      <ToastProvider>
        <Raiser />
      </ToastProvider>,
    );

    await user.click(screen.getByRole("button", { name: "Fail a move" }));

    // One card, raised through the shell's host, in the shared danger tone.
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Couldn't save the new order — it was restored.",
    );
  });
});
