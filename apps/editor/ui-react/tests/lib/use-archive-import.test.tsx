import { act, renderHook } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import runWithSetupModule from "../support/run-with-setup";
import useArchiveImport from "../../src/lib/use-archive-import";
import useArchiveImportSupport from "./use-archive-import.support";

interface ArchiveImportResult {
  readonly current: ReturnType<typeof useArchiveImport>;
}

interface CallRecorder {
  readonly mock: {
    readonly calls: readonly (readonly unknown[])[];
  };
}

const {
    chooseZipAndSubmit,
    clearAllTableStates,
    importArchive,
    options,
    pick,
    pickerIdleCycle,
    setupTest,
    submitEvent,
    zipFile,
  } = useArchiveImportSupport,
  renderImportResult = function renderImportResult(
    overrides: Readonly<Partial<Parameters<typeof useArchiveImport>[0]>> = {},
  ): ArchiveImportResult {
    const { result } = renderHook(() => useArchiveImport(options(overrides)));
    return result;
  },
  pickZipAndSubmit = async function pickZipAndSubmit(
    result: ArchiveImportResult,
  ): Promise<void> {
    act(() => {
      pick(result.current, zipFile());
    });
    await act(async () => {
      await result.current.submitImport(submitEvent());
    });
  },
  exercisePickerGuard = function exercisePickerGuard(): void {
    const input = document.createElement("input"),
      click = vi.spyOn(input, "click").mockImplementation(() => {}),
      busy = renderHook(() => useArchiveImport(options({ isBusy: true })));
    Reflect.set(busy.result.current.archiveInputRef, "current", input);
    act(() => {
      busy.result.current.openFilePicker();
    });

    expect(click).not.toHaveBeenCalled();

    busy.unmount();
    pickerIdleCycle(input, click);

    expect(input.value).toBe("");
  },
  exerciseFileRequired = async function exerciseFileRequired(): Promise<void> {
    const setError = vi.fn((_message: string): void => {}),
      result = renderImportResult({ setError });

    await act(async () => {
      await result.current.submitImport(submitEvent());
    });

    expect(setError).toHaveBeenCalledWith(
      "Choose a .zip archive before importing.",
    );
    expect(importArchive).not.toHaveBeenCalled();
  },
  exerciseBusyImport = async function exerciseBusyImport(): Promise<void> {
    const setError = vi.fn((_message: string): void => {}),
      result = renderImportResult({ isBusy: true, setError });

    await pickZipAndSubmit(result);

    expect(setError).toHaveBeenCalledWith("busy now");
    expect(importArchive).not.toHaveBeenCalled();
  },
  exerciseNonZipFile = function exerciseNonZipFile(): void {
    const result = renderImportResult();

    act(() => {
      pick(result.current, new File(["x"], "notes.txt"));
    });

    expect(result.current.archiveSource).toBeUndefined();
  },
  expectImportSuccessCalls = function expectImportSuccessCalls(
    file: unknown,
    onImported: CallRecorder,
    setSubmittingArchive: CallRecorder,
  ): void {
    expect(importArchive).toHaveBeenCalledWith(
      file,
      expect.any(Function),
      "merge",
    );

    // The old per-collection table state names ids the import renumbers.
    expect(clearAllTableStates).toHaveBeenCalled();
    expect(onImported).toHaveBeenCalled();
    expect(setSubmittingArchive).toHaveBeenCalledWith(true);
    expect(setSubmittingArchive).toHaveBeenLastCalledWith(false);
  },
  exerciseImportSuccess =
    async function exerciseImportSuccess(): Promise<void> {
      vi.mocked(importArchive).mockResolvedValue({
        mode: "merge",
        success: true,
      });
      const onImported = vi.fn((): void => {}),
        setSubmittingArchive = vi.fn((_isSubmitting: boolean): void => {}),
        onClearResult = vi.fn((): void => {}),
        result = renderImportResult({
          onClearResult,
          onImported,
          setSubmittingArchive,
        }),
        file = await chooseZipAndSubmit(result, "merge");
      expectImportSuccessCalls(file, onImported, setSubmittingArchive);
    },
  exerciseRefusedImport =
    async function exerciseRefusedImport(): Promise<void> {
      const onImported = vi.fn((): void => {}),
        result = renderImportResult({
          onImported,
          requestConfirmation: vi.fn().mockResolvedValue(false),
        });

      await pickZipAndSubmit(result);

      expect(importArchive).not.toHaveBeenCalled();
      expect(onImported).not.toHaveBeenCalled();
      expect(clearAllTableStates).not.toHaveBeenCalled();
    },
  exerciseFailedImport = async function exerciseFailedImport(): Promise<void> {
    vi.mocked(importArchive).mockRejectedValue(
      new Error("Archive is corrupt."),
    );
    const setError = vi.fn((_message: string): void => {}),
      setSubmittingArchive = vi.fn((_isSubmitting: boolean): void => {}),
      result = renderImportResult({ setError, setSubmittingArchive });

    await pickZipAndSubmit(result);

    expect(setError).toHaveBeenCalledWith("Archive is corrupt.");
    expect(setSubmittingArchive).toHaveBeenLastCalledWith(false);
  },
  registerPickerGuardTest = function registerPickerGuardTest(): void {
    test("opens the picker only when idle and clears the input", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, exercisePickerGuard);
    });
  },
  registerFileRequiredTest = function registerFileRequiredTest(): void {
    test("asks for a file before importing", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, exerciseFileRequired);
    });
  },
  registerBusyImportTest = function registerBusyImportTest(): void {
    test("refuses to import while the server is busy", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, exerciseBusyImport);
    });
  },
  registerNonZipTest = function registerNonZipTest(): void {
    test("keeps a non-zip file out of the picker", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, exerciseNonZipFile);
    });
  },
  registerImportSuccessTest = function registerImportSuccessTest(): void {
    test("imports the chosen file in the chosen mode and reports success", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, exerciseImportSuccess);
    });
  },
  registerRefusedImportTest = function registerRefusedImportTest(): void {
    test("does nothing when the confirmation is refused", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, exerciseRefusedImport);
    });
  },
  registerFailedImportTest = function registerFailedImportTest(): void {
    test("reports a failed import and still releases the transfer flag", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, exerciseFailedImport);
    });
  };

vi.mock("../../src/lib/api", () => {
  const returnValue = {
    default: {
      importArchive: vi.fn(),
    },
  };
  return returnValue;
});

vi.mock("../../src/lib/notes-table-state", () => {
  const returnValue = {
    default: {
      clearAllTableStates: vi.fn(),
    },
  };
  return returnValue;
});

describe("useArchiveImport guards", () => {
  registerPickerGuardTest();
  registerFileRequiredTest();
  registerBusyImportTest();
  registerNonZipTest();
});

describe("useArchiveImport run", () => {
  registerImportSuccessTest();
  registerRefusedImportTest();
  registerFailedImportTest();
});
