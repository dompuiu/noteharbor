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
  } = importScreenSupportModule;

describe("import screen import mode", () => {
  // The navigation seam is a module mock, so no window mutation (and no
  // Restore) is needed. The per-test setup clears calls between tests.
  const chooseArchiveForAssert = chooseArchiveFile,
    assertImportCallsApi = async function assertImportCallsApi(
      user: ReturnType<typeof userEvent.setup>,
      mode: "replace" | "merge",
    ): Promise<void> {
      const file = await chooseArchiveForAssert(user);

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
    };

  test("defaults to replacing all current data", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderImportScreen();

      await screen.findByText("Archive Import and Export");

      expect(screen.getByRole("radio", { name: /replace/i })).toBeChecked();
      expect(screen.getByRole("radio", { name: /merge/i })).not.toBeChecked();
    });
  });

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

  test("a merge import passes the merge mode and also forgets the saved table structure", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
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
    });
  });

  test("a successful import forgets the saved table structure", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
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
    });
  });

  test("a cancelled import keeps the saved table structure", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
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
      expect(
        localStorage.getItem("noteharbor.notesTableState.1"),
      ).not.toBeNull();
    });
  });

  test("a failed import keeps the saved table structure", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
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
      expect(
        localStorage.getItem("noteharbor.notesTableState.1"),
      ).not.toBeNull();
    });
  });
});

describe("import screen navigation affordances", () => {
  test("no longer shows a Back to table link", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderImportScreen();

      await screen.findByText("Archive Import and Export");

      expect(screen.queryByRole("link", { name: /back to table/i })).toBeNull();
    });
  });

  test("escape stays on the import screen", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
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
    });
  });
});
