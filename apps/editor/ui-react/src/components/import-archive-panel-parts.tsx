"use no memo";

import type ImportArchivePanelTypes from "./import-archive-panel-types";
import type { JSX } from "react";
import archiveFilesModule from "../lib/archive-files";
import archiveGlyphsModule from "./archive-glyphs";
import importModeFieldModule from "./import-mode-field";

type ImportActionsTransfer = ImportArchivePanelTypes["importActionsTransfer"];
type ImportDropzoneTransfer = ImportArchivePanelTypes["importDropzoneTransfer"];

interface ImportDropzoneProperties {
  readonly transfer: ImportDropzoneTransfer;
}

interface ImportDropzoneDivProperties {
  readonly onBlur: () => void;
  readonly onClick: () => void;
  readonly onDragEnter: (
    event: LockedReactDragEvent<LockedHTMLDivElement>,
  ) => void;
  readonly onDragLeave: (
    event: LockedReactDragEvent<LockedHTMLDivElement>,
  ) => void;
  readonly onDragOver: (
    event: LockedReactDragEvent<LockedHTMLDivElement>,
  ) => void;
  readonly onDrop: (event: LockedReactDragEvent<LockedHTMLDivElement>) => void;
  readonly onFocus: () => void;
  readonly onKeyDown: (
    event: LockedReactKeyboardEvent<LockedHTMLDivElement>,
  ) => void;
  readonly role: "button";
  readonly tabIndex: number;
}

interface ImportActionsProperties {
  readonly busy: boolean;
  readonly transfer: ImportActionsTransfer;
}

interface ImportActionsButtonProperties {
  readonly busy: boolean;
  readonly onAction: () => void;
}

interface ImportArchiveInputProperties {
  readonly onPickerChange: ImportActionsTransfer["handlePickerChange"];
  readonly reference: LockedReferenceObject<LockedHTMLInputElement | null>;
}

// The import card: the mode choice, the drop zone and the archive picker.
// `busy` is the server's own operation state, which freezes every control;
// The panel's own `submittingArchive` freezes the same controls during the
// Upload.
const { ArchiveGlyph, ImportGlyph } = archiveGlyphsModule,
  { ImportModeField } = importModeFieldModule,
  { formatFileSize } = archiveFilesModule,
  resolveDropzoneClassName = function resolveDropzoneClassName(
    isArchiveDropActive: boolean,
    archiveSource: LockedFile | undefined,
  ): string {
    let elementClass = "";
    if (isArchiveDropActive) {
      elementClass += " image-dropzone--active";
    }
    if (archiveSource !== undefined) {
      elementClass += " import-dropzone--filled";
    }
    return elementClass;
  },
  resolveDropzoneHelp = function resolveDropzoneHelp(
    archiveSource: LockedFile | undefined,
    archiveSize: string,
  ): string {
    if (archiveSource === undefined) {
      return "or choose a file from your computer";
    }
    if (archiveSize.length > 0) {
      return `${archiveSize} · ready to import`;
    }
    return "ready to import";
  },
  resolveDropzoneFileName = function resolveDropzoneFileName(
    fileName: string | undefined,
  ): string {
    if (fileName !== undefined && fileName.length > 0) {
      return fileName;
    }
    return "Drop a .zip archive here";
  },
  isDragEvent = function isDragEvent(
    value: unknown,
  ): value is LockedReactDragEvent<LockedHTMLDivElement> {
    return (
      value !== null &&
      value !== undefined &&
      typeof value === "object" &&
      "dataTransfer" in value &&
      "preventDefault" in value
    );
  },
  toDragHandler = function toDragHandler(
    handler: (event: LockedReactDragEvent<LockedHTMLDivElement>) => void,
  ): (event: unknown) => void {
    return function handleDragEvent(event: unknown): void {
      if (isDragEvent(event)) {
        handler(event);
      }
    };
  },
  createDropzoneKeyDownHandler = function createDropzoneKeyDownHandler(
    openFilePicker: () => void,
  ): (event: LockedReactKeyboardEvent<LockedHTMLDivElement>) => void {
    return function handleDropzoneKeyDown(
      event: LockedReactKeyboardEvent<LockedHTMLDivElement>,
    ): void {
      if (!(event.key === "Enter" || event.key === " ")) {
        return;
      }
      event.preventDefault();
      openFilePicker();
    };
  },
  ImportDropzoneContent = function ImportDropzoneContent({
    fileName,
    help,
  }: {
    readonly fileName: string | undefined;
    readonly help: string;
  }): JSX.Element {
    return (
      <div className="import-dropzone-content">
        <span className="import-dropzone-glyph" aria-hidden="true">
          <ArchiveGlyph />
        </span>
        <strong>{resolveDropzoneFileName(fileName)}</strong>
        <p className="import-dropzone-help">{help}</p>
      </div>
    );
  },
  ImportCardHeader = function ImportCardHeader(): JSX.Element {
    return (
      <div className="import-card-head">
        <span className="import-card-glyph" aria-hidden="true">
          <ImportGlyph />
        </span>
        <div className="import-card-copy">
          <p className="eyebrow">Bring data in</p>
          <h2>Import an archive</h2>
          <p>Restore a backup or move a catalog between machines.</p>
        </div>
      </div>
    );
  },
  dropzoneClassNameFor = function dropzoneClassNameFor(
    transfer: ImportDropzoneTransfer,
  ): string {
    return `image-dropzone import-dropzone${resolveDropzoneClassName(
      transfer.archiveDropActive,
      transfer.archiveSource,
    )}`;
  },
  buildImportDropzoneProperties = function buildImportDropzoneProperties(
    transfer: ImportDropzoneTransfer,
  ): ImportDropzoneDivProperties {
    const { dropHandlers, openFilePicker } = transfer;
    return {
      onBlur: dropHandlers.onBlur,
      onClick: openFilePicker,
      onDragEnter: toDragHandler(dropHandlers.onDragEnter),
      onDragLeave: toDragHandler(dropHandlers.onDragLeave),
      onDragOver: toDragHandler(dropHandlers.onDragOver),
      onDrop: toDragHandler(dropHandlers.onDrop),
      onFocus: dropHandlers.onFocus,
      onKeyDown: createDropzoneKeyDownHandler(openFilePicker),
      role: "button",
      tabIndex: 0,
    };
  },
  ImportDropzone = function ImportDropzone(
    properties: ImportDropzoneProperties,
  ): JSX.Element {
    const { archiveSource } = properties.transfer;
    return (
      <div
        className={dropzoneClassNameFor(properties.transfer)}
        {...buildImportDropzoneProperties(properties.transfer)}
      >
        <ImportDropzoneContent
          fileName={archiveSource?.name}
          help={resolveDropzoneHelp(
            archiveSource,
            formatFileSize(archiveSource?.size),
          )}
        />
      </div>
    );
  },
  ImportChooseArchiveButton = function ImportChooseArchiveButton(
    properties: ImportActionsButtonProperties,
  ): JSX.Element {
    return (
      <button
        className="button"
        disabled={properties.busy}
        onClick={properties.onAction}
        type="button"
      >
        Choose archive
      </button>
    );
  },
  ImportClearArchiveButton = function ImportClearArchiveButton(
    properties: ImportActionsButtonProperties,
  ): JSX.Element {
    return (
      <button
        className="import-clear"
        disabled={properties.busy}
        onClick={properties.onAction}
        type="button"
      >
        Clear file
      </button>
    );
  },
  createArchiveInputReferenceSetter =
    function createArchiveInputReferenceSetter(
      reference: LockedReferenceObject<LockedHTMLInputElement | null>,
    ): (element: LockedHTMLInputElement | null) => void {
      return function setArchiveInput(
        element: LockedHTMLInputElement | null,
      ): void {
        Reflect.set(reference, "current", element);
      };
    },
  ImportArchiveInput = function ImportArchiveInput(
    properties: ImportArchiveInputProperties,
  ): JSX.Element {
    return (
      <input
        accept=".zip,application/zip"
        className="image-slot-input"
        onChange={properties.onPickerChange}
        ref={createArchiveInputReferenceSetter(properties.reference)}
        type="file"
      />
    );
  },
  buildChooseArchiveProperties = function buildChooseArchiveProperties(
    properties: ImportActionsProperties,
  ): ImportActionsButtonProperties {
    return {
      busy: properties.busy,
      onAction: properties.transfer.openFilePicker,
    };
  },
  buildClearArchiveProperties = function buildClearArchiveProperties(
    properties: ImportActionsProperties,
  ): ImportActionsButtonProperties {
    return {
      busy: properties.busy || !properties.transfer.archiveSource,
      onAction: properties.transfer.clearArchive,
    };
  },
  ImportActions = function ImportActions(
    properties: ImportActionsProperties,
  ): JSX.Element {
    const { archiveInputRef, handlePickerChange } = properties.transfer;
    return (
      <div className="import-actions">
        <ImportChooseArchiveButton
          {...buildChooseArchiveProperties(properties)}
        />
        <ImportClearArchiveButton
          {...buildClearArchiveProperties(properties)}
        />
        <ImportArchiveInput
          onPickerChange={handlePickerChange}
          reference={archiveInputRef}
        />
      </div>
    );
  },
  importArchivePanelPartsModule = {
    ImportActions,
    ImportCardHeader,
    ImportDropzone,
    ImportModeField,
  };

export default importArchivePanelPartsModule;
