/* oxlint-disable eslint/arrow-body-style, eslint/init-declarations, eslint/max-lines, eslint/max-lines-per-function, eslint/max-statements, eslint/no-magic-numbers, eslint/one-var, eslint/sort-imports, typescript/no-unsafe-type-assertion, typescript/prefer-readonly-parameter-types, typescript/promise-function-async, typescript/require-await, typescript/strict-void-return, unicorn-js/no-declarations-before-early-exit, unicorn-js/no-unnecessary-global-this, unicorn/no-useless-undefined, vitest/max-expects, vitest/no-conditional-in-test -- Import screen tests drive panels, confirmation, export selection and status in one suite. */
import { describe, expect, test, vi } from "vitest";
import {
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
} from "@solidjs/testing-library";
import ImportScreen from "../src/components/import-screen";
import type DomainTypes from "../src/types/domain";
import apiModule from "../src/lib/api";
import useClearAppData from "../src/lib/use-clear-app-data";
import useOperationStatus from "../src/lib/use-operation-status";
import archiveExportRunModule from "../src/lib/archive-export-run";
import archiveExportSelectionModule from "../src/lib/archive-export-selection";
import assignLocation from "../src/lib/navigation";
import fakeResizeObserver from "./support/fake-resize-observer";
import fixturesModule from "./support/fixtures";
import solidHarness from "./support/solid-harness";

vi.mock("../src/lib/api", () => {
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
vi.mock("../src/lib/navigation", () => {
  const returnValue = {
    default: vi.fn(),
  };
  return returnValue;
});

const { clearAppData, exportArchive, getOperationStatus, importArchive } =
    apiModule,
  { makeCollection, makeShowcase } = fixturesModule,
  { flushStagedWrites } = solidHarness,
  SHOWCASE_ID = 10,
  collections: readonly DomainTypes.Collection[] = [
    makeCollection({ id: 1, name: "Default" }),
    makeCollection({ id: 2, name: "Extras" }),
  ],
  showcases: readonly DomainTypes.Showcase[] = [
    makeShowcase({ id: 10, name: "Show One", required_collection_ids: [1] }),
    makeShowcase({
      id: 11,
      name: "Show Two",
      required_collection_ids: [1, 2],
    }),
  ],
  settle = async function settle(): Promise<void> {
    await Promise.resolve();
    flushStagedWrites();
    await Promise.resolve();
    flushStagedWrites();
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
  renderImportScreen = function renderImportScreen(
    overrides: Readonly<{
      readonly collections?: readonly DomainTypes.Collection[];
      readonly collectionsError?: string;
      readonly loadingCollections?: boolean;
      readonly loadingShowcases?: boolean;
      readonly showcases?: readonly DomainTypes.Showcase[];
      readonly showcasesError?: string;
    }> = {},
  ): ReturnType<typeof render> {
    const properties = {
      collections,
      collectionsError: "",
      loadingCollections: false,
      loadingShowcases: false,
      showcases,
      showcasesError: "",
      ...overrides,
    };
    return render(() => <ImportScreen {...properties} />);
  },
  renderReadyImportScreen = async function renderReadyImportScreen(): Promise<
    ReturnType<typeof render>
  > {
    const rendered = renderImportScreen();
    await screen.findByText("Archive Import and Export");
    await settle();
    return rendered;
  },
  chooseArchiveFile = async function chooseArchiveFile(): Promise<File> {
    const file = new File(["archive"], "noteharbor-archive.zip", {
        type: "application/zip",
      }),
      input = document.querySelector('input[type="file"]');
    if (!(input instanceof HTMLInputElement)) {
      throw new TypeError("Expected file input");
    }
    Object.defineProperty(input, "files", {
      configurable: true,
      value: [file],
    });
    fireEvent.change(input);
    await settle();
    return file;
  },
  submitImportForm = async function submitImportForm(): Promise<void> {
    const form = document.querySelector("form");
    if (form === null) {
      throw new TypeError("Expected import form");
    }
    fireEvent.submit(form);
    await settle();
  },
  clickImportAndConfirm =
    async function clickImportAndConfirm(): Promise<void> {
      await submitImportForm();
      fireEvent.click(screen.getByRole("button", { name: "Import" }));
      await settle();
    };

describe("import screen basics", () => {
  test("renders the archive header, facts, and default replace mode", async () => {
    expect.hasAssertions();

    setupTest();
    const rendered = await renderReadyImportScreen();

    expect(screen.getByRole("radio", { name: /replace/i })).toBeChecked();
    expect(screen.getByRole("radio", { name: /merge/i })).not.toBeChecked();
    expect(
      screen.getByText("Move your archive in and out"),
    ).toBeInTheDocument();
    expect(screen.queryByText(/CSV Import/i)).toBeNull();

    rendered.unmount();
  });

  test("shows loading lines, errors, and busy status", async () => {
    expect.hasAssertions();

    setupTest();
    vi.mocked(getOperationStatus).mockResolvedValue({
      currentOperation: "import_archive",
      details: undefined,
      isBusy: true,
      startedAt: undefined,
    });
    renderImportScreen({
      collectionsError: "List failed",
      loadingCollections: true,
      loadingShowcases: true,
      showcasesError: "Showcase failed",
    });
    await screen.findByText("Archive Import and Export");
    await settle();
    flushStagedWrites();

    expect(screen.getByText("Loading collections…")).toBeInTheDocument();
    expect(screen.getByText("List failed")).toBeInTheDocument();
    expect(screen.getByText("Loading showcases…")).toBeInTheDocument();
    expect(screen.getByText("Showcase failed")).toBeInTheDocument();

    await waitFor(() => {
      expect(
        screen.getByText(
          "This action is unavailable while import archive is in progress.",
        ),
      ).toBeInTheDocument();
    });
  });

  test("resets a selected file, ignores non-zip files, and opens the picker", async () => {
    expect.hasAssertions();

    setupTest();
    await renderReadyImportScreen();
    const input = document.querySelector('input[type="file"]');
    if (!(input instanceof HTMLInputElement)) {
      throw new TypeError("Expected file input");
    }
    const click = vi.spyOn(input, "click").mockReturnValue();
    fireEvent.click(screen.getByRole("button", { name: "Choose archive" }));

    expect(click).toHaveBeenCalled();

    const dropzone = screen.getByRole("button", {
      name: /Drop a .zip archive here/,
    });
    fireEvent.keyDown(dropzone, { key: "Enter" });
    fireEvent.keyDown(dropzone, { key: "a" });

    expect(click).toHaveBeenCalledTimes(2);

    await chooseArchiveFile();

    expect(screen.getByText("noteharbor-archive.zip")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Clear file" }));
    await settle();

    expect(screen.getByText("Drop a .zip archive here")).toBeInTheDocument();
    expect(input.value).toBe("");

    Object.defineProperty(input, "files", {
      configurable: true,
      value: [new File(["x"], "notes.txt")],
    });
    fireEvent.change(input);
    await settle();

    expect(screen.getByText("Drop a .zip archive here")).toBeInTheDocument();
  });
});

describe("import screen import flow", () => {
  test("imports in replace mode, clears table state, and redirects", async () => {
    expect.hasAssertions();

    setupTest();
    vi.mocked(importArchive).mockResolvedValue({ success: true });
    localStorage.setItem(
      "noteharbor.notesTableState.1",
      JSON.stringify({ sortKey: "denomination" }),
    );
    await renderReadyImportScreen();
    const file = await chooseArchiveFile();
    await clickImportAndConfirm();

    await waitFor(() => {
      expect(importArchive).toHaveBeenCalledWith(
        file,
        expect.any(Function),
        "replace",
      );
    });

    expect(localStorage.getItem("noteharbor.notesTableState.1")).toBeNull();
    expect(assignLocation).toHaveBeenCalledWith("/catalog/collections");
  });

  test("imports in merge mode after confirmation", async () => {
    expect.hasAssertions();

    setupTest();
    vi.mocked(importArchive).mockResolvedValue({ success: true });
    await renderReadyImportScreen();
    const file = await chooseArchiveFile();
    fireEvent.click(screen.getByRole("radio", { name: /merge/i }));
    await settle();
    await clickImportAndConfirm();

    await waitFor(() => {
      expect(importArchive).toHaveBeenCalledWith(
        file,
        expect.any(Function),
        "merge",
      );
    });
  });

  test("cancels the confirmation without importing and reports missing or failed files", async () => {
    expect.hasAssertions();

    setupTest();
    await renderReadyImportScreen();
    await submitImportForm();

    expect(
      screen.getByText("Choose a .zip archive before importing."),
    ).toBeInTheDocument();

    await chooseArchiveFile();
    await submitImportForm();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await settle();

    expect(importArchive).not.toHaveBeenCalled();

    vi.mocked(importArchive).mockRejectedValue(
      new Error("Archive is corrupt."),
    );
    await clickImportAndConfirm();
    await waitFor(() => {
      expect(screen.getByText("Archive is corrupt.")).toBeInTheDocument();
    });
  });

  test("drops a zip archive onto the dropzone and ignores drags while busy", async () => {
    expect.hasAssertions();

    setupTest();
    await renderReadyImportScreen();
    const dropzone = screen.getByRole("button", {
      name: /Drop a .zip archive here/,
    });
    fireEvent.dragEnter(dropzone);
    await settle();

    expect(dropzone).toHaveClass("image-dropzone--active");

    fireEvent.focus(dropzone);
    fireEvent.blur(dropzone);
    await settle();

    expect(dropzone).not.toHaveClass("image-dropzone--active");

    const archive = new File(["zip"], "backup.zip", {
      type: "application/zip",
    });
    fireEvent.dragOver(dropzone, { dataTransfer: { files: [archive] } });
    fireEvent.drop(dropzone, { dataTransfer: { files: [archive] } });
    await settle();

    expect(screen.getByText("backup.zip")).toBeInTheDocument();

    fireEvent.dragEnter(dropzone);
    fireEvent.dragLeave(dropzone, { relatedTarget: dropzone });
    await settle();
    fireEvent.drop(dropzone, {
      dataTransfer: { files: [new File(["x"], "a.txt")] },
    });
    await settle();

    expect(screen.getByText("backup.zip")).toBeInTheDocument();

    fireEvent.drop(dropzone, {
      dataTransfer: {
        files: [
          { name: "empty.zip", size: undefined, type: "application/zip" },
        ],
      },
    });
    await settle();

    expect(screen.getByText("empty.zip")).toBeInTheDocument();
    expect(dropzone).toHaveTextContent("ready to import");
  });
});

describe("import screen export flow", () => {
  test("selects a showcase with its collections and blocks when a collection is missing", async () => {
    expect.hasAssertions();

    setupTest();
    vi.mocked(exportArchive).mockResolvedValue({
      filename: "noteharbor-archive-2026-01-01.zip",
      omittedShowcases: [],
    });
    await renderReadyImportScreen();

    expect(screen.getByRole("checkbox", { name: "Extras" })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Show Two" })).toBeChecked();

    fireEvent.click(screen.getByRole("checkbox", { name: "Extras" }));
    await settle();

    expect(
      screen.getByText(/Showcase "Show Two" needs "Extras"/),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Download archive" }),
    ).toBeDisabled();

    fireEvent.click(screen.getByRole("checkbox", { name: "Show Two" }));
    await settle();

    expect(screen.queryByText(/needs "Extras"/)).toBeNull();
    expect(
      screen.getByRole("button", { name: "Download archive" }),
    ).not.toBeDisabled();

    fireEvent.click(screen.getByRole("checkbox", { name: "Show Two" }));
    await settle();

    expect(screen.getByRole("checkbox", { name: "Extras" })).toBeChecked();
    expect(screen.queryByText(/needs "Extras"/)).toBeNull();

    fireEvent.click(screen.getByRole("checkbox", { name: "Show Two" }));
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Download archive" }));
    await settle();
    await waitFor(() => {
      expect(exportArchive).toHaveBeenCalledWith([1, 2], [SHOWCASE_ID]);
    });

    await expect(
      screen.findByText(/Showcases included: 1/),
    ).resolves.toBeInTheDocument();
  });

  test("reports omitted showcases and desktop save paths", async () => {
    expect.hasAssertions();

    setupTest();
    vi.mocked(exportArchive).mockResolvedValue({
      filename: "noteharbor-archive-2026-01-01.zip",
      omittedShowcases: ["Outside Show"],
      path: "/home/collector/Downloads/archive.zip",
    });
    renderImportScreen();
    await screen.findByText("Archive Import and Export");
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Download archive" }));
    await settle();

    await expect(
      screen.findByText(/Omitted showcases/),
    ).resolves.toHaveTextContent("Outside Show");
    expect(
      screen.getByText("Saved to /home/collector/Downloads/archive.zip"),
    ).toBeInTheDocument();
  });

  test("leaves no result for a cancelled save dialog and shows an export error", async () => {
    expect.hasAssertions();

    setupTest();
    vi.mocked(exportArchive).mockResolvedValue(undefined);
    renderImportScreen();
    await screen.findByText("Archive Import and Export");
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Download archive" }));
    await settle();

    expect(screen.queryByText("Your archive is ready")).toBeNull();
    expect(screen.queryByRole("alertdialog")).toBeNull();

    vi.mocked(exportArchive).mockRejectedValue(new Error("Export failed."));
    fireEvent.click(screen.getByRole("button", { name: "Download archive" }));
    await settle();
    await waitFor(() => {
      expect(screen.getByText("Export failed.")).toBeInTheDocument();
    });
  });
});

describe("import screen danger zone", () => {
  test("clears app data after confirmation and reports failures", async () => {
    expect.hasAssertions();

    setupTest();
    vi.mocked(clearAppData).mockResolvedValue({ success: true });
    renderImportScreen();
    await screen.findByText("Archive Import and Export");
    await settle();
    fireEvent.click(
      screen.getByRole("button", { name: "Delete current data" }),
    );
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await settle();

    expect(clearAppData).not.toHaveBeenCalled();

    fireEvent.click(
      screen.getByRole("button", { name: "Delete current data" }),
    );
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Delete data" }));
    await settle();
    await waitFor(() => {
      expect(clearAppData).toHaveBeenCalled();
    });

    expect(assignLocation).toHaveBeenCalledWith("/catalog/collections");

    vi.mocked(clearAppData).mockRejectedValue(new Error("Clear failed."));
    fireEvent.click(
      screen.getByRole("button", { name: "Delete current data" }),
    );
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Delete data" }));
    await settle();
    await waitFor(() => {
      expect(screen.getByText("Clear failed.")).toBeInTheDocument();
    });
  });
});

describe("import screen transfer overlays and edge states", () => {
  test("shows upload and processing progress while importing", async () => {
    expect.hasAssertions();

    setupTest();
    let progress:
        | ((event: {
            readonly lengthComputable?: boolean;
            readonly loaded?: number;
            readonly percent?: number;
            readonly phase?: string;
            readonly total?: number;
          }) => void)
        | undefined,
      resolveImport: ((value: unknown) => void) | undefined;
    vi.mocked(importArchive).mockImplementation((_file, onProgress) => {
      progress = onProgress as typeof progress;
      return new Promise((resolve) => {
        resolveImport = resolve;
      });
    });
    await renderReadyImportScreen();
    await chooseArchiveFile();
    await submitImportForm();
    fireEvent.click(screen.getByRole("button", { name: "Import" }));
    await settle();
    const overlay = screen.getByRole("alertdialog", {
      name: "Importing archive",
    });

    expect(overlay).toHaveTextContent("Working...");
    expect(overlay).toHaveTextContent("noteharbor-archive.zip");

    progress?.({
      lengthComputable: true,
      loaded: 5,
      percent: 50,
      phase: "uploading",
      total: 10,
    });
    await settle();

    expect(screen.getByLabelText("Upload progress")).toHaveValue(50);
    expect(screen.getByText("50% uploaded")).toBeInTheDocument();

    progress?.({
      loaded: undefined,
      percent: 100,
      phase: "processing",
      total: undefined,
    });
    await settle();

    expect(
      screen.getByText("Upload complete. Processing on server..."),
    ).toBeInTheDocument();

    resolveImport?.({ success: true });
    await settle();
    await waitFor(() => {
      expect(assignLocation).toHaveBeenCalledWith("/catalog/collections");
    });

    expect(screen.queryByRole("alertdialog")).toBeNull();
  });

  test("shows export progress while a download is pending", async () => {
    expect.hasAssertions();

    setupTest();
    let resolveExport:
      | ((value: {
          readonly filename: string;
          readonly omittedShowcases: readonly string[];
        }) => void)
      | undefined;
    vi.mocked(exportArchive).mockImplementation(() => {
      return new Promise((resolve) => {
        resolveExport = resolve;
      }) as never;
    });
    await renderReadyImportScreen();
    fireEvent.click(screen.getByRole("button", { name: "Download archive" }));
    await settle();
    const overlay = screen.getByRole("alertdialog", {
      name: "Preparing archive export",
    });

    expect(overlay).toHaveTextContent("Packing the selected records...");
    expect(overlay).toHaveTextContent(
      "2 collection(s), 2 showcase(s) selected",
    );

    resolveExport?.({
      filename: "pending.zip",
      omittedShowcases: [],
    });
    await settle();
    await waitFor(() => {
      expect(screen.getByText("pending.zip")).toBeInTheDocument();
    });
  });

  test("switches modes both ways, renders empty export lists, and ignores busy submit and drop", async () => {
    expect.hasAssertions();

    setupTest();
    const first = await renderReadyImportScreen();
    fireEvent.click(screen.getByRole("radio", { name: /merge/i }));
    await settle();
    fireEvent.click(screen.getByRole("radio", { name: /replace/i }));
    await settle();

    expect(screen.getByRole("radio", { name: /replace/i })).toBeChecked();

    await chooseArchiveFile();
    const dropzone =
      first.container.querySelector<HTMLElement>(".import-dropzone");
    if (!dropzone) {
      throw new Error("dropzone did not render");
    }
    fireEvent.dragEnter(dropzone);
    await settle();
    const child = document.createElement("span");
    dropzone.append(child);
    const leave = new Event("dragleave", { bubbles: true, cancelable: true });
    Object.defineProperty(leave, "relatedTarget", { value: child });
    dropzone.dispatchEvent(leave);
    await settle();

    expect(dropzone).toHaveClass("image-dropzone--active");

    child.remove();
    first.unmount();

    vi.mocked(getOperationStatus).mockResolvedValue({
      currentOperation: "import_archive",
      details: undefined,
      isBusy: true,
      startedAt: undefined,
    });
    const busy = renderImportScreen();
    await screen.findByText("Archive Import and Export");
    await settle();
    const busyInput =
      busy.container.querySelector<HTMLInputElement>('input[type="file"]');
    if (busyInput) {
      Object.defineProperty(busyInput, "files", {
        configurable: true,
        value: [new File(["x"], "busy.zip", { type: "application/zip" })],
      });
      fireEvent.change(busyInput);
      await settle();
    }
    await submitImportForm();

    expect(
      screen.getAllByText(
        "This action is unavailable while import archive is in progress.",
      ).length,
    ).toBeGreaterThanOrEqual(1);

    const busyDropzone =
      busy.container.querySelector<HTMLElement>(".import-dropzone");
    if (busyDropzone) {
      fireEvent.drop(busyDropzone, {
        dataTransfer: {
          files: [
            new File(["zip"], "ignored.zip", { type: "application/zip" }),
          ],
        },
      });
      await settle();
    }

    expect(screen.queryByText("ignored.zip")).toBeNull();

    busy.unmount();

    setupTest();
    const empty = renderImportScreen({ collections: [], showcases: [] });
    await screen.findByText("Archive Import and Export");
    await settle();

    expect(
      screen.getByText(
        "No collections yet. Import an archive, or create a collection first.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "No showcases yet. A showcase exports together with the collections it uses.",
      ),
    ).toBeInTheDocument();

    empty.unmount();
  });

  test("updates scroll fades through scroll events and ResizeObserver", async () => {
    expect.hasAssertions();

    setupTest();
    const originalResizeObserver = globalThis.ResizeObserver;
    vi.stubGlobal("ResizeObserver", fakeResizeObserver);
    fakeResizeObserver.instances.length = 0;
    const rendered = await renderReadyImportScreen(),
      panel = rendered.container.querySelector<HTMLElement>(
        ".import-panel-scroll",
      );
    if (!panel) {
      throw new Error("import scroll panel did not render");
    }
    Object.defineProperties(panel, {
      clientHeight: { configurable: true, value: 100 },
      scrollHeight: { configurable: true, value: 500 },
    });
    panel.scrollTop = 200;
    fireEvent.scroll(panel);
    await settle();

    expect(panel).toHaveClass("import-panel-scroll--fade-both");

    Object.defineProperty(panel, "scrollHeight", {
      configurable: true,
      value: 150,
    });
    fireEvent.scroll(panel);
    await settle();

    expect(panel).toHaveClass("import-panel-scroll--fade-top");

    panel.scrollTop = 0;
    Object.defineProperty(panel, "scrollHeight", {
      configurable: true,
      value: 150,
    });
    fireEvent.scroll(panel);
    await settle();

    expect(panel).toHaveClass("import-panel-scroll--fade-bottom");

    Object.defineProperty(panel, "scrollHeight", {
      configurable: true,
      value: 100,
    });
    fireEvent.scroll(panel);
    await settle();

    expect(panel).not.toHaveClass("import-panel-scroll--fade-bottom");
    expect(panel).not.toHaveClass("import-panel-scroll--fade-top");
    expect(panel).not.toHaveClass("import-panel-scroll--fade-both");
    expect(fakeResizeObserver.instances.length).toBeGreaterThan(0);

    panel.scrollTop = 50;
    Object.defineProperty(panel, "scrollHeight", {
      configurable: true,
      value: 500,
    });
    fakeResizeObserver.instances[0]?.notify();
    await settle();

    expect(panel).toHaveClass("import-panel-scroll--fade-both");

    rendered.unmount();

    expect(fakeResizeObserver.instances[0]?.disconnected).toBe(true);

    fakeResizeObserver.instances[0]?.notify();
    await settle();
    vi.stubGlobal("ResizeObserver", originalResizeObserver);
  });

  test("runs archive export validation and selection helpers directly", () => {
    expect.hasAssertions();

    expect(
      archiveExportSelectionModule.retainIds([1, 2], [2, 1]),
    ).toStrictEqual([1, 2]);

    const sameSelection = [1, 2];

    expect(archiveExportSelectionModule.retainIds([1, 2], sameSelection)).toBe(
      sameSelection,
    );
    expect(archiveExportSelectionModule.retainIds([1, 2], [])).toStrictEqual([
      1, 2,
    ]);
    expect(
      archiveExportSelectionModule.usableIds([
        { id: 1 },
        { id: "2" },
        { id: "bad" },
        { id: 0 },
      ]),
    ).toStrictEqual([1, 2]);

    const selected: number[] = [1],
      setSelected = function setSelected(
        update: (current: readonly number[]) => readonly number[],
      ): void {
        selected.splice(0, selected.length, ...update(selected));
      };
    archiveExportSelectionModule.toggleSelectedId(setSelected, 1, true);

    expect(selected).toStrictEqual([1]);

    archiveExportSelectionModule.toggleSelectedId(setSelected, 2, true);

    expect(selected).toStrictEqual([1, 2]);

    archiveExportSelectionModule.toggleSelectedId(setSelected, 1, false);

    expect(selected).toStrictEqual([2]);

    const collectionSelection: number[] = [1];
    archiveExportSelectionModule.applyShowcaseToggle({
      checked: true,
      requiredCollectionIdsByShowcaseId: new Map([[10, []]]),
      setSelectedExportCollectionIds: (update) => {
        collectionSelection.splice(
          0,
          collectionSelection.length,
          ...update(collectionSelection),
        );
      },
      setSelectedExportShowcaseIds: vi.fn(),
      showcaseId: 10,
    });

    expect(collectionSelection).toStrictEqual([1]);

    archiveExportSelectionModule.applyShowcaseToggle({
      checked: true,
      requiredCollectionIdsByShowcaseId: new Map([[10, [1, 2]]]),
      setSelectedExportCollectionIds: (update) => {
        collectionSelection.splice(
          0,
          collectionSelection.length,
          ...update(collectionSelection),
        );
      },
      setSelectedExportShowcaseIds: vi.fn(),
      showcaseId: 10,
    });

    expect(collectionSelection).toStrictEqual([1, 2]);

    const setError = vi.fn(),
      baseRun = {
        blockedExportMessage: "Blocked export",
        busyMessage: "Busy export",
        isBusy: true,
        isExportBlocked: false,
        onClearResult: vi.fn(),
        onExported: vi.fn(),
        selectedExportCollectionIds: [1],
        selectedExportShowcaseIds: [10],
        setError,
        setExportingArchive: vi.fn(),
      };
    void archiveExportRunModule.runArchiveExport(baseRun);

    expect(setError).toHaveBeenLastCalledWith("Busy export");

    void archiveExportRunModule.runArchiveExport({
      ...baseRun,
      isBusy: false,
      isExportBlocked: true,
    });

    expect(setError).toHaveBeenLastCalledWith("Blocked export");
  });
});

describe("import screen hooks", () => {
  test("guards clear data while busy and polls operation status failures", async () => {
    expect.hasAssertions();

    const setError = vi.fn(),
      clearHook = renderHook(() => {
        return useClearAppData({
          busyMessage: () => "Busy now",
          isBusy: () => true,
          onClearResult: vi.fn(),
          requestConfirmation: vi.fn(async () => true),
          setError,
        });
      });
    await clearHook.result.clearData();

    expect(setError).toHaveBeenCalledWith("Busy now");

    clearHook.cleanup();

    vi.useFakeTimers();
    vi.mocked(getOperationStatus).mockRejectedValue(new Error("offline"));
    const statusHook = renderHook(() => useOperationStatus(() => false));
    await Promise.resolve();
    flushStagedWrites();

    expect(statusHook.result().isBusy).toBe(false);

    vi.advanceTimersByTime(2000);
    await Promise.resolve();
    flushStagedWrites();

    expect(statusHook.result().currentOperation).toBe("idle");

    statusHook.cleanup();
    vi.useRealTimers();
  });
});
