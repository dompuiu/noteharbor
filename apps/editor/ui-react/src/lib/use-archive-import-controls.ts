"use no memo";

import { type Dispatch, type SetStateAction, useRef, useState } from "react";
import type ApiTypes from "../types/api";
import type UiTypes from "../types/ui";
import archiveFilesModule from "./archive-files";
import archiveImportDropModule from "./use-archive-import-drop";
import archiveImportRunModule from "./use-archive-import-run";

interface UseArchiveImportOptions {
  readonly busyMessage: string;
  readonly isBusy: boolean;
  readonly onClearResult: () => void;
  readonly onImported: () => void;
  readonly requestConfirmation: (
    options: UiTypes.ConfirmationOptions,
  ) => Promise<boolean>;
  readonly setError: (message: string) => void;
  readonly setSubmittingArchive: (isSubmitting: boolean) => void;
  readonly submittingArchive: boolean;
}

interface ArchiveImportResult {
  readonly archiveDropActive: boolean;
  readonly archiveInputRef: LockedReferenceObject<LockedHTMLInputElement | null>;
  readonly archiveSource: LockedFile | undefined;
  readonly archiveUploadProgress: ApiTypes.UploadProgressEvent | undefined;
  readonly clearArchive: () => void;
  readonly dropHandlers: ReturnType<
    typeof archiveImportDropModule.useArchiveDropControls
  >["dropHandlers"];
  readonly handlePickerChange: (
    event: LockedReactFormEvent<LockedHTMLInputElement>,
  ) => void;
  readonly importMode: string;
  readonly openFilePicker: () => void;
  readonly setImportMode: Dispatch<SetStateAction<string>>;
  readonly submitImport: (
    event: LockedReactFormEvent<LockedHTMLFormElement>,
  ) => Promise<void>;
  readonly submittingArchive: boolean;
}

interface ArchiveSelection {
  readonly archiveInputReference: LockedReferenceObject<LockedHTMLInputElement | null>;
  readonly archiveSource: LockedFile | undefined;
  readonly importMode: string;
  readonly setArchiveSource: (file: LockedFile | undefined) => void;
  readonly setImportMode: Dispatch<SetStateAction<string>>;
}

interface ArchiveSelectionControls extends ArchiveSelection {
  readonly chooseArchive: (file?: LockedFile) => void;
  readonly clearArchive: () => void;
  readonly handlePickerChange: (
    event: LockedReactFormEvent<LockedHTMLInputElement>,
  ) => void;
  readonly openFilePicker: () => void;
}

interface ArchiveSubmitContext {
  readonly archiveDropState: ReturnType<
    typeof archiveImportDropModule.useArchiveDropControls
  >;
  readonly archiveSource: LockedFile | undefined;
  readonly busyMessage: string;
  readonly importMode: string;
  readonly isBusy: boolean;
  readonly onClearResult: () => void;
  readonly onImported: () => void;
  readonly requestConfirmation: (
    options: UiTypes.ConfirmationOptions,
  ) => Promise<boolean>;
  readonly setError: (message: string) => void;
  readonly setSubmittingArchive: (isSubmitting: boolean) => void;
}

interface ArchiveResultParts {
  readonly dropControls: ReturnType<
    typeof archiveImportDropModule.useArchiveDropControls
  >;
  readonly selection: ArchiveSelectionControls;
  readonly submitImport: (
    event: LockedReactFormEvent<LockedHTMLFormElement>,
  ) => Promise<void>;
}

const { isArchiveFile } = archiveFilesModule,
  { useArchiveDropControls } = archiveImportDropModule,
  { createArchiveSubmitHandler } = archiveImportRunModule,
  useArchiveSelection = function useArchiveSelection(): ArchiveSelection {
    const archiveInputReference = useRef<LockedHTMLInputElement | null>(null),
      [archiveSource, setArchiveSource] = useState<LockedFile | undefined>(),
      [importMode, setImportMode] = useState("replace");
    return {
      archiveInputReference,
      archiveSource,
      importMode,
      setArchiveSource,
      setImportMode,
    };
  },
  createArchiveChooser = function createArchiveChooser(
    selection: ArchiveSelection,
    options: UseArchiveImportOptions,
  ): (file?: LockedFile) => void {
    return function chooseArchive(file?: LockedFile): void {
      selection.setArchiveSource(file);
      options.onClearResult();
      options.setError("");
    };
  },
  createClearArchive = function createClearArchive(
    archiveInputReference: LockedReferenceObject<LockedHTMLInputElement | null>,
    chooseArchive: (file?: LockedFile) => void,
  ): () => void {
    return function clearArchive(): void {
      chooseArchive();
      if (archiveInputReference.current) {
        Reflect.set(archiveInputReference.current, "value", "");
      }
    };
  },
  createOpenFilePicker = function createOpenFilePicker(
    isBusy: boolean,
    archiveInputReference: LockedReferenceObject<LockedHTMLInputElement | null>,
  ): () => void {
    return function openFilePicker(): void {
      if (!isBusy) {
        archiveInputReference.current?.click();
      }
    };
  },
  handleArchivePickerChange = function handleArchivePickerChange(
    event: LockedReactFormEvent<LockedHTMLInputElement>,
    chooseArchive: (file?: LockedFile) => void,
  ): void {
    const file = event.currentTarget.files?.[0] ?? undefined;
    if (isArchiveFile(file)) {
      chooseArchive(file);
    }
  },
  createPickerChangeHandler = function createPickerChangeHandler(
    chooseArchive: (file?: LockedFile) => void,
  ): (event: LockedReactFormEvent<LockedHTMLInputElement>) => void {
    return function handlePickerChange(
      event: LockedReactFormEvent<LockedHTMLInputElement>,
    ): void {
      handleArchivePickerChange(event, chooseArchive);
    };
  },
  useArchiveSelectionControls = function useArchiveSelectionControls(
    options: UseArchiveImportOptions,
  ): ArchiveSelectionControls {
    const selection = useArchiveSelection(),
      chooseArchive = createArchiveChooser(selection, options);
    return {
      ...selection,
      chooseArchive,
      clearArchive: createClearArchive(
        selection.archiveInputReference,
        chooseArchive,
      ),
      handlePickerChange: createPickerChangeHandler(chooseArchive),
      openFilePicker: createOpenFilePicker(
        options.isBusy,
        selection.archiveInputReference,
      ),
    };
  },
  createSubmitContext = function createSubmitContext(
    options: UseArchiveImportOptions,
    selection: ArchiveSelectionControls,
    dropControls: ArchiveSubmitContext["archiveDropState"],
  ): ArchiveSubmitContext {
    return {
      archiveDropState: dropControls,
      archiveSource: selection.archiveSource,
      busyMessage: options.busyMessage,
      importMode: selection.importMode,
      isBusy: options.isBusy,
      onClearResult: options.onClearResult,
      onImported: options.onImported,
      requestConfirmation: options.requestConfirmation,
      setError: options.setError,
      setSubmittingArchive: options.setSubmittingArchive,
    };
  },
  createArchiveImportResult = function createArchiveImportResult(
    options: UseArchiveImportOptions,
    parts: ArchiveResultParts,
  ): ArchiveImportResult {
    return {
      archiveDropActive: parts.dropControls.archiveDropActive,
      archiveInputRef: parts.selection.archiveInputReference,
      archiveSource: parts.selection.archiveSource,
      archiveUploadProgress: parts.dropControls.archiveUploadProgress,
      clearArchive: parts.selection.clearArchive,
      dropHandlers: parts.dropControls.dropHandlers,
      handlePickerChange: parts.selection.handlePickerChange,
      importMode: parts.selection.importMode,
      openFilePicker: parts.selection.openFilePicker,
      setImportMode: parts.selection.setImportMode,
      submitImport: parts.submitImport,
      submittingArchive: options.submittingArchive,
    };
  },
  useArchiveImport = function useArchiveImport(
    options: UseArchiveImportOptions,
  ): ArchiveImportResult {
    const selection = useArchiveSelectionControls(options),
      dropControls = useArchiveDropControls(options, selection),
      submitImport = createArchiveSubmitHandler(
        createSubmitContext(options, selection, dropControls),
      );
    return createArchiveImportResult(options, {
      dropControls,
      selection,
      submitImport,
    });
  },
  archiveImportControlsModule = {
    useArchiveImport,
  };

export default archiveImportControlsModule;
