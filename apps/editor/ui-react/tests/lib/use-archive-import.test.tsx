import { act, renderHook } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import runWithSetupModule from "../support/run-with-setup";
import useArchiveImport from "../../src/lib/use-archive-import";
import useArchiveImportSupport from "./use-archive-import.support";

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
} = useArchiveImportSupport;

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
  test("opens the picker only when idle and clears the input", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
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
    });
  });

  test("asks for a file before importing", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const setError = vi.fn((_message: string): void => {}),
        { result } = renderHook(() => useArchiveImport(options({ setError })));

      await act(async () => {
        await result.current.submitImport(submitEvent());
      });

      expect(setError).toHaveBeenCalledWith(
        "Choose a .zip archive before importing.",
      );
      expect(importArchive).not.toHaveBeenCalled();
    });
  });

  test("refuses to import while the server is busy", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const setError = vi.fn((_message: string): void => {}),
        { result } = renderHook(() =>
          useArchiveImport(options({ isBusy: true, setError })),
        );

      act(() => {
        pick(result.current, zipFile());
      });
      await act(async () => {
        await result.current.submitImport(submitEvent());
      });

      expect(setError).toHaveBeenCalledWith("busy now");
      expect(importArchive).not.toHaveBeenCalled();
    });
  });

  test("keeps a non-zip file out of the picker", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const { result } = renderHook(() => useArchiveImport(options()));

      act(() => {
        pick(result.current, new File(["x"], "notes.txt"));
      });

      expect(result.current.archiveSource).toBeUndefined();
    });
  });
});

describe("useArchiveImport run", () => {
  test("imports the chosen file in the chosen mode and reports success", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const onImported = vi.fn((): void => {}),
        setSubmittingArchive = vi.fn((_isSubmitting: boolean): void => {}),
        onClearResult = vi.fn((): void => {});
      vi.mocked(importArchive).mockResolvedValue({
        mode: "merge",
        success: true,
      });
      {
        const { result } = renderHook(() => {
            const returnValue = useArchiveImport(
              options({ onClearResult, onImported, setSubmittingArchive }),
            );
            return returnValue;
          }),
          file = await chooseZipAndSubmit(result, "merge");

        expect(importArchive).toHaveBeenCalledWith(
          file,
          expect.any(Function),
          "merge",
        );
      }

      // The old per-collection table state names ids the import renumbers.
      expect(clearAllTableStates).toHaveBeenCalled();
      expect(onImported).toHaveBeenCalled();
      expect(setSubmittingArchive).toHaveBeenCalledWith(true);
      expect(setSubmittingArchive).toHaveBeenLastCalledWith(false);
    });
  });

  test("does nothing when the confirmation is refused", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const onImported = vi.fn((): void => {}),
        { result } = renderHook(() => {
          const returnValue = useArchiveImport(
            options({
              onImported,
              requestConfirmation: vi.fn().mockResolvedValue(false),
            }),
          );
          return returnValue;
        });

      act(() => {
        pick(result.current, zipFile());
      });
      await act(async () => {
        await result.current.submitImport(submitEvent());
      });

      expect(importArchive).not.toHaveBeenCalled();
      expect(onImported).not.toHaveBeenCalled();
      expect(clearAllTableStates).not.toHaveBeenCalled();
    });
  });

  test("reports a failed import and still releases the transfer flag", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const setError = vi.fn((_message: string): void => {}),
        setSubmittingArchive = vi.fn((_isSubmitting: boolean): void => {});
      vi.mocked(importArchive).mockRejectedValue(
        new Error("Archive is corrupt."),
      );
      {
        const { result } = renderHook(() =>
          useArchiveImport(options({ setError, setSubmittingArchive })),
        );

        act(() => {
          pick(result.current, zipFile());
        });
        await act(async () => {
          await result.current.submitImport(submitEvent());
        });
      }

      expect(setError).toHaveBeenCalledWith("Archive is corrupt.");
      expect(setSubmittingArchive).toHaveBeenLastCalledWith(false);
    });
  });
});
