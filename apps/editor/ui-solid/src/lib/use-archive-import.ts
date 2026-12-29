/* oxlint-disable eslint/capitalized-comments, eslint/func-name-matching, eslint/max-lines, eslint/max-lines-per-function, eslint/max-statements, typescript/no-unsafe-type-assertion, typescript/prefer-readonly-parameter-types, typescript/strict-void-return -- Import controls own file selection, drag state, and the confirm-and-run import flow. */
import { type Accessor, createSignal } from "solid-js";
import type ApiTypes from "../types/api";
import type UiTypes from "../types/ui";
import apiModule from "./api";
import archiveFilesModule from "./archive-files";
import errorsModule from "./errors";
import tableViewStateModule from "./table-view-state";

interface UseArchiveImportOptions {
  readonly busyMessage: Accessor<string>;
  readonly isBusy: Accessor<boolean>;
  readonly onClearResult: () => void;
  readonly onImported: () => void;
  readonly requestConfirmation: (
    options: UiTypes.ConfirmationOptions,
  ) => Promise<boolean>;
  readonly setError: (message: string) => void;
  readonly setSubmittingArchive: (isSubmitting: boolean) => void;
  readonly submittingArchive: Accessor<boolean>;
}

interface ArchiveDropHandlers {
  readonly onBlur: () => void;
  readonly onDragEnter: (
    event: LockedDOMDragEvent<LockedHTMLDivElement>,
  ) => void;
  readonly onDragLeave: (
    event: LockedDOMDragEvent<LockedHTMLDivElement>,
  ) => void;
  readonly onDragOver: (
    event: LockedDOMDragEvent<LockedHTMLDivElement>,
  ) => void;
  readonly onDrop: (event: LockedDOMDragEvent<LockedHTMLDivElement>) => void;
  readonly onFocus: () => void;
}

interface ArchiveImportModel {
  readonly archiveDropActive: boolean;
  readonly archiveInputRef: { current?: LockedHTMLInputElement };
  readonly archiveSource: LockedFile | undefined;
  readonly archiveUploadProgress: ApiTypes.UploadProgressEvent | undefined;
  readonly clearArchive: () => void;
  readonly dropHandlers: ArchiveDropHandlers;
  readonly handlePickerChange: (event: LockedDOMInputElementEvent) => void;
  readonly importMode: string;
  readonly openFilePicker: () => void;
  readonly setImportMode: (mode: string) => void;
  readonly submitImport: (event: LockedDOMFormEvent) => Promise<void>;
  readonly submittingArchive: boolean;
}

const { isArchiveFile, getDroppedArchiveFile } = archiveFilesModule,
  { clearAllTableStates } = tableViewStateModule,
  { errorMessage } = errorsModule,
  { importArchive } = apiModule,
  archiveImportConfirmation = function archiveImportConfirmation(
    importMode: string,
  ): { readonly body: string; readonly title: string } {
    if (importMode === "replace") {
      return {
        body: "Collections, showcases, and pictures missing from the archive will be deleted. Continue?",
        title: "Importing an archive will replace ALL current data.",
      };
    }
    return {
      body: "Collections missing from the archive stay untouched. Continue?",
      title:
        "Importing an archive will replace collections that exist in the archive (by name).",
    };
  },
  useArchiveImport = function useArchiveImport(
    options: Readonly<UseArchiveImportOptions>,
  ): ArchiveImportModel {
    const [archiveDropActive, setArchiveDropActive] = createSignal(false),
      [archiveUploadProgress, setArchiveUploadProgress] = createSignal<
        ApiTypes.UploadProgressEvent | undefined
      >(),
      [archiveSource, setArchiveSource] = createSignal<
        LockedFile | undefined
      >(),
      [importMode, setImportMode] = createSignal("replace"),
      archiveInputReference: { current?: LockedHTMLInputElement } = {},
      chooseArchive = function chooseArchive(file?: LockedFile): void {
        setArchiveSource(file);
        options.onClearResult();
        options.setError("");
      },
      clearArchive = function clearArchive(): void {
        chooseArchive();
        if (archiveInputReference.current) {
          Reflect.set(archiveInputReference.current, "value", "");
        }
      },
      openFilePicker = function openFilePicker(): void {
        if (!options.isBusy()) {
          archiveInputReference.current?.click();
        }
      },
      handlePickerChange = function handlePickerChange(
        event: LockedDOMInputElementEvent,
      ): void {
        const file = event.currentTarget.files?.[0] ?? undefined;
        if (isArchiveFile(file)) {
          chooseArchive(file);
        }
      },
      startImport = function startImport(): void {
        options.setSubmittingArchive(true);
        setArchiveUploadProgress(undefined);
        options.setError("");
        options.onClearResult();
      },
      executeImport = async function executeImport(
        source: LockedFile,
      ): Promise<void> {
        try {
          await importArchive(source, setArchiveUploadProgress, importMode());
          // Import renumbers collections, so the saved per-collection table
          // structure no longer names the same collections. Drop it before the
          // reload picks the new ids up.
          clearAllTableStates();
          options.onImported();
        } catch (importError: unknown) {
          options.setError(errorMessage(importError));
        }
      },
      confirmAndRunImport = async function confirmAndRunImport(
        source: LockedFile,
      ): Promise<void> {
        const confirmation = archiveImportConfirmation(importMode()),
          confirmed = await options.requestConfirmation({
            body: confirmation.body,
            confirmLabel: "Import",
            title: confirmation.title,
          });
        if (!confirmed) {
          return;
        }
        startImport();
        await executeImport(source);
        options.setSubmittingArchive(false);
        setArchiveUploadProgress(undefined);
      },
      submitImport = async function submitImport(
        event: LockedDOMFormEvent,
      ): Promise<void> {
        event.preventDefault();
        const source = archiveSource();
        if (!source) {
          options.setError("Choose a .zip archive before importing.");
          return;
        }
        if (options.isBusy()) {
          options.setError(options.busyMessage());
          return;
        }
        await confirmAndRunImport(source);
      },
      setArchiveDropActiveFrom = function setArchiveDropActiveFrom(
        isActive: boolean,
      ): () => void {
        return (): void => {
          setArchiveDropActive(isActive);
        };
      },
      handleDragEnter = function handleDragEnter(
        event: LockedDOMDragEvent<LockedHTMLDivElement>,
      ): void {
        event.preventDefault();
        setArchiveDropActive(true);
      },
      handleDragLeave = function handleDragLeave(
        event: LockedDOMDragEvent<LockedHTMLDivElement>,
      ): void {
        // Moving between the zone's own children fires a leave; the pointer is
        // still inside, so the highlight stays.
        const related = event.relatedTarget;
        if (
          related instanceof Node &&
          event.currentTarget instanceof Node &&
          event.currentTarget.contains(related)
        ) {
          return;
        }
        setArchiveDropActive(false);
      },
      handleDrop = function handleDrop(
        event: LockedDOMDragEvent<LockedHTMLDivElement>,
      ): void {
        event.preventDefault();
        setArchiveDropActive(false);
        if (options.isBusy()) {
          return;
        }
        const droppedFile = getDroppedArchiveFile(
          event as unknown as Parameters<typeof getDroppedArchiveFile>[0],
        );
        if (droppedFile) {
          chooseArchive(droppedFile);
        }
      },
      dropHandlers: ArchiveDropHandlers = {
        onBlur: setArchiveDropActiveFrom(false),
        onDragEnter: handleDragEnter,
        onDragLeave: handleDragLeave,
        onDragOver: handleDragEnter,
        onDrop: handleDrop,
        onFocus: setArchiveDropActiveFrom(true),
      };

    return {
      get archiveDropActive(): boolean {
        return archiveDropActive();
      },
      archiveInputRef: archiveInputReference,
      get archiveSource(): LockedFile | undefined {
        return archiveSource();
      },
      get archiveUploadProgress(): ApiTypes.UploadProgressEvent | undefined {
        return archiveUploadProgress();
      },
      clearArchive,
      dropHandlers,
      handlePickerChange,
      get importMode(): string {
        return importMode();
      },
      openFilePicker,
      setImportMode,
      submitImport,
      get submittingArchive(): boolean {
        return options.submittingArchive();
      },
    };
  };

export default useArchiveImport;
