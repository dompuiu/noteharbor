import { describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen } from "@solidjs/testing-library";
import toastModule, { type ToastHostController } from "../src/components/toast";
import type { JSX } from "@solidjs/web";
import solidHarness from "./support/solid-harness";

const { TOAST_DURATION_MS, Toast, ToastHost, ToastProvider, useToastHost } =
    toastModule,
  { flushStagedWrites } = solidHarness,
  ONE_SECOND_MS = 1000,
  controllerState: { current: ToastHostController | undefined } = {
    current: undefined,
  },
  HostHarness = function HostHarness(): JSX.Element {
    const controller = toastModule.createToastHostController();
    controllerState.current = controller;
    return <ToastHost controller={controller} />;
  },
  requireController = function requireController(): ToastHostController {
    const controller = controllerState.current;
    if (!controller) {
      throw new Error("Toast host controller is not mounted");
    }
    return controller;
  },
  setupTimedToastHost = function setupTimedToastHost(): ToastHostController {
    vi.useFakeTimers();
    controllerState.current = undefined;
    render(() => <HostHarness />);
    return requireController();
  },
  advanceTimers = function advanceTimers(ms: number): void {
    vi.advanceTimersByTime(ms);
    flushStagedWrites();
  },
  Raiser = function Raiser(): JSX.Element {
    const toastHost = useToastHost();

    return (
      <button
        onClick={() => {
          toastHost?.show(
            "Couldn't save the new order — it was restored.",
            "danger",
          );
        }}
        type="button"
      >
        Fail a move
      </button>
    );
  },
  runPresentationSuccess = function runPresentationSuccess(): void {
    render(() => <Toast>Tags updated on 2 notes</Toast>);

    const toast = screen.getByRole("status");

    expect(toast).toHaveTextContent("Tags updated on 2 notes");
    expect(toast).toHaveClass("toast", "toast--success");
  },
  runPresentationFailure = function runPresentationFailure(): void {
    render(() => <Toast tone="danger">Could not save the note.</Toast>);

    const toast = screen.getByRole("alert");

    expect(toast).toHaveTextContent("Could not save the note.");
    expect(toast).toHaveClass("toast", "toast--danger");
  },
  runHostShows = function runHostShows(): void {
    const controller = setupTimedToastHost();

    controller.handle.show("Could not delete the notes.", "danger");
    flushStagedWrites();

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Could not delete the notes.",
    );

    advanceTimers(TOAST_DURATION_MS);

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  },
  showFirstToast = function showFirstToast(
    controller: ToastHostController,
  ): void {
    controller.handle.show("Moved to Other.");
    flushStagedWrites();
  },
  runHostReplaces = function runHostReplaces(): void {
    const controller = setupTimedToastHost();

    showFirstToast(controller);
    advanceTimers(TOAST_DURATION_MS - ONE_SECOND_MS);
    controller.handle.show("Tags updated on 2 notes", "success");
    flushStagedWrites();

    expect(screen.getAllByRole("status")).toHaveLength(1);
    expect(screen.getByRole("status")).toHaveTextContent(
      "Tags updated on 2 notes",
    );

    advanceTimers(TOAST_DURATION_MS - ONE_SECOND_MS);

    expect(screen.getByRole("status")).toBeInTheDocument();
  },
  runHostExpires = function runHostExpires(): void {
    const controller = setupTimedToastHost();

    showFirstToast(controller);
    advanceTimers(TOAST_DURATION_MS - ONE_SECOND_MS);
    controller.handle.show("Tags updated on 2 notes", "success");
    flushStagedWrites();
    advanceTimers(TOAST_DURATION_MS - ONE_SECOND_MS);
    advanceTimers(ONE_SECOND_MS);

    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  },
  runHostCleanup = function runHostCleanup(): void {
    controllerState.current = undefined;
    vi.useFakeTimers();
    const clearTimeoutSpy = vi.spyOn(globalThis, "clearTimeout"),
      view = render(() => <HostHarness />);
    requireController().handle.show("Moved to Other.");
    flushStagedWrites();
    view.unmount();

    expect(clearTimeoutSpy).toHaveBeenCalled();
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

// eslint-disable-next-line max-lines-per-function -- covers every toast host behavior.
describe("toast host", () => {
  test("shows the message and tone it is handed, then clears itself", () => {
    expect.hasAssertions();

    runHostShows();
  });

  test("a second message replaces the first and restarts its timer", () => {
    expect.hasAssertions();

    runHostReplaces();
  });

  test("a replaced message expires after its own duration", () => {
    expect.hasAssertions();

    runHostExpires();
  });

  test("unmounting the host clears its pending timer", () => {
    expect.hasAssertions();

    runHostCleanup();
  });
});

// eslint-disable-next-line max-lines-per-function -- covers provider-level toast behavior.
describe("toast provider", () => {
  test("one host serves every surface under it", () => {
    expect.hasAssertions();

    render(() => {
      const provider = (
        <ToastProvider>
          <Raiser />
        </ToastProvider>
      );
      return provider;
    });

    fireEvent.click(screen.getByRole("button", { name: "Fail a move" }));
    flushStagedWrites();

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Couldn't save the new order — it was restored.",
    );
  });
});
