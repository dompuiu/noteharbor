import { describe, expect, test, vi } from "vitest";
import apiModule from "../../src/lib/api";
import importScreenSupportModule from "./import-screen.support";
import runWithSetupModule from "../support/run-with-setup";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.mock("../../src/lib/api", () => {
  const returnValue = {
    default: {
      clearAppData: vi.fn(),
      exportArchive: vi.fn(),
      getOperationStatus: vi.fn(),
      importArchive: vi.fn(),
    },
  };
  return returnValue;
});

vi.mock("../../src/lib/navigation", () => {
  const returnValue = {
    default: vi.fn(),
  };
  return returnValue;
});

const { exportArchive } = apiModule,
  {
    EXPORTED_SHOWCASE_ID,
    assertBlockedByExtras,
    assertShowTwoClearsBlock,
    renderImportScreen,
    renderReadyImportScreen,
    setupTest,
  } = importScreenSupportModule,
  clickDownloadArchive = async function clickDownloadArchive(
    user: ReturnType<typeof userEvent.setup>,
  ): Promise<void> {
    await user.click(screen.getByRole("button", { name: "Download archive" }));
  },
  expectDownloadDisabled = function expectDownloadDisabled(): void {
    expect(
      screen.getByRole("button", { name: "Download archive" }),
    ).toBeDisabled();
  },
  runFilteredExportReport =
    async function runFilteredExportReport(): Promise<void> {
      const user = userEvent.setup();
      vi.mocked(exportArchive).mockResolvedValue({
        filename: "noteharbor-archive-2026-01-01.zip",
        omittedShowcases: ["Outside Show"],
      });
      renderImportScreen();

      await screen.findByText("Archive Import and Export");
      await clickDownloadArchive(user);

      await expect(
        screen.findByText(/Omitted showcases/),
      ).resolves.toHaveTextContent("Outside Show");
    },
  runShowcaseAutoSelect =
    async function runShowcaseAutoSelect(): Promise<void> {
      const user = userEvent.setup();

      await renderReadyImportScreen();
      await assertBlockedByExtras(user);
      await assertShowTwoClearsBlock(user);

      // Re-selecting the showcase pulls the missing collection back in.
      await user.click(screen.getByRole("checkbox", { name: "Show Two" }));

      expect(screen.getByRole("checkbox", { name: "Extras" })).toBeChecked();
      expect(screen.queryByText(/needs "Extras"/)).toBeNull();
      expect(
        screen.getByRole("button", { name: "Download archive" }),
      ).not.toBeDisabled();
    },
  runExportSelectedShowcases =
    async function runExportSelectedShowcases(): Promise<void> {
      const user = userEvent.setup();
      vi.mocked(exportArchive).mockResolvedValue({
        filename: "noteharbor-archive-2026-01-01.zip",
        omittedShowcases: [],
      });
      renderImportScreen();

      await screen.findByText("Archive Import and Export");
      await user.click(screen.getByRole("checkbox", { name: "Show Two" }));
      await clickDownloadArchive(user);

      expect(exportArchive).toHaveBeenCalledWith(
        [1, 2],
        [EXPORTED_SHOWCASE_ID],
      );
      await expect(
        screen.findByText(/Showcases included: 1/),
      ).resolves.toBeInTheDocument();
    },
  runCancelledSaveDialog =
    async function runCancelledSaveDialog(): Promise<void> {
      const user = userEvent.setup();
      vi.mocked(exportArchive).mockImplementation(
        async (): Promise<undefined> => {},
      );
      renderImportScreen();

      await screen.findByText("Archive Import and Export");
      await clickDownloadArchive(user);

      expect(exportArchive).toHaveBeenCalled();
      expect(screen.queryByText("Your archive is ready")).toBeNull();
      expect(screen.queryByRole("alertdialog")).toBeNull();
    },
  runDesktopSavedPath = async function runDesktopSavedPath(): Promise<void> {
    const user = userEvent.setup();
    vi.mocked(exportArchive).mockResolvedValue({
      filename: "noteharbor-archive-2026-01-01.zip",
      omittedShowcases: [],
      path: "/home/collector/Downloads/noteharbor-archive-2026-01-01.zip",
    });
    renderImportScreen();

    await screen.findByText("Archive Import and Export");
    await clickDownloadArchive(user);

    await expect(
      screen.findByText(
        "Saved to /home/collector/Downloads/noteharbor-archive-2026-01-01.zip",
      ),
    ).resolves.toBeInTheDocument();
  },
  runDeselectNeededCollection =
    async function runDeselectNeededCollection(): Promise<void> {
      const user = userEvent.setup();
      vi.mocked(exportArchive).mockResolvedValue({
        filename: "noteharbor-archive-2026-01-01.zip",
        omittedShowcases: [],
      });
      renderImportScreen();

      await screen.findByText("Archive Import and Export");
      await user.click(screen.getByRole("checkbox", { name: "Default" }));

      await expect(
        screen.findByText(/Showcase "Show One" needs "Default"/),
      ).resolves.toBeInTheDocument();

      expectDownloadDisabled();

      expect(exportArchive).not.toHaveBeenCalled();
    };

describe("import screen csv import text", () => {
  test("offers no CSV import option or text", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderImportScreen();

      await screen.findByText("Archive Import and Export");

      expect(screen.queryByText(/CSV Import/i)).toBeNull();
      expect(screen.queryByRole("button", { name: /Import CSV/i })).toBeNull();
      expect(screen.queryByLabelText("Active collection")).toBeNull();
      expect(screen.queryByText(/\.csv/i)).toBeNull();
    });
  });
});

describe("import screen legacy controls", () => {
  test("no longer offers create, rename, delete, or set-default controls", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderImportScreen();

      await screen.findByText("Archive Import and Export");

      expect(screen.queryByPlaceholderText("Collection name")).toBeNull();
      expect(screen.queryByRole("button", { name: "Create" })).toBeNull();
      expect(screen.queryByRole("button", { name: "Rename" })).toBeNull();
      expect(screen.queryByRole("button", { name: "Set default" })).toBeNull();
      expect(screen.queryByRole("button", { name: "Delete" })).toBeNull();
    });
  });
});

describe("import screen export omission report", () => {
  test("reports the showcases a filtered export omitted", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runFilteredExportReport);
  });
});

describe("import screen showcase auto select", () => {
  test("selecting a showcase auto-selects the collections it needs", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runShowcaseAutoSelect);
  });
});

describe("import screen showcase export ids", () => {
  test("the export carries the selected showcase ids", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runExportSelectedShowcases);
  });
});

describe("import screen cancelled save dialog", () => {
  test("a cancelled save dialog leaves no result card", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runCancelledSaveDialog);
  });
});

describe("import screen desktop save path", () => {
  test("reports where the desktop shell saved the archive", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runDesktopSavedPath);
  });
});

describe("import screen required collection block", () => {
  test("deselecting a needed collection blocks the export", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runDeselectNeededCollection);
  });
});
