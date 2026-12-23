import type { ComponentProps, JSX } from "react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import type DomainTypes from "../../src/types/domain";
import ImportScreen from "../../src/components/import-screen";
import type { UserEvent } from "@testing-library/user-event";
import apiModule from "../../src/lib/api";
import assignLocation from "../../src/lib/navigation";
import fixturesModule from "../support/fixtures";

const { getOperationStatus } = apiModule,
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
  },
  importScreenSupport = {
    EXPORTED_SHOWCASE_ID,
    assertBlockedByExtras,
    assertShowTwoClearsBlock,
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
  };

export default importScreenSupport;
