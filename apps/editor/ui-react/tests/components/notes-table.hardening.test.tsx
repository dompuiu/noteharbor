import { describe, expect, test, vi } from "vitest";
import { screen, within } from "@testing-library/react";
import apiModule from "../../src/lib/api";
import domTypeGuards from "../../src/lib/dom-guards";
import hardeningSupport from "./notes-table.hardening.support";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";

const {
    connectionError,
    note,
    renderTable,
    renderTableInsideShell,
    reportedConnectionFailures,
    requireElement,
    setupTest,
  } = hardeningSupport,
  { getNotes } = apiModule,
  namesFailureOffersOne =
    async function namesFailureOffersOne(): Promise<void> {
      vi.mocked(getNotes).mockRejectedValue(new Error("Failed to fetch"));

      renderTable();

      await expect(
        screen.findByRole("heading", {
          name: "Couldn’t load this collection’s notes.",
        }),
      ).resolves.toBeInTheDocument();
      // The raw message stays visible: it is the only diagnostic a local user
      // Has when the server is the thing that is down.
      expect(screen.getByText("Failed to fetch")).toBeInTheDocument();
      expect(
        screen.getByText("Your notes stay on this device and aren’t affected."),
      ).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Try again" })).toBeEnabled();
    },
  expectPanelHeadingStillNamesCollection =
    function expectPanelHeadingStillNamesCollection(
      panelHeading: LockedHTMLElement,
    ): void {
      // The heading above the card holds while the body failed: the screen still
      // Names the collection it could not load.
      expect(
        within(domTypeGuards.requireHTMLElement(panelHeading)).getByRole(
          "heading",
        ),
      ).toHaveTextContent("Test");
    },
  failureAnnouncedRetryControl =
    async function failureAnnouncedRetryControl(): Promise<void> {
      vi.mocked(getNotes).mockRejectedValue(new Error("Failed to fetch"));

      const { container } = renderTable(),
        panelHeading = requireElement(
          container.querySelector<HTMLElement>(".panel-heading"),
          "panel heading",
        ),
        alert = await screen.findByRole("alert");

      expect(alert).toHaveTextContent("Couldn’t load this collection’s notes.");
      expect(alert).not.toContainElement(
        screen.getByRole("button", { name: "Try again" }),
      );

      expectPanelHeadingStillNamesCollection(panelHeading);
    },
  tryAgainRefetchesCollection =
    async function tryAgainRefetchesCollection(): Promise<void> {
      const user = userEvent.setup();
      vi.mocked(getNotes)
        .mockRejectedValueOnce(new Error("Failed to fetch"))
        .mockResolvedValue({ notes: [note(1, { denomination: "AAAA" })] });

      renderTable();

      await screen.findByRole("button", { name: "Try again" });
      await user.click(screen.getByRole("button", { name: "Try again" }));

      await expect(screen.findByText("AAAA")).resolves.toBeInTheDocument();
      expect(getNotes).toHaveBeenCalledTimes(2);
      expect(
        screen.queryByRole("heading", {
          name: "Couldn’t load this collection’s notes.",
        }),
      ).not.toBeInTheDocument();
    },
  retryFailsAgainPanel = async function retryFailsAgainPanel(): Promise<void> {
    const user = userEvent.setup();
    vi.mocked(getNotes)
      .mockRejectedValueOnce(new Error("Failed to fetch"))
      .mockRejectedValueOnce(new Error("Still offline"));

    renderTable();

    await user.click(await screen.findByRole("button", { name: "Try again" }));

    await expect(
      screen.findByText("Still offline"),
    ).resolves.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Try again" }),
    ).toBeInTheDocument();
  },
  genericFailureTableS = async function genericFailureTableS(): Promise<void> {
    const error = connectionError("The query failed.", "generic");
    vi.mocked(getNotes).mockRejectedValue(error);

    renderTable();

    await expect(
      screen.findByRole("heading", {
        name: "Couldn’t load this collection’s notes.",
      }),
    ).resolves.toBeInTheDocument();
    expect(screen.getByText("The query failed.")).toBeInTheDocument();
  },
  notesLoadLosesServer = async function notesLoadLosesServer(): Promise<void> {
    const error = connectionError("Request failed.", "server");
    vi.mocked(getNotes).mockRejectedValue(error);

    renderTableInsideShell();

    await expect(
      screen.findByText("shell:server"),
    ).resolves.toBeInTheDocument();
    expect(
      screen.queryByRole("heading", {
        name: "Couldn’t load this collection’s notes.",
      }),
    ).not.toBeInTheDocument();
  },
  registerNotesTableHardeningA = function registerNotesTableHardeningA(): void {
    test("names the failure and offers the one recovery instead of a bare error line", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, namesFailureOffersOne);
    });

    test("the failure is announced, but the retry control is not part of the alert", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, failureAnnouncedRetryControl);
    });

    test("try again refetches the collection and puts the table back", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, tryAgainRefetchesCollection);
    });
  },
  registerNotesTableHardeningB = function registerNotesTableHardeningB(): void {
    test("a retry that fails again keeps the panel and its recovery", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, retryFailsAgainPanel);
    });
  },
  failureReasonLeavesShellCard = async function failureReasonLeavesShellCard(
    reason: "server" | "database",
  ): Promise<void> {
    const error = connectionError("Request failed.", reason);
    vi.mocked(getNotes).mockRejectedValue(error);

    await expect(reportedConnectionFailures()).resolves.toStrictEqual([reason]);
    expect(
      screen.queryByRole("heading", {
        name: "Couldn’t load this collection’s notes.",
      }),
    ).not.toBeInTheDocument();
  },
  registerNotesTableHardeningC = function registerNotesTableHardeningC(): void {
    test.each(["server", "database"] as const)(
      "a %s failure is left to the shell card instead of a second load panel",
      async (reason) => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          await failureReasonLeavesShellCard(reason);
        });
      },
    );
  },
  registerNotesTableHardeningD = function registerNotesTableHardeningD(): void {
    test("a generic failure keeps the table's own panel", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, genericFailureTableS);
    });

    test("a notes load that loses the server reaches the shell's live state", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, notesLoadLosesServer);
    });
  };

vi.mock("../../src/lib/api", () => {
  const returnValue = {
    default: {
      deleteNote: vi.fn(),
      getCollections: vi.fn(),
      getNotes: vi.fn(),
      reorderNotes: vi.fn(),
    },
  };
  return returnValue;
});

vi.mock("../../src/lib/use-virtualizer", async () => {
  const { default: virtualizerModule } =
    await import("./notes-table.chrome.virtualizer");
  return virtualizerModule;
});

describe("notes table hardening: a failed load", () => {
  registerNotesTableHardeningA();
  registerNotesTableHardeningB();
  registerNotesTableHardeningC();
  registerNotesTableHardeningD();
});
