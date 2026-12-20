import { MemoryRouter, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import type { ComponentProps } from "react";
import { ImportScreen } from "./ImportScreen";
import type { UserEvent } from "@testing-library/user-event";
import userEvent from "@testing-library/user-event";

vi.mock("../lib/api", () => ({
  clearAppData: vi.fn(),
  exportArchive: vi.fn(),
  getOperationStatus: vi.fn(),
  importArchive: vi.fn(),
}));

vi.mock("../lib/navigation", () => ({
  assignLocation: vi.fn(),
}));

import { exportArchive, getOperationStatus, importArchive } from "../lib/api";
import { makeCollection, makeShowcase } from "../test/fixtures";
import { assignLocation } from "../lib/navigation";

const EXPORTED_SHOWCASE_ID = 10,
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
    value: Element | null | undefined,
  ): HTMLElement {
    if (!value) {
      throw new Error("Expected element to exist");
    }
    return value as unknown as HTMLElement;
  },
  LocationProbe = function LocationProbe() {
    const location = useLocation();
    return <span data-testid="location">{location.pathname}</span>;
  },
  renderImportScreen = function renderImportScreen(
    overrides: Partial<ComponentProps<typeof ImportScreen>> = {},
  ) {
    const props: ComponentProps<typeof ImportScreen> = {
      collections,
      collectionsError: "",
      loadingCollections: false,
      loadingShowcases: false,
      showcases,
      showcasesError: "",
      ...overrides,
    };

    render(
      <MemoryRouter initialEntries={["/catalog/import-export"]}>
        <ImportScreen {...props} />
        <LocationProbe />
      </MemoryRouter>,
    );

    return props;
  };

beforeEach(() => {
  vi.clearAllMocks();
  window.localStorage.clear();
  vi.mocked(getOperationStatus).mockResolvedValue({
    currentOperation: "idle",
    details: undefined,
    isBusy: false,
    startedAt: undefined,
  });
});

describe("ImportScreen CSV removal", () => {
  test("offers no CSV import option or text", async () => {
    expect.hasAssertions();

    renderImportScreen();

    await screen.findByText("Archive Import and Export");

    expect(screen.queryByText(/CSV Import/i)).toBeNull();
    expect(screen.queryByRole("button", { name: /Import CSV/i })).toBeNull();
    expect(screen.queryByLabelText("Active collection")).toBeNull();
    expect(screen.queryByText(/\.csv/i)).toBeNull();
  });

  test("no longer offers create, rename, delete, or set-default controls", async () => {
    expect.hasAssertions();

    renderImportScreen();

    await screen.findByText("Archive Import and Export");

    expect(screen.queryByPlaceholderText("Collection name")).toBeNull();
    expect(screen.queryByRole("button", { name: "Create" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Rename" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Set default" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Delete" })).toBeNull();
  });
});

describe("ImportScreen export reporting", () => {
  test("reports the showcases a filtered export omitted", async () => {
    expect.hasAssertions();

    const user = userEvent.setup();
    vi.mocked(exportArchive).mockResolvedValue({
      filename: "noteharbor-archive-2026-01-01.zip",
      omittedShowcases: ["Outside Show"],
    });
    renderImportScreen();

    await screen.findByText("Archive Import and Export");
    await user.click(screen.getByRole("button", { name: "Download archive" }));

    expect(await screen.findByText(/Omitted showcases/)).toHaveTextContent(
      "Outside Show",
    );
  });
});

describe("ImportScreen showcase export", () => {
  test("selecting a showcase auto-selects the collections it needs", async () => {
    expect.hasAssertions();

    const user = userEvent.setup();
    renderImportScreen();

    await screen.findByText("Archive Import and Export");

    // Deselect "Extras": "Show Two" needs it, so the export blocks.
    await user.click(screen.getByRole("checkbox", { name: "Extras" }));

    expect(
      await screen.findByText(/Showcase "Show Two" needs "Extras"/),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Download archive" }),
    ).toBeDisabled();

    // Deselecting the showcase clears the block.
    await user.click(screen.getByRole("checkbox", { name: "Show Two" }));

    expect(screen.queryByText(/needs "Extras"/)).toBeNull();
    expect(
      screen.getByRole("button", { name: "Download archive" }),
    ).not.toBeDisabled();

    // Re-selecting the showcase pulls the missing collection back in.
    await user.click(screen.getByRole("checkbox", { name: "Show Two" }));

    expect(screen.getByRole("checkbox", { name: "Extras" })).toBeChecked();
    expect(screen.queryByText(/needs "Extras"/)).toBeNull();
    expect(
      screen.getByRole("button", { name: "Download archive" }),
    ).not.toBeDisabled();
  });

  test("the export carries the selected showcase ids", async () => {
    expect.hasAssertions();

    const user = userEvent.setup();
    vi.mocked(exportArchive).mockResolvedValue({
      filename: "noteharbor-archive-2026-01-01.zip",
      omittedShowcases: [],
    });
    renderImportScreen();

    await screen.findByText("Archive Import and Export");
    await user.click(screen.getByRole("checkbox", { name: "Show Two" }));
    await user.click(screen.getByRole("button", { name: "Download archive" }));

    expect(exportArchive).toHaveBeenCalledWith([1, 2], [EXPORTED_SHOWCASE_ID]);
    expect(
      await screen.findByText(/Showcases included: 1/),
    ).toBeInTheDocument();
  });

  test("a cancelled save dialog leaves no result card", async () => {
    expect.hasAssertions();

    const user = userEvent.setup();
    vi.mocked(exportArchive).mockResolvedValue(undefined);
    renderImportScreen();

    await screen.findByText("Archive Import and Export");
    await user.click(screen.getByRole("button", { name: "Download archive" }));

    expect(exportArchive).toHaveBeenCalled();
    expect(screen.queryByText("Your archive is ready")).toBeNull();
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });

  test("reports where the desktop shell saved the archive", async () => {
    expect.hasAssertions();

    const user = userEvent.setup();
    vi.mocked(exportArchive).mockResolvedValue({
      filename: "noteharbor-archive-2026-01-01.zip",
      omittedShowcases: [],
      path: "/home/collector/Downloads/noteharbor-archive-2026-01-01.zip",
    });
    renderImportScreen();

    await screen.findByText("Archive Import and Export");
    await user.click(screen.getByRole("button", { name: "Download archive" }));

    expect(
      await screen.findByText(
        "Saved to /home/collector/Downloads/noteharbor-archive-2026-01-01.zip",
      ),
    ).toBeInTheDocument();
  });

  test("deselecting a needed collection blocks the export", async () => {
    expect.hasAssertions();

    const user = userEvent.setup();
    vi.mocked(exportArchive).mockResolvedValue({
      filename: "noteharbor-archive-2026-01-01.zip",
      omittedShowcases: [],
    });
    renderImportScreen();

    await screen.findByText("Archive Import and Export");
    await user.click(screen.getByRole("checkbox", { name: "Default" }));

    expect(
      await screen.findByText(/Showcase "Show One" needs "Default"/),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Download archive" }),
    ).toBeDisabled();
    expect(exportArchive).not.toHaveBeenCalled();
  });
});

describe("ImportScreen import mode", () => {
  // The navigation seam is a module mock, so no window mutation (and no
  // Restore) is needed. The top-level beforeEach clears calls between tests.
  const stubNavigation = function stubNavigation() {
      return assignLocation;
    },
    chooseArchiveFile = async function chooseArchiveFile(user: UserEvent) {
      const file = new File(["archive"], "noteharbor-archive.zip", {
          type: "application/zip",
        }),
        input = requireElement(document.querySelector('input[type="file"]'));
      await user.upload(input, file);
      return file;
    };

  test("defaults to replacing all current data", async () => {
    expect.hasAssertions();

    renderImportScreen();

    await screen.findByText("Archive Import and Export");

    expect(screen.getByRole("radio", { name: /replace/i })).toBeChecked();
    expect(screen.getByRole("radio", { name: /merge/i })).not.toBeChecked();
  });

  test("a replace import passes the replace mode", async () => {
    expect.hasAssertions();

    const user = userEvent.setup(),
      assign = stubNavigation();
    vi.mocked(importArchive).mockResolvedValue({
      mode: "replace",
      success: true,
    });
    renderImportScreen();

    await screen.findByText("Archive Import and Export");
    {
      const file = await chooseArchiveFile(user);
      await user.click(screen.getByRole("button", { name: "Import archive" }));
      await user.click(screen.getByRole("button", { name: "Import" }));

      expect(importArchive).toHaveBeenCalledWith(
        file,
        expect.any(Function),
        "replace",
      );
    }

    expect(assign).toHaveBeenCalledWith("/catalog/collections");
  });

  test("a merge import passes the merge mode and also forgets the saved table structure", async () => {
    expect.hasAssertions();

    const user = userEvent.setup();
    stubNavigation();
    vi.mocked(importArchive).mockResolvedValue({
      mode: "merge",
      success: true,
    });
    window.localStorage.setItem(
      "noteharbor.notesTableState.1",
      JSON.stringify({
        sortDirection: "desc",
        sortKey: "denomination",
        visibleColumnKeys: ["id", "denomination"],
      }),
    );
    renderImportScreen();

    await screen.findByText("Archive Import and Export");
    {
      const file = await chooseArchiveFile(user);
      await user.click(screen.getByRole("radio", { name: /merge/i }));
      await user.click(screen.getByRole("button", { name: "Import archive" }));
      await user.click(screen.getByRole("button", { name: "Import" }));

      expect(importArchive).toHaveBeenCalledWith(
        file,
        expect.any(Function),
        "merge",
      );
    }

    // Merge deletes and re-inserts the collections it matches by name, so
    // Their ids change too.
    expect(
      window.localStorage.getItem("noteharbor.notesTableState.1"),
    ).toBeNull();
  });

  test("a successful import forgets the saved table structure", async () => {
    expect.hasAssertions();

    const user = userEvent.setup(),
      assign = stubNavigation();
    vi.mocked(importArchive).mockResolvedValue({
      mode: "replace",
      success: true,
    });
    window.localStorage.setItem(
      "noteharbor.notesTableState.1",
      JSON.stringify({
        sortDirection: "desc",
        sortKey: "denomination",
        visibleColumnKeys: ["id", "denomination"],
      }),
    );
    window.localStorage.setItem("noteharbor.lastVisitedRoute", "/elsewhere");
    window.localStorage.setItem("noteharbor.showcasePhotoSize", "large");

    renderImportScreen();

    await screen.findByText("Archive Import and Export");
    await chooseArchiveFile(user);
    await user.click(screen.getByRole("button", { name: "Import archive" }));
    await user.click(screen.getByRole("button", { name: "Import" }));

    // Import renumbers collections, so every id-keyed payload is meaningless
    // Afterwards and must not be applied to whatever lands on that id.
    expect(
      window.localStorage.getItem("noteharbor.notesTableState.1"),
    ).toBeNull();
    expect(window.localStorage.getItem("noteharbor.lastVisitedRoute")).toBe(
      "/elsewhere",
    );
    expect(window.localStorage.getItem("noteharbor.showcasePhotoSize")).toBe(
      "large",
    );
    expect(assign).toHaveBeenCalledWith("/catalog/collections");
  });

  test("a cancelled import keeps the saved table structure", async () => {
    expect.hasAssertions();

    const user = userEvent.setup();
    stubNavigation();
    vi.mocked(importArchive).mockResolvedValue({
      mode: "replace",
      success: true,
    });
    window.localStorage.setItem(
      "noteharbor.notesTableState.1",
      JSON.stringify({
        sortDirection: "desc",
        sortKey: "denomination",
        visibleColumnKeys: ["id", "denomination"],
      }),
    );

    renderImportScreen();

    await screen.findByText("Archive Import and Export");
    await chooseArchiveFile(user);
    await user.click(screen.getByRole("button", { name: "Import archive" }));
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    expect(importArchive).not.toHaveBeenCalled();
    expect(
      window.localStorage.getItem("noteharbor.notesTableState.1"),
    ).not.toBeNull();
  });

  test("a failed import keeps the saved table structure", async () => {
    expect.hasAssertions();

    const user = userEvent.setup();
    stubNavigation();
    vi.mocked(importArchive).mockRejectedValue(
      new Error("Archive is corrupt."),
    );
    window.localStorage.setItem(
      "noteharbor.notesTableState.1",
      JSON.stringify({
        sortDirection: "desc",
        sortKey: "denomination",
        visibleColumnKeys: ["id", "denomination"],
      }),
    );

    renderImportScreen();

    await screen.findByText("Archive Import and Export");
    await chooseArchiveFile(user);
    await user.click(screen.getByRole("button", { name: "Import archive" }));
    await user.click(screen.getByRole("button", { name: "Import" }));

    expect(await screen.findByText("Archive is corrupt.")).toBeInTheDocument();
    expect(
      window.localStorage.getItem("noteharbor.notesTableState.1"),
    ).not.toBeNull();
  });
});

describe("ImportScreen navigation affordances", () => {
  test("no longer shows a Back to table link", async () => {
    expect.hasAssertions();

    renderImportScreen();

    await screen.findByText("Archive Import and Export");

    expect(screen.queryByRole("link", { name: /back to table/i })).toBeNull();
  });

  test("Escape stays on the import screen", async () => {
    expect.hasAssertions();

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
