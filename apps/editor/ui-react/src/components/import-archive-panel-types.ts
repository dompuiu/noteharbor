import type useArchiveImport from "../lib/use-archive-import";

type ArchiveImportController = ReturnType<typeof useArchiveImport>;

interface ImportDropzoneTransfer {
  readonly archiveDropActive: boolean;
  readonly archiveSource: LockedFile | undefined;
  readonly dropHandlers: {
    readonly onBlur: () => void;
    readonly onDragEnter: (
      event: LockedReactDragEvent<LockedHTMLDivElement>,
    ) => void;
    readonly onDragLeave: (
      event: LockedReactDragEvent<LockedHTMLDivElement>,
    ) => void;
    readonly onDragOver: (
      event: LockedReactDragEvent<LockedHTMLDivElement>,
    ) => void;
    readonly onDrop: (
      event: LockedReactDragEvent<LockedHTMLDivElement>,
    ) => void;
    readonly onFocus: () => void;
  };
  readonly openFilePicker: () => void;
}

interface ImportActionsTransfer {
  readonly archiveInputRef: LockedReferenceObject<LockedHTMLInputElement | null>;
  readonly archiveSource: LockedFile | undefined;
  readonly clearArchive: () => void;
  readonly handlePickerChange: (
    event: LockedReactFormEvent<LockedHTMLInputElement>,
  ) => void;
  readonly openFilePicker: () => void;
}

interface ImportPanelTransfer
  extends ImportDropzoneTransfer, ImportActionsTransfer {
  readonly importMode: string;
  readonly setImportMode: ArchiveImportController["setImportMode"];
  readonly submitImport: ArchiveImportController["submitImport"];
  readonly submittingArchive: boolean;
}

interface ImportArchivePanelProperties {
  readonly busy: boolean;
  readonly transfer: ImportPanelTransfer;
}

export default interface ImportArchivePanelTypes {
  readonly importActionsTransfer: ImportActionsTransfer;
  readonly importArchivePanelProperties: ImportArchivePanelProperties;
  readonly importDropzoneTransfer: ImportDropzoneTransfer;
  readonly importPanelTransfer: ImportPanelTransfer;
}
