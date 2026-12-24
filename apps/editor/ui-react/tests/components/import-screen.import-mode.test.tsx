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

const { importArchive } = apiModule,
  {
    chooseArchiveFile,
    confirmImport,
    confirmMergeImport,
    expectImportUiCleared,
    openImportAndCancel,
    renderImportScreen,
    renderReadyImportScreen,
    seedSavedTableState,
    seedSavedUiState,
    setupTest,
    stubNavigation,
  } = importScreenSupportModule,
  assertImportCallsApi = async function assertImportCallsApi(
    user: ReturnType<typeof userEvent.setup>,
    mode: "replace" | "merge",
  ): Promise<void> {
    const file = await chooseArchiveFile(user);

    if (mode === "merge") {
      await confirmMergeImport(user);
    } else {
      await confirmImport(user);
    }

    expect(importArchive).toHaveBeenCalledWith(
      file,
      expect.any(Function),
      mode,
    );
  },
  expectSavedTableStateKept = function expectSavedTableStateKept(): void {
    expect(localStorage.getItem("noteharbor.notesTableState.1")).not.toBeNull();
  },
  runMergeImport = async function runMergeImport(): Promise<void> {
    const user = userEvent.setup();
    stubNavigation();
    vi.mocked(importArchive).mockResolvedValue({
      mode: "merge",
      success: true,
    });
    seedSavedTableState();
    await renderReadyImportScreen();
    await assertImportCallsApi(user, "merge");

    // Merge deletes and re-inserts the collections it matches by name, so
    // Their ids change too.
    expect(localStorage.getItem("noteharbor.notesTableState.1")).toBeNull();
  },
  runSuccessfulImportClears =
    async function runSuccessfulImportClears(): Promise<void> {
      const user = userEvent.setup(),
        assign = stubNavigation();
      vi.mocked(importArchive).mockResolvedValue({
        mode: "replace",
        success: true,
      });
      seedSavedUiState();

      await renderReadyImportScreen();
      await chooseArchiveFile(user);
      await confirmImport(user);

      // Import renumbers collections, so every id-keyed payload is meaningless
      // Afterwards and must not be applied to whatever lands on that id.
      expectImportUiCleared();

      expect(assign).toHaveBeenCalledWith("/catalog/collections");
    },
  runCancelledImport = async function runCancelledImport(): Promise<void> {
    const user = userEvent.setup();
    stubNavigation();
    vi.mocked(importArchive).mockResolvedValue({
      mode: "replace",
      success: true,
    });
    seedSavedTableState();

    await renderReadyImportScreen();
    await chooseArchiveFile(user);
    await openImportAndCancel(user);

    expect(importArchive).not.toHaveBeenCalled();

    expectSavedTableStateKept();
  },
  runFailedImport = async function runFailedImport(): Promise<void> {
    const user = userEvent.setup();
    stubNavigation();
    vi.mocked(importArchive).mockRejectedValue(
      new Error("Archive is corrupt."),
    );
    seedSavedTableState();

    await renderReadyImportScreen();
    await chooseArchiveFile(user);
    await confirmImport(user);

    await expect(
      screen.findByText("Archive is corrupt."),
    ).resolves.toBeInTheDocument();

    expectSavedTableStateKept();
  },
  runEscapeOnImportScreen =
    async function runEscapeOnImportScreen(): Promise<void> {
      const user = userEvent.setup();
      renderImportScreen();

      await screen.findByText("Archive Import and Export");

      expect(screen.getByTestId("location")).toHaveTextContent(
        "/catalog/import-export",
      );

      await user.keyboard("{Escape}");

      expect(screen.getByTestId("location")).toHaveTextContent(
        "/catalog/import-export",
      );
    };

describe("import screen import mode default", () => {
  test("defaults to replacing all current data", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderImportScreen();

      await screen.findByText("Archive Import and Export");

      expect(screen.getByRole("radio", { name: /replace/i })).toBeChecked();
      expect(screen.getByRole("radio", { name: /merge/i })).not.toBeChecked();
    });
  });
});

describe("import screen import mode replace", () => {
  test("a replace import passes the replace mode", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        assign = stubNavigation();
      vi.mocked(importArchive).mockResolvedValue({
        mode: "replace",
        success: true,
      });
      await renderReadyImportScreen();
      await assertImportCallsApi(user, "replace");

      expect(assign).toHaveBeenCalledWith("/catalog/collections");
    });
  });
});

describe("import screen import mode merge", () => {
  test("a merge import passes the merge mode and also forgets the saved table structure", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runMergeImport);
  });
});

describe("import screen import mode saved structure", () => {
  test("a successful import forgets the saved table structure", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runSuccessfulImportClears);
  });
});

describe("import screen import mode cancelled", () => {
  test("a cancelled import keeps the saved table structure", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runCancelledImport);
  });
});

describe("import screen import mode failed", () => {
  test("a failed import keeps the saved table structure", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runFailedImport);
  });
});

describe("import screen navigation back link", () => {
  test("no longer shows a Back to table link", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderImportScreen();

      await screen.findByText("Archive Import and Export");

      expect(screen.queryByRole("link", { name: /back to table/i })).toBeNull();
    });
  });
});

describe("import screen navigation escape", () => {
  test("escape stays on the import screen", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runEscapeOnImportScreen);
  });
});
