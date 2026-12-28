/* oxlint-disable eslint/max-lines-per-function, eslint/max-statements, vitest/max-expects -- Toast interaction cases assert callbacks and dismissal together. */
import { describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen } from "@solidjs/testing-library";
import type { JSX } from "@solidjs/web";
import solidHarness from "./support/solid-harness";
import toastModule from "../src/components/toast";

const { Toast, ToastProvider, useToastHost } = toastModule,
  { flushStagedWrites } = solidHarness,
  actionHandler = vi.fn<() => void>(),
  ProviderHarness = function ProviderHarness(): JSX.Element {
    const host = useToastHost();
    return (
      <button
        onClick={() => {
          host?.show("Moved", "info", {
            label: "Undo",
            onClick: actionHandler,
          });
        }}
        type="button"
      >
        Show
      </button>
    );
  },
  runDirectToast = function runDirectToast(): void {
    const directAction = vi.fn<() => void>(),
      onBlur = vi.fn<() => void>(),
      onFocus = vi.fn<() => void>(),
      onMouseEnter = vi.fn<() => void>(),
      onMouseLeave = vi.fn<() => void>();

    render(() => {
      const toast = (
        <Toast
          action={{ label: "Undo", onClick: directAction }}
          onBlur={onBlur}
          onFocus={onFocus}
          onMouseEnter={onMouseEnter}
          onMouseLeave={onMouseLeave}
          tone="danger"
        >
          Saved
        </Toast>
      );
      return toast;
    });

    {
      const alert = screen.getByRole("alert");

      fireEvent.focus(alert);
      fireEvent.blur(alert);
      fireEvent.mouseEnter(alert);
      fireEvent.mouseLeave(alert);
      fireEvent.click(screen.getByRole("button", { name: "Undo" }));

      expect(onFocus).toHaveBeenCalledTimes(1);
      expect(onBlur).toHaveBeenCalledTimes(1);
      expect(onMouseEnter).toHaveBeenCalledTimes(1);
      expect(onMouseLeave).toHaveBeenCalledTimes(1);
      expect(directAction).toHaveBeenCalledTimes(1);
    }
  },
  runProviderAction = function runProviderAction(): void {
    vi.useFakeTimers();
    actionHandler.mockClear();
    render(() => {
      const provider = (
        <ToastProvider>
          <ProviderHarness />
        </ToastProvider>
      );
      return provider;
    });

    fireEvent.click(screen.getByRole("button", { name: "Show" }));
    flushStagedWrites();

    {
      const status = screen.getByRole("status");

      fireEvent.focus(status);
      fireEvent.blur(status);
      fireEvent.mouseEnter(status);
      fireEvent.mouseLeave(status);
      fireEvent.click(screen.getByRole("button", { name: "Undo" }));
      flushStagedWrites();
    }

    expect(actionHandler).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  };

describe("toast interaction", () => {
  test("renders an action button and forwards pointer and focus callbacks", () => {
    expect.hasAssertions();

    runDirectToast();
  });

  test("an action click runs the caller and dismisses the toast", () => {
    expect.hasAssertions();

    runProviderAction();
  });
});
