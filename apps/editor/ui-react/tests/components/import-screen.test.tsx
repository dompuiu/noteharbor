import type { ComponentProps, JSX } from "react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { describe, expect, test, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import type DomainTypes from "../../src/types/domain";
import ImportScreen from "../../src/components/import-screen";
import apiModule from "../../src/lib/api";
import assignLocation from "../../src/lib/navigation";
import fixturesModule from "../support/fixtures";
import runWithSetupModule from "../support/run-with-setup";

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

const { exportArchive, getOperationStatus, importArchive } = apiModule,
  { makeCollection, makeShowcase } = fixturesModule,
  EXPORTED_SHOWCASE_ID = 10,
  collections = [
    makeCollection({ id: 1, name: "Default" }),
    makeCollection({ id: 2, name: "Extras" }),
  ],
  showcases = [
    makeShowcase({ id: 10, name: "Show One", required_collection_ids: [1] }),
    makeShowcase({
      id: 11,
      name: "Show Two",
      required_collection_ids: [1, 2],
    }),
  ],
  requireElement = function requireElement(
    value: LockedElement | null | undefined,
  ): HTMLElement {
    if (!(value instanceof HTMLElement)) {
      throw new TypeError("Expected element to exist");
    }
    return value;
  },
  LocationProbe = function LocationProbe(): JSX.Element {
    const location = useLocation();
    return <span data-testid="location">{location.pathname}</span>;
  },
  renderImportScreen = function renderImportScreen(): {
    readonly collections: readonly DomainTypes.Collection[];
    readonly collectionsError: string;
    readonly loadingCollections: boolean;
    readonly showcases?: readonly DomainTypes.Showcase[];
    readonly showcasesError?: string;
    readonly loadingShowcases?: boolean;
  } {
    const properties: ComponentProps<typeof ImportScreen> = {
      collections,
      collectionsError: "",
      loadingCollections: false,
      loadingShowcases: false,
      showcases,
      showcasesError: "",
    };

    render(
      <MemoryRouter initialEntries={["/catalog/import-export"]}>
        <ImportScreen {...properties} />
        <LocationProbe />
      </MemoryRouter>,
    );

    return properties;
  },
  renderReadyImportScreen =
    async function renderReadyImportScreen(): Promise<void> {
      renderImportScreen();
      await screen.findByText("Archive Import and Export");
    },
  confirmImport = async function confirmImport(user: UserEvent): Promise<void> {
    await user.click(screen.getByRole("button", { name: "Import archive" }));
    await user.click(screen.getByRole("button", { name: "Import" }));
  },
  confirmMergeImport = async function confirmMergeImport(
    user: UserEvent,
  ): Promise<void> {
    await user.click(screen.getByRole("radio", { name: /merge/i }));
    await user.click(screen.getByRole("button", { name: "Import archive" }));
    await user.click(screen.getByRole("button", { name: "Import" }));
  },
  openImportAndCancel = async function openImportAndCancel(
    user: UserEvent,
  ): Promise<void> {
    await user.click(screen.getByRole("button", { name: "Import archive" }));
    await user.click(screen.getByRole("button", { name: "Cancel" }));
  },
  seedSavedTableState = function seedSavedTableState(): void {
    localStorage.setItem(
      "noteharbor.notesTableState.1",
      JSON.stringify({
        sortDirection: "desc",
        sortKey: "denomination",
        visibleColumnKeys: ["id", "denomination"],
      }),
    );
  },
  seedSavedUiState = function seedSavedUiState(): void {
    seedSavedTableState();
    localStorage.setItem("noteharbor.lastVisitedRoute", "/elsewhere");
    localStorage.setItem("noteharbor.showcasePhotoSize", "large");
  },
  expectImportUiCleared = function expectImportUiCleared(): void {
    expect(localStorage.getItem("noteharbor.notesTableState.1")).toBeNull();
    expect(localStorage.getItem("noteharbor.lastVisitedRoute")).toBe(
      "/elsewhere",
    );
    expect(localStorage.getItem("noteharbor.showcasePhotoSize")).toBe("large");
  },
  assertBlockedByExtras = async function assertBlockedByExtras(
    user: UserEvent,
  ): Promise<void> {
    await user.click(screen.getByRole("checkbox", { name: "Extras" }));

    await expect(
      screen.findByText(/Showcase "Show Two" needs "Extras"/),
    ).resolves.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Download archive" }),
    ).toBeDisabled();
  },
  assertShowTwoClearsBlock = async function assertShowTwoClearsBlock(
    user: UserEvent,
  ): Promise<void> {
    await user.click(screen.getByRole("checkbox", { name: "Show Two" }));

    expect(screen.queryByText(/needs "Extras"/)).toBeNull();
    expect(
      screen.getByRole("button", { name: "Download archive" }),
    ).not.toBeDisabled();
  },
  setupTest = function setupTest(): void {
    vi.clearAllMocks();
    localStorage.clear();
    vi.mocked(getOperationStatus).mockResolvedValue({
      currentOperation: "idle",
      details: undefined,
      isBusy: false,
      startedAt: undefined,
    });
  },
  stubNavigation = function stubNavigation(): (url: string) => void {
    return assignLocation;
  },
  chooseArchiveFile = async function chooseArchiveFile(
    user: UserEvent,
  ): Promise<File> {
    const file = new File(["archive"], "noteharbor-archive.zip", {
        type: "application/zip",
      }),
      input = requireElement(document.querySelector('input[type="file"]'));
    await user.upload(input, file);
    return file;
  };

describe("import screen CSV removal", () => {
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

describe("import screen export reporting", () => {
  test("reports the showcases a filtered export omitted", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      vi.mocked(exportArchive).mockResolvedValue({
        filename: "noteharbor-archive-2026-01-01.zip",
        omittedShowcases: ["Outside Show"],
      });
      renderImportScreen();

      await screen.findByText("Archive Import and Export");
      await user.click(
        screen.getByRole("button", { name: "Download archive" }),
      );

      await expect(
        screen.findByText(/Omitted showcases/),
      ).resolves.toHaveTextContent("Outside Show");
    });
  });
});

describe("import screen showcase export", () => {
  test("selecting a showcase auto-selects the collections it needs", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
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
    });
  });

  test("the export carries the selected showcase ids", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      vi.mocked(exportArchive).mockResolvedValue({
        filename: "noteharbor-archive-2026-01-01.zip",
        omittedShowcases: [],
      });
      renderImportScreen();

      await screen.findByText("Archive Import and Export");
      await user.click(screen.getByRole("checkbox", { name: "Show Two" }));
      await user.click(
        screen.getByRole("button", { name: "Download archive" }),
      );

      expect(exportArchive).toHaveBeenCalledWith(
        [1, 2],
        [EXPORTED_SHOWCASE_ID],
      );
      await expect(
        screen.findByText(/Showcases included: 1/),
      ).resolves.toBeInTheDocument();
    });
  });

  test("a cancelled save dialog leaves no result card", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      vi.mocked(exportArchive).mockImplementation(
        async (): Promise<undefined> => {},
      );
      renderImportScreen();

      await screen.findByText("Archive Import and Export");
      await user.click(
        screen.getByRole("button", { name: "Download archive" }),
      );

      expect(exportArchive).toHaveBeenCalled();
      expect(screen.queryByText("Your archive is ready")).toBeNull();
      expect(screen.queryByRole("alertdialog")).toBeNull();
    });
  });

  test("reports where the desktop shell saved the archive", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      vi.mocked(exportArchive).mockResolvedValue({
        filename: "noteharbor-archive-2026-01-01.zip",
        omittedShowcases: [],
        path: "/home/collector/Downloads/noteharbor-archive-2026-01-01.zip",
      });
      renderImportScreen();

      await screen.findByText("Archive Import and Export");
      await user.click(
        screen.getByRole("button", { name: "Download archive" }),
      );

      await expect(
        screen.findByText(
          "Saved to /home/collector/Downloads/noteharbor-archive-2026-01-01.zip",
        ),
      ).resolves.toBeInTheDocument();
    });
  });

  test("deselecting a needed collection blocks the export", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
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
      expect(
        screen.getByRole("button", { name: "Download archive" }),
      ).toBeDisabled();
      expect(exportArchive).not.toHaveBeenCalled();
    });
  });
});

describe("import screen import mode", () => {
  // The navigation seam is a module mock, so no window mutation (and no
  // Restore) is needed. The per-test setup clears calls between tests.
  const chooseArchiveForAssert = chooseArchiveFile,
    assertImportCallsApi = async function assertImportCallsApi(
      user: UserEvent,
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
