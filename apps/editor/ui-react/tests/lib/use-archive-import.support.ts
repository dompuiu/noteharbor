import { act, renderHook } from "@testing-library/react";
import { expect, vi } from "vitest";
import apiModule from "../../src/lib/api";
import domTypeGuards from "../../src/lib/dom-guards";
import notesTableStateModule from "../../src/lib/notes-table-state";
import useArchiveImport from "../../src/lib/use-archive-import";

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
  setupIdlePicker = function setupIdlePicker(input: LockedHTMLInputElement): {
    readonly current: ReturnType<typeof useArchiveImport>;
  } {
    const idle = renderHook(() => useArchiveImport(options()));
    Reflect.set(
      idle.result.current.archiveInputRef,
      "current",
      domTypeGuards.requireHTMLInputElement(input),
    );
    return idle.result;
  },
  pickerIdleCycle = function pickerIdleCycle(
    input: LockedHTMLInputElement,
    click: ReturnType<typeof vi.spyOn>,
  ): void {
    const idle = setupIdlePicker(input);

    act(() => {
      idle.current.openFilePicker();
    });

    expect(click).toHaveBeenCalled();

    Reflect.set(input, "value", "chosen.zip");
    act(() => {
      idle.current.clearArchive();
    });

    expect(idle.current.archiveSource).toBeUndefined();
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
  },
  useArchiveImportSupport = {
    chooseZipAndSubmit,
    clearAllTableStates,
    dragEvent,
    focusAndBlurZone,
    importArchive,
    nestedDragLeave,
    options,
    pick,
    pickerIdleCycle,
    setupTest,
    submitEvent,
    zipFile,
  };

export default useArchiveImportSupport;
