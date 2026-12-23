import { act, renderHook } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import apiModule from "../../src/lib/api";
import domTypeGuards from "../../src/lib/dom-guards";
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
    overrides: Readonly<Partial<Parameters<typeof useArchiveImport>[0]>> = {},
  ): Parameters<typeof useArchiveImport>[0] {
    return {
      busyMessage: "busy now",
      isBusy: false,
      onClearResult: vi.fn((): void => {}),
      onImported: vi.fn((): void => {}),
      requestConfirmation: vi.fn().mockResolvedValue(true),
      setError: vi.fn((_message: string): void => {}),
      setSubmittingArchive: vi.fn((_isSubmitting: boolean): void => {}),
      submittingArchive: false,
      ...overrides,
    };
  },
  isPickerEvent = function isPickerEvent(
    value: unknown,
  ): value is LockedReactFormEvent<LockedHTMLInputElement> {
    return (
      value !== null &&
      value !== undefined &&
      typeof value === "object" &&
      "currentTarget" in value
    );
  },
  pick = function pick(
    transfer: ReturnType<typeof useArchiveImport>,
    file: LockedFile,
  ): void {
    const event = { currentTarget: { files: [file] } };
    if (!isPickerEvent(event)) {
      throw new TypeError("Expected a picker event");
    }
    transfer.handlePickerChange(event);
  },
  isSubmitEvent = function isSubmitEvent(
    value: unknown,
  ): value is LockedReactFormEvent<LockedHTMLFormElement> {
    return (
      value !== null &&
      value !== undefined &&
      typeof value === "object" &&
      "preventDefault" in value &&
      typeof value.preventDefault === "function"
    );
  },
  submitEvent =
    function submitEvent(): LockedReactFormEvent<LockedHTMLFormElement> {
      const event = { preventDefault: vi.fn() };
      if (!isSubmitEvent(event)) {
        throw new TypeError("Expected a submit event");
      }
      return event;
    },
  pickerIdleCycle = function pickerIdleCycle(
    input: LockedHTMLInputElement,
    click: ReturnType<typeof vi.spyOn>,
  ): void {
    const idle = renderHook(() => useArchiveImport(options()));
    Reflect.set(
      idle.result.current.archiveInputRef,
      "current",
      domTypeGuards.requireHTMLInputElement(input),
    );
    act(() => {
      idle.result.current.openFilePicker();
    });

    expect(click).toHaveBeenCalled();

    Reflect.set(input, "value", "chosen.zip");
    act(() => {
      idle.result.current.clearArchive();
    });

    expect(idle.result.current.archiveSource).toBeUndefined();
  },
  chooseZipAndSubmit = async function chooseZipAndSubmit(
    result: { readonly current: ReturnType<typeof useArchiveImport> },
    importMode?: string,
  ): Promise<File> {
    const file = zipFile();

    act(() => {
      pick(result.current, file);
      if (importMode !== undefined && importMode !== "") {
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
  isDragEvent = function isDragEvent(
    value: unknown,
  ): value is LockedReactDragEvent<LockedHTMLDivElement> {
    return (
      value !== null &&
      value !== undefined &&
      typeof value === "object" &&
      "currentTarget" in value &&
      "dataTransfer" in value &&
      "preventDefault" in value
    );
  },
  dragEvent = function dragEvent(
    files: readonly LockedFile[],
  ): LockedReactDragEvent<LockedHTMLDivElement> {
    const event = {
      currentTarget: { contains: vi.fn(() => false) },
      dataTransfer: { files },
      preventDefault: vi.fn(),
      relatedTarget: undefined,
    };
    if (!isDragEvent(event)) {
      throw new TypeError("Expected a drag event");
    }
    return event;
  },
  focusAndBlurZone = function focusAndBlurZone(result: {
    readonly current: ReturnType<typeof useArchiveImport>;
  }): void {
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
    readonly current: ReturnType<typeof useArchiveImport>;
  }): void {
    const container = document.createElement("div"),
      child = document.createElement("span");
    container.append(child);
    act(() => {
      result.current.dropHandlers.onDragLeave({
        ...dragEvent([]),
        currentTarget: container,
        relatedTarget: child,
      });
    });

    expect(result.current.archiveDropActive).toBe(true);
  };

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

describe("useArchiveImport drop zone", () => {
  test("highlights while a drag is over the zone and stops on leave", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const { result } = renderHook(() => useArchiveImport(options()));

      act(() => {
        result.current.dropHandlers.onDragEnter(dragEvent([]));
      });

      expect(result.current.archiveDropActive).toBe(true);

      focusAndBlurZone(result);

      act(() => {
        result.current.dropHandlers.onDragOver(dragEvent([]));
      });

      expect(result.current.archiveDropActive).toBe(true);

      nestedDragLeave(result);

      act(() => {
        result.current.dropHandlers.onDragLeave(dragEvent([]));
      });

      expect(result.current.archiveDropActive).toBe(false);
    });
  });

  test("takes the first archive in a drop and ignores other files", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const { result } = renderHook(() => useArchiveImport(options())),
        archive = zipFile();

      act(() => {
        result.current.dropHandlers.onDrop(
          dragEvent([new File(["x"], "photo.png"), archive]),
        );
      });

      expect(result.current.archiveSource).toBe(archive);
      expect(result.current.archiveDropActive).toBe(false);
    });
  });

  test("ignores a drop while the server is busy", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const { result } = renderHook(() =>
        useArchiveImport(options({ isBusy: true })),
      );

      act(() => {
        result.current.dropHandlers.onDrop(dragEvent([zipFile()]));
      });

      expect(result.current.archiveSource).toBeUndefined();
    });
  });
});
