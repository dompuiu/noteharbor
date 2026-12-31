import { describe, expect, test, vi } from "vitest";
import routingSupport from "./app.routing.support";
import runWithSetupModule from "./support/run-with-setup";
import { screen } from "@solidjs/testing-library";

const { CATALOG_ROUTES, renderAt, setupTest } = routingSupport,
  IDLE_HANDLE = 7,
  SIDEBAR_IDLE_TIMEOUT_MS = 50,
  invokeIdle = function invokeIdle(callbacks: readonly (() => void)[]): void {
    const runIdle = callbacks.at(0);
    if (runIdle === undefined) {
      throw new Error("Expected a pending idle callback");
    }
    runIdle();
  },
  setupIdle = function setupIdle(): {
    readonly callbacks: readonly (() => void)[];
    readonly cancelIdleCallback: ReturnType<typeof vi.fn>;
    readonly requestIdleCallback: ReturnType<typeof vi.fn>;
  } {
    const callbacks: (() => void)[] = [],
      requestIdleCallback = vi.fn((callback: () => void): number => {
        callbacks.push(callback);
        return IDLE_HANDLE;
      }),
      cancelIdleCallback = vi.fn();

    vi.stubGlobal("requestIdleCallback", requestIdleCallback);
    vi.stubGlobal("cancelIdleCallback", cancelIdleCallback);

    return { callbacks, cancelIdleCallback, requestIdleCallback };
  },
  mountDeferredSidebar = async function mountDeferredSidebar(): Promise<void> {
    const idle = setupIdle(),
      view = renderAt(CATALOG_ROUTES.collection(1));

    expect(idle.requestIdleCallback).toHaveBeenCalledWith(
      expect.any(Function),
      { timeout: SIDEBAR_IDLE_TIMEOUT_MS },
    );
    expect(screen.queryByRole("link", { name: "All notes" })).toBeNull();

    invokeIdle(idle.callbacks);

    await expect(
      screen.findByRole("link", { name: "All notes" }),
    ).resolves.toBeInTheDocument();

    view.unmount();

    expect(idle.cancelIdleCallback).toHaveBeenCalledWith(IDLE_HANDLE);
  };

vi.mock("../src/lib/api", async () => {
  const { default: apiMock } = await import("./app.routing.api-mock");
  return { default: apiMock };
});

vi.mock("../src/components/collection-screen", async () => {
  const { default: componentMocks } =
    await import("./app.routing.component-mocks");
  return componentMocks.collectionScreen;
});

describe("deferred sidebar mount", () => {
  test("renders the dock placeholder until idle, then cancels on unmount", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, mountDeferredSidebar);
  });
});
