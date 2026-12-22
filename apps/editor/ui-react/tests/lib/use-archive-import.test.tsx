import { act, renderHook } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import apiModule from "../../src/lib/api";
import notesTableStateModule from "../../src/lib/notes-table-state";
import runWithSetupModule from "../support/run-with-setup";
import useArchiveImport from "../../src/lib/use-archive-import";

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

const { clearAllTableStates } = notesTableStateModule,
  { importArchive } = apiModule,
  zipFile = function zipFile(): File {
    return new File(["data"], "archive.zip", { type: "application/zip" });
  },
  options = function options(
    overrides: Partial<Parameters<typeof useArchiveImport>[0]> = {},
  ): Parameters<typeof useArchiveImport>[0] {
    return {
      busyMessage: "busy now",
      isBusy: false,
      onClearResult: vi.fn(),
      onImported: vi.fn(),
      requestConfirmation: vi.fn().mockResolvedValue(true),
      setError: vi.fn(),
      setSubmittingArchive: vi.fn(),
      submittingArchive: false,
      ...overrides,
    };
  },
  pick = function pick(
    transfer: ReturnType<typeof useArchiveImport>,
    file: File,
  ) {
    transfer.handlePickerChange({
      currentTarget: { files: [file] },
    } as unknown as Parameters<typeof transfer.handlePickerChange>[0]);
  },
  submitEvent = function submitEvent() {
    return { preventDefault: vi.fn() } as unknown as Parameters<
      ReturnType<typeof useArchiveImport>["submitImport"]
    >[0];
  },
  pickerIdleCycle = function pickerIdleCycle(
    input: HTMLInputElement,
    click: ReturnType<typeof vi.spyOn>,
  ) {
    const idle = renderHook(() => useArchiveImport(options()));
    idle.result.current.archiveInputRef.current = input;
    act(() => idle.result.current.openFilePicker());

    expect(click).toHaveBeenCalled();

    input.value = "chosen.zip";
    act(() => idle.result.current.clearArchive());

    expect(idle.result.current.archiveSource).toBeUndefined();
  },
  chooseZipAndSubmit = async function chooseZipAndSubmit(
    result: { current: ReturnType<typeof useArchiveImport> },
    importMode?: string,
  ) {
    const file = zipFile();

    act(() => {
      pick(result.current, file);
      if (importMode) {
        result.current.setImportMode(importMode);
      }
    });
    await act(async () => {
      await result.current.submitImport(submitEvent());
    });
    return file;
  },
  setupTest = function setupTest(
    registerCleanup: (cleanup: () => void) => void,
  ): void {
    registerCleanup(() => {
      document.body.replaceChildren();
    });
    vi.clearAllMocks();
  },
  dragEvent = function dragEvent(files: File[]) {
    return {
      currentTarget: { contains: vi.fn(() => false) },
      dataTransfer: { files },
      preventDefault: vi.fn(),
      relatedTarget: undefined,
    };
  },
  focusAndBlurZone = function focusAndBlurZone(result: {
    current: ReturnType<typeof useArchiveImport>;
  }) {
    act(() => {
      result.current.dropHandlers.onFocus();
    });

    expect(result.current.archiveDropActive).toBe(true);

    act(() => {
      result.current.dropHandlers.onBlur();
    });

    expect(result.current.archiveDropActive).toBe(false);
  },
  nestedDragLeave = function nestedDragLeave(result: {
    current: ReturnType<typeof useArchiveImport>;
  }) {
    const container = document.createElement("div"),
      child = document.createElement("span");
    container.append(child);
    act(() => {
      result.current.dropHandlers.onDragLeave({
        currentTarget: container,
        relatedTarget: child,
      } as unknown as Parameters<
        typeof result.current.dropHandlers.onDragLeave
      >[0]);
    });

    expect(result.current.archiveDropActive).toBe(true);
  };

describe("useArchiveImport guards", () => {
  test("opens the picker only when idle and clears the input", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const input = document.createElement("input"),
        click = vi.spyOn(input, "click").mockImplementation(() => {}),
        busy = renderHook(() => useArchiveImport(options({ isBusy: true })));
      busy.result.current.archiveInputRef.current = input;
      act(() => busy.result.current.openFilePicker());

      expect(click).not.toHaveBeenCalled();

      busy.unmount();

      pickerIdleCycle(input, click);

      expect(input.value).toBe("");
    });
  });

  test("asks for a file before importing", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const setError = vi.fn(),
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
      const setError = vi.fn(),
        { result } = renderHook(() =>
          useArchiveImport(options({ isBusy: true, setError })),
        );

      act(() => pick(result.current, zipFile()));
      await act(async () => {
        await result.current.submitImport(submitEvent());
      });

      expect(setError).toHaveBeenCalledWith("busy now");
      expect(importArchive).not.toHaveBeenCalled();
    });
  });

  test("keeps a non-zip file out of the picker", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { result } = renderHook(() => useArchiveImport(options()));

      act(() => pick(result.current, new File(["x"], "notes.txt")));

      expect(result.current.archiveSource).toBeUndefined();
    });
  });
});

describe("useArchiveImport run", () => {
  test("imports the chosen file in the chosen mode and reports success", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const onImported = vi.fn(),
        setSubmittingArchive = vi.fn(),
        onClearResult = vi.fn();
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
      const onImported = vi.fn(),
        { result } = renderHook(() => {
          const returnValue = useArchiveImport(
            options({
              onImported,
              requestConfirmation: vi.fn().mockResolvedValue(false),
            }),
          );
          return returnValue;
        });

      act(() => pick(result.current, zipFile()));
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
      const setError = vi.fn(),
        setSubmittingArchive = vi.fn();
      vi.mocked(importArchive).mockRejectedValue(
        new Error("Archive is corrupt."),
      );
      {
        const { result } = renderHook(() =>
          useArchiveImport(options({ setError, setSubmittingArchive })),
        );

        act(() => pick(result.current, zipFile()));
        await act(async () => {
          await result.current.submitImport(submitEvent());
        });
      }

      expect(setError).toHaveBeenCalledWith("Archive is corrupt.");
      expect(setSubmittingArchive).toHaveBeenLastCalledWith(false);
    });
  });
});

describe("useArchiveImport drop zone", () => {
  test("highlights while a drag is over the zone and stops on leave", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { result } = renderHook(() => useArchiveImport(options()));

      act(() => {
        result.current.dropHandlers.onDragEnter(
          dragEvent([]) as unknown as Parameters<
            typeof result.current.dropHandlers.onDragEnter
          >[0],
        );
      });

      expect(result.current.archiveDropActive).toBe(true);

      focusAndBlurZone(result);

      act(() => {
        result.current.dropHandlers.onDragOver({
          preventDefault: vi.fn(),
        } as unknown as Parameters<
          typeof result.current.dropHandlers.onDragOver
        >[0]);
      });

      expect(result.current.archiveDropActive).toBe(true);

      nestedDragLeave(result);

      act(() => {
        result.current.dropHandlers.onDragLeave(
          dragEvent([]) as unknown as Parameters<
            typeof result.current.dropHandlers.onDragLeave
          >[0],
        );
      });

      expect(result.current.archiveDropActive).toBe(false);
    });
  });

  test("takes the first archive in a drop and ignores other files", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { result } = renderHook(() => useArchiveImport(options())),
        archive = zipFile();

      act(() => {
        result.current.dropHandlers.onDrop(
          dragEvent([
            new File(["x"], "photo.png"),
            archive,
          ]) as unknown as Parameters<
            typeof result.current.dropHandlers.onDrop
          >[0],
        );
      });

      expect(result.current.archiveSource).toBe(archive);
      expect(result.current.archiveDropActive).toBe(false);
    });
  });

  test("ignores a drop while the server is busy", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { result } = renderHook(() =>
        useArchiveImport(options({ isBusy: true })),
      );

      act(() => {
        result.current.dropHandlers.onDrop(
          dragEvent([zipFile()]) as unknown as Parameters<
            typeof result.current.dropHandlers.onDrop
          >[0],
        );
      });

      expect(result.current.archiveSource).toBeUndefined();
    });
  });
});
