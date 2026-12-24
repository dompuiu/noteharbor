import { act, screen } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import apiModule from "../src/lib/api";
import connectionModule from "../src/lib/connection";
import routingSupport from "./app.routing.support";
import runWithSetupModule from "./support/run-with-setup";
import userEvent from "@testing-library/user-event";

const { getCollections, getHealth } = apiModule,
  { reportConnectionFailure } = connectionModule,
  { CATALOG_ROUTES, connectionError, renderAt, setupTest } = routingSupport,
  runReportedFailureTest =
    async function runReportedFailureTest(): Promise<void> {
      renderAt(CATALOG_ROUTES.collection(1));
      await screen.findByText("Collection view screen");
      act(() => {
        reportConnectionFailure("server");
      });

      await expect(
        screen.findByText("Can't reach the editor server."),
      ).resolves.toBeInTheDocument();

      expect(
        screen.queryByText("Collection view screen"),
      ).not.toBeInTheDocument();
    },
  runRouteProbeServerTest =
    async function runRouteProbeServerTest(): Promise<void> {
      const user = userEvent.setup();
      renderAt(CATALOG_ROUTES.importExport);
      await screen.findByText("Import and export screen");
      vi.mocked(getHealth).mockResolvedValue({
        connected: false,
        reason: "server",
      });
      await user.click(screen.getByRole("link", { name: "Default" }));

      await expect(
        screen.findByText("Can't reach the editor server."),
      ).resolves.toBeInTheDocument();
    },
  runFocusProbeDatabaseTest =
    async function runFocusProbeDatabaseTest(): Promise<void> {
      renderAt(CATALOG_ROUTES.collection(1));
      await screen.findByText("Collection view screen");
      vi.mocked(getHealth).mockResolvedValue({
        connected: false,
        reason: "database",
      });
      act(() => {
        dispatchEvent(new Event("focus"));
      });

      await expect(
        screen.findByText("Can't reach the database."),
      ).resolves.toBeInTheDocument();
    },
  runFocusProbeRecoveryTest =
    async function runFocusProbeRecoveryTest(): Promise<void> {
      renderAt(CATALOG_ROUTES.collection(1));
      await screen.findByText("Collection view screen");
      act(() => {
        reportConnectionFailure("server");
      });
      await screen.findByText("Can't reach the editor server.");
      vi.mocked(getHealth).mockResolvedValue({ connected: true });
      act(() => {
        dispatchEvent(new Event("focus"));
      });

      await expect(
        screen.findByText("Collection view screen"),
      ).resolves.toBeInTheDocument();
    },
  runHealthyRouteTest = async function runHealthyRouteTest(): Promise<void> {
    const user = userEvent.setup();
    renderAt(CATALOG_ROUTES.importExport);
    await screen.findByText("Import and export screen");

    {
      const loadsBefore = vi.mocked(getCollections).mock.calls.length;
      await user.click(screen.getByRole("link", { name: "Default" }));

      await expect(
        screen.findByText("Collection view screen"),
      ).resolves.toBeInTheDocument();
      expect(vi.mocked(getCollections)).toHaveBeenCalledTimes(loadsBefore);
    }
  },
  runHealthyFocusTest = async function runHealthyFocusTest(): Promise<void> {
    renderAt(CATALOG_ROUTES.collection(1));
    await screen.findByText("Collection view screen");
    const loadsBefore = vi.mocked(getCollections).mock.calls.length;
    act(() => {
      dispatchEvent(new Event("focus"));
    });

    expect(vi.mocked(getCollections)).toHaveBeenCalledTimes(loadsBefore);
  },
  runGenericFailureRecoveryTest =
    async function runGenericFailureRecoveryTest(): Promise<void> {
      vi.mocked(getCollections).mockRejectedValueOnce(
        connectionError("generic"),
      );
      renderAt(CATALOG_ROUTES.collection(1));
      await screen.findByText("Can't check the connection.");
      vi.mocked(getHealth).mockResolvedValue({ connected: true });
      act(() => {
        dispatchEvent(new Event("focus"));
      });

      await expect(
        screen.findByText("Collection view screen"),
      ).resolves.toBeInTheDocument();
    },
  registerRecoveryTestsOne = function registerRecoveryTestsOne(): void {
    test("a failure reported by a screen after boot replaces the page with the card", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runReportedFailureTest);
    });

    test("a route change probes health and surfaces a dead server", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runRouteProbeServerTest);
    });
  },
  registerRecoveryTestsTwo = function registerRecoveryTestsTwo(): void {
    test("regaining focus probes health and surfaces a dead database", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runFocusProbeDatabaseTest);
    });

    test("a focus probe that finds the server back reloads the page", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runFocusProbeRecoveryTest);
    });
  },
  registerRecoveryTestsThree = function registerRecoveryTestsThree(): void {
    test("a route change in a healthy shell does not refetch collections", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runHealthyRouteTest);
    });

    test("a focus probe in a healthy shell does not refetch collections", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runHealthyFocusTest);
    });
  },
  registerRecoveryTestsFour = function registerRecoveryTestsFour(): void {
    test("a healthy probe clears a card pinned by a generic load failure", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runGenericFailureRecoveryTest);
    });
  };

vi.mock("../src/lib/api", async () => {
  const { default: routingMocks } = await import("./app.routing.mocks");
  return routingMocks.apiMock;
});

vi.mock("../src/components/collection-screen", async () => {
  const { default: routingMocks } = await import("./app.routing.mocks");
  return routingMocks.collectionScreenMock;
});

vi.mock("../src/components/import-screen", async () => {
  const { default: routingMocks } = await import("./app.routing.mocks");
  return routingMocks.importScreenMock;
});

vi.mock("../src/components/note-edit-form", async () => {
  const { default: routingMocks } = await import("./app.routing.mocks");
  return routingMocks.noteEditFormMock;
});

describe("connection state", () => {
  registerRecoveryTestsOne();
  registerRecoveryTestsTwo();
  registerRecoveryTestsThree();
  registerRecoveryTestsFour();
});
