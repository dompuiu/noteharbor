import { describe, expect, test, vi } from "vitest";
import { fireEvent, screen } from "@solidjs/testing-library";
import apiModule from "../src/lib/api";
import routingSupport from "./app.routing.support";
import runWithSetupModule from "./support/run-with-setup";

const { getCollections, getHealth } = apiModule,
  { CATALOG_ROUTES, connectionError, renderAt, setupTest } = routingSupport,
  pendingCollections = new Promise<ApiTypes.CollectionsPayload>(() => {
    /* Remains pending. */
  }),
  runServerFailureTest = async function runServerFailureTest(): Promise<void> {
    vi.mocked(getCollections).mockRejectedValue(connectionError("server"));
    renderAt(CATALOG_ROUTES.collection(1));

    await expect(
      screen.findByText("Can't reach the editor server."),
    ).resolves.toBeInTheDocument();

    expect(
      screen.queryByText("Collection view screen"),
    ).not.toBeInTheDocument();
  },
  runDatabaseFailureTest =
    async function runDatabaseFailureTest(): Promise<void> {
      vi.mocked(getCollections).mockRejectedValue(connectionError("database"));
      renderAt(CATALOG_ROUTES.collection(1));

      await expect(
        screen.findByText("Can't reach the database."),
      ).resolves.toBeInTheDocument();
    },
  runGenericFailureTest =
    async function runGenericFailureTest(): Promise<void> {
      vi.mocked(getCollections).mockRejectedValue(connectionError("generic"));
      renderAt(CATALOG_ROUTES.collection(1));

      await expect(
        screen.findByText("Can't check the connection."),
      ).resolves.toBeInTheDocument();
    },
  runUnsettledLoadTest = async function runUnsettledLoadTest(): Promise<void> {
    vi.mocked(getCollections).mockReturnValue(pendingCollections);
    renderAt(CATALOG_ROUTES.collection(1));

    await expect(
      screen.findByText("Collection view screen"),
    ).resolves.toBeInTheDocument();

    expect(getHealth).not.toHaveBeenCalled();
  },
  runRetrySuccessTest = async function runRetrySuccessTest(): Promise<void> {
    vi.mocked(getCollections).mockRejectedValueOnce(connectionError("server"));
    vi.mocked(getHealth).mockResolvedValue({ connected: true });
    renderAt(CATALOG_ROUTES.collection(1));

    fireEvent.click(await screen.findByRole("button", { name: "Try again" }));

    await expect(
      screen.findByText("Collection view screen"),
    ).resolves.toBeInTheDocument();
  },
  // eslint-disable-next-line max-lines-per-function -- exercises retry and the updated failure card together.
  runRetryDatabaseFailureTest =
    async function runRetryDatabaseFailureTest(): Promise<void> {
      vi.mocked(getCollections).mockRejectedValue(connectionError("server"));
      vi.mocked(getHealth).mockResolvedValue({
        connected: false,
        reason: "database",
      });
      renderAt(CATALOG_ROUTES.collection(1));
      fireEvent.click(await screen.findByRole("button", { name: "Try again" }));

      await expect(
        screen.findByText("Can't reach the database."),
      ).resolves.toBeInTheDocument();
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

// eslint-disable-next-line max-lines-per-function -- covers every connection failure path.
describe("connection state", () => {
  test("a missing editor server reports the server problem", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runServerFailureTest);
  });

  test("a database that does not answer reports the database problem", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runDatabaseFailureTest);
  });

  test("an unexpected load failure reports a generic problem", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runGenericFailureTest);
  });

  test("renders the page without waiting for a separate health probe", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runUnsettledLoadTest);
  });

  test("retrying after the server returns loads the page", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runRetrySuccessTest);
  });

  test("a retry that still cannot reach the database keeps that problem", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runRetryDatabaseFailureTest);
  });
});
