import { act, screen, waitFor } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import apiModule from "../../src/lib/api";
import collectionsSupport from "./collections.support";
import connectionModule from "../../src/lib/connection";
import runWithSetupModule from "../support/run-with-setup";

vi.mock("../../src/lib/api", () => {
  const returnValue = {
    default: {
      createCollection: vi.fn(),
      deleteCollection: vi.fn(),
      getCollections: vi.fn(),
      renameCollection: vi.fn(),
      reorderCollections: vi.fn(),
    },
  };
  return returnValue;
});

const {
    beginAndUpdatePendingDraft,
    doesDiscardPendingCollection,
    renderProvider,
    renderProviderAndWait,
    requireContext,
    setupTest,
  } = collectionsSupport,
  { getCollections } = apiModule,
  { reportConnectionFailure } = connectionModule,
  runPendingDraft = async function runPendingDraft(): Promise<void> {
    await renderProviderAndWait();
    beginAndUpdatePendingDraft();

    const isDiscarded = doesDiscardPendingCollection();

    expect(isDiscarded).toBe(true);
    expect(screen.getByTestId("pending")).toHaveTextContent("");

    // Only the call that dropped the row reports a discard; a stale second
    // Call (a Save and the route change landing together) stays quiet.
    {
      const isStaleDiscard = doesDiscardPendingCollection();

      expect(isStaleDiscard).toBe(false);
    }
  },
  runRecordsReason = async function runRecordsReason(): Promise<void> {
    const error = Object.assign(new Error("Request failed."), {
      reason: "database",
    });
    vi.mocked(getCollections).mockRejectedValue(error);

    renderProvider();

    await waitFor(() => {
      expect(screen.getByTestId("reason")).toHaveTextContent("database");
    });

    expect(screen.getByTestId("connection")).toHaveTextContent("database");
    expect(screen.getByTestId("names")).toHaveTextContent("");
  },
  runClearsReason = async function runClearsReason(): Promise<void> {
    const error = Object.assign(new Error("Request failed."), {
      reason: "server",
    });
    vi.mocked(getCollections).mockRejectedValueOnce(error);

    renderProvider();

    await waitFor(() => {
      expect(screen.getByTestId("reason")).toHaveTextContent("server");
    });

    await act(async () => {
      await requireContext().refreshCollections();
    });

    expect(screen.getByTestId("reason")).toHaveTextContent("");
    expect(screen.getByTestId("names")).toHaveTextContent("Default,Archive");
  },
  runLiveReason = async function runLiveReason(
    reason: string,
    expected: string,
  ): Promise<void> {
    renderProvider();
    await screen.findByText("Default,Archive");

    act(() => {
      reportConnectionFailure(reason);
    });

    expect(screen.getByTestId("connection")).toHaveTextContent(expected);
  },
  runServerReason = async function runServerReason(): Promise<void> {
    await runLiveReason("server", "server");
  },
  runDatabaseReason = async function runDatabaseReason(): Promise<void> {
    await runLiveReason("database", "database");
  },
  runGenericReason = async function runGenericReason(): Promise<void> {
    await runLiveReason("generic", "");
  },
  runRefreshClears = async function runRefreshClears(): Promise<void> {
    renderProvider();
    await screen.findByText("Default,Archive");

    act(() => {
      reportConnectionFailure("server");
    });

    await act(async () => {
      await requireContext().refreshCollections();
    });

    expect(screen.getByTestId("connection")).toHaveTextContent("");
  };

describe("collections provider pending draft", () => {
  test("stages blank, follows the typed name, and discards once", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runPendingDraft);
  });
});

describe("collections provider connection reason", () => {
  test("records why a failed load failed so the shell can report it", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runRecordsReason);
  });

  test("clears the reason once a load succeeds", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runClearsReason);
  });
});

describe("collections provider live connection state", () => {
  test("picks up a connection failure reported by any request after boot", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runServerReason);
  });

  test("keeps a database outage apart from a server outage", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runDatabaseReason);
  });
});

describe("collections provider connection recovery", () => {
  test("ignores a generic failure that belongs to one screen", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runGenericReason);
  });

  test("a successful refresh clears the reported failure", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runRefreshClears);
  });
});
