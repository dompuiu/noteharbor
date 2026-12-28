/* oxlint-disable eslint/max-lines-per-function, eslint/max-statements -- Hydration timing cases share helpers and assertions. */
import { describe, expect, test } from "vitest";
import { render, screen, waitFor } from "@solidjs/testing-library";
import HydratedTableRoute from "../src/components/hydrated-table-route";
import noop from "./support/noop";
import solidHarness from "./support/solid-harness";

interface Deferred {
  readonly promise: Promise<void>;
  readonly reject: (error: Readonly<Error>) => void;
  readonly resolve: () => void;
}

const { resolveStagedWrites } = solidHarness,
  createDeferred = function createDeferred(): Deferred {
    const handlers: {
        reject: (error: Readonly<Error>) => void;
        resolve: () => void;
      } = { reject: noop, resolve: noop },
      promise = new Promise<void>((resolve, reject) => {
        handlers.resolve = resolve;
        handlers.reject = reject;
      });
    return { promise, reject: handlers.reject, resolve: handlers.resolve };
  },
  renderRoute = function renderRoute(
    preferencesReady: Readonly<Promise<void>> | undefined,
  ): ReturnType<typeof render> {
    return render(() => {
      const route = (
        <HydratedTableRoute preferencesReady={preferencesReady}>
          <span>Route content</span>
        </HydratedTableRoute>
      );
      return route;
    });
  },
  runFallbackWithoutPreferences =
    function runFallbackWithoutPreferences(): void {
      // eslint-disable-next-line unicorn/no-useless-undefined -- Exercises the no-preferences fallback.
      renderRoute(undefined);

      expect(screen.getByText("Route content")).toBeInTheDocument();
      expect(screen.queryByText("Loading…")).toBeNull();
    },
  runWaitsThenReveals = async function runWaitsThenReveals(): Promise<void> {
    const deferred = createDeferred();

    renderRoute(deferred.promise);
    await resolveStagedWrites();

    expect(screen.getByText("Loading…")).toBeInTheDocument();
    expect(screen.queryByText("Route content")).toBeNull();

    deferred.resolve();
    await resolveStagedWrites();

    await waitFor(() => {
      expect(screen.getByText("Route content")).toBeInTheDocument();
    });
  },
  runRejectedStillReveals =
    async function runRejectedStillReveals(): Promise<void> {
      const deferred = createDeferred();

      renderRoute(deferred.promise);
      await resolveStagedWrites();
      deferred.reject(new Error("Storage failed."));
      await resolveStagedWrites();

      await waitFor(() => {
        expect(screen.getByText("Route content")).toBeInTheDocument();
      });
    },
  runUnmountSkipsUpdate =
    async function runUnmountSkipsUpdate(): Promise<void> {
      const deferred = createDeferred(),
        view = renderRoute(deferred.promise);
      await resolveStagedWrites();

      view.unmount();
      deferred.resolve();
      await resolveStagedWrites();

      expect(screen.queryByText("Route content")).toBeNull();
    };

describe("hydrated table routes", () => {
  test("render children immediately without preferences readiness", () => {
    expect.hasAssertions();

    runFallbackWithoutPreferences();
  });

  test("show the fallback until preferences settle", async () => {
    expect.hasAssertions();

    await runWaitsThenReveals();
  });

  test("reveal content even when preference hydration rejects", async () => {
    expect.hasAssertions();

    await runRejectedStillReveals();
  });

  test("ignore preferences that settle after unmount", async () => {
    expect.hasAssertions();

    await runUnmountSkipsUpdate();
  });
});
