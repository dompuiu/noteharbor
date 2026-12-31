/* oxlint-disable eslint/max-lines, eslint/max-lines-per-function, eslint/max-statements, eslint/no-unused-vars, eslint/sort-imports, typescript/prefer-readonly-parameter-types, unicorn/consistent-function-scoping -- Import screen panels keep the markup, keyboard, and drag contract together. */
import { For, Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import type DomainTypes from "../types/domain";
import archiveFilesModule from "../lib/archive-files";
import type useArchiveExport from "../lib/use-archive-export";
import type useArchiveImport from "../lib/use-archive-import";
import archiveGlyphsModule from "./archive-glyphs";

type ExportModel = ReturnType<typeof useArchiveExport>;
type ImportModel = ReturnType<typeof useArchiveImport>;

interface ImportPanelTransfer {
  readonly archiveDropActive: boolean;
  readonly archiveInputRef: { current?: LockedHTMLInputElement };
  readonly archiveSource: LockedFile | undefined;
  readonly clearArchive: () => void;
  readonly dropHandlers: {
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
  };
  readonly handlePickerChange: (event: LockedDOMInputElementEvent) => void;
  readonly importMode: string;
  readonly openFilePicker: () => void;
  readonly setImportMode: (mode: string) => void;
  readonly submitImport: (event: LockedDOMFormEvent) => Promise<void>;
  readonly submittingArchive: boolean;
}

interface ImportArchivePanelProperties {
  readonly busy: boolean;
  readonly transfer: ImportPanelTransfer;
}

interface ExportArchivePanelProperties {
  readonly busy: boolean;
  readonly collections: readonly DomainTypes.Collection[];
  readonly showcases: readonly DomainTypes.Showcase[];
  readonly transfer: ExportModel;
}

interface ExportSelectionListProperties {
  readonly disabled: boolean;
  readonly emptyText: string;
  readonly help?: string;
  readonly items: readonly {
    readonly id: number | string;
    readonly name: string;
  }[];
  readonly label: string;
  readonly onToggle: (id: number, isChecked: boolean) => void;
  readonly selectedIds: readonly number[];
}

const { ArchiveGlyph, ExportGlyph, ImportGlyph } = archiveGlyphsModule,
  { formatFileSize } = archiveFilesModule,
  // The import card: the mode choice, the drop zone and the archive picker.
  resolveDropzoneHelpSolid = function resolveDropzoneHelpSolid(
    archiveSourceSolid: LockedFile | undefined,
    archiveSizeSolid: string,
  ): string {
    if (archiveSourceSolid === undefined) {
      return "or choose a file from your computer";
    }
    if (archiveSizeSolid.length > 0) {
      return `${archiveSizeSolid} · ready to import`;
    }
    return "ready to import";
  },
  resolveDropzoneFileNameSolid = function resolveDropzoneFileNameSolid(
    fileNameSolid: string | undefined,
  ): string {
    if (fileNameSolid !== undefined && fileNameSolid.length > 0) {
      return fileNameSolid;
    }
    return "Drop a .zip archive here";
  },
  ImportModeOptionSolid = function ImportModeOptionSolid(propertiesSolid: {
    readonly checked: boolean;
    readonly description: string;
    readonly disabled: boolean;
    readonly label: string;
    readonly onChange: () => void;
    readonly value: string;
  }): JSX.Element {
    return (
      <label
        class="import-mode-option"
        for={`import-mode-${propertiesSolid.value}`}
      >
        <input
          aria-label={propertiesSolid.label}
          checked={propertiesSolid.checked}
          disabled={propertiesSolid.disabled}
          id={`import-mode-${propertiesSolid.value}`}
          name="import-mode"
          onChange={(): void => {
            propertiesSolid.onChange();
          }}
          type="radio"
          value={propertiesSolid.value}
        />
        <span class="import-mode-copy">
          <strong>{propertiesSolid.label}</strong>
          <span>{propertiesSolid.description}</span>
        </span>
      </label>
    );
  },
  ImportModeFieldSolid = function ImportModeFieldSolid(propertiesSolid: {
    readonly frozen: boolean;
    readonly importMode: string;
    readonly setImportMode: (mode: string) => void;
  }): JSX.Element {
    return (
      <div class="field-block">
        <span>How to apply it</span>
        <div
          aria-label="Import mode"
          class="import-mode-grid"
          role="radiogroup"
        >
          <ImportModeOptionSolid
            checked={propertiesSolid.importMode === "replace"}
            description="The archive becomes the catalog. Whatever it does not contain is deleted."
            disabled={propertiesSolid.frozen}
            label="Replace everything"
            onChange={(): void => {
              propertiesSolid.setImportMode("replace");
            }}
            value="replace"
          />
          <ImportModeOptionSolid
            checked={propertiesSolid.importMode === "merge"}
            description="Collections named in the archive are rebuilt; everything else stays as it is."
            disabled={propertiesSolid.frozen}
            label="Merge by name"
            onChange={(): void => {
              propertiesSolid.setImportMode("merge");
            }}
            value="merge"
          />
        </div>
      </div>
    );
  },
  ImportDropzoneSolid = function ImportDropzoneSolid(propertiesSolid: {
    readonly transfer: ImportPanelTransfer;
  }): JSX.Element {
    const transferSolid = (): ImportPanelTransfer => propertiesSolid.transfer,
      handleKeyDownSolid = function handleKeyDownSolid(
        eventSolid: LockedDOMKeyboardEvent,
      ): void {
        if (!(eventSolid.key === "Enter" || eventSolid.key === " ")) {
          return;
        }
        eventSolid.preventDefault();
        transferSolid().openFilePicker();
      },
      handleDragSolid = function handleDragSolid(
        handlerSolid: (event: LockedDOMDragEvent<LockedHTMLDivElement>) => void,
      ): (event: LockedDOMDragEvent<LockedHTMLDivElement>) => void {
        return function handleDragEventSolid(eventSolid): void {
          handlerSolid(eventSolid);
        };
      };
    return (
      <div
        class={[
          "image-dropzone import-dropzone",
          {
            "image-dropzone--active": transferSolid().archiveDropActive,
            "import-dropzone--filled":
              transferSolid().archiveSource !== undefined,
          },
        ]}
        onBlur={transferSolid().dropHandlers.onBlur}
        onClick={transferSolid().openFilePicker}
        onDragEnter={handleDragSolid(transferSolid().dropHandlers.onDragEnter)}
        onDragLeave={handleDragSolid(transferSolid().dropHandlers.onDragLeave)}
        onDragOver={handleDragSolid(transferSolid().dropHandlers.onDragOver)}
        onDrop={handleDragSolid(transferSolid().dropHandlers.onDrop)}
        onFocus={transferSolid().dropHandlers.onFocus}
        onKeyDown={handleKeyDownSolid}
        role="button"
        tabindex={0}
      >
        <div class="import-dropzone-content">
          <span class="import-dropzone-glyph" aria-hidden="true">
            <ArchiveGlyph />
          </span>
          <strong>
            {resolveDropzoneFileNameSolid(transferSolid().archiveSource?.name)}
          </strong>
          <p class="import-dropzone-help">
            {resolveDropzoneHelpSolid(
              transferSolid().archiveSource,
              formatFileSize(transferSolid().archiveSource?.size),
            )}
          </p>
        </div>
      </div>
    );
  },
  ImportActionsSolid = function ImportActionsSolid(propertiesSolid: {
    readonly busy: boolean;
    readonly transfer: ImportPanelTransfer;
  }): JSX.Element {
    const transferSolid = (): ImportPanelTransfer => propertiesSolid.transfer;
    return (
      <div class="import-actions">
        <button
          class="button"
          disabled={propertiesSolid.busy}
          onClick={transferSolid().openFilePicker}
          type="button"
        >
          Choose archive
        </button>
        <button
          class="import-clear"
          disabled={propertiesSolid.busy || !transferSolid().archiveSource}
          onClick={transferSolid().clearArchive}
          type="button"
        >
          Clear file
        </button>
        <input
          accept=".zip,application/zip"
          class="image-slot-input"
          onChange={(eventSolid): void => {
            transferSolid().handlePickerChange(eventSolid);
          }}
          ref={(elementSolid: LockedHTMLInputElement | null): void => {
            transferSolid().archiveInputRef.current = elementSolid ?? undefined;
          }}
          type="file"
        />
      </div>
    );
  },
  ImportArchivePanelSolid = function ImportArchivePanelSolid(
    propertiesSolid: ImportArchivePanelProperties,
  ): JSX.Element {
    const transferSolid = (): ImportPanelTransfer => propertiesSolid.transfer,
      isFrozenSolid = (): boolean =>
        propertiesSolid.busy || transferSolid().submittingArchive;
    return (
      <form
        class="import-card"
        onSubmit={(eventSolid): void => {
          void transferSolid().submitImport(eventSolid);
        }}
      >
        <div class="import-card-head">
          <span class="import-card-glyph" aria-hidden="true">
            <ImportGlyph />
          </span>
          <div class="import-card-copy">
            <p class="eyebrow">Bring data in</p>
            <h2>Import an archive</h2>
            <p>Restore a backup or move a catalog between machines.</p>
          </div>
        </div>
        <ImportModeFieldSolid
          frozen={isFrozenSolid()}
          importMode={transferSolid().importMode}
          setImportMode={transferSolid().setImportMode}
        />
        <div class="field-block">
          <span>Archive file</span>
          <ImportDropzoneSolid transfer={transferSolid()} />
          <ImportActionsSolid
            busy={propertiesSolid.busy}
            transfer={transferSolid()}
          />
        </div>
        <div class="import-card-footer">
          <p class="import-footnote">
            If the import fails, nothing changes. The archive is checked before
            it is applied.
          </p>
          <button
            class="button button-primary"
            disabled={
              transferSolid().submittingArchive ||
              propertiesSolid.busy ||
              !transferSolid().archiveSource
            }
            type="submit"
          >
            Import archive
          </button>
        </div>
      </form>
    );
  },
  ExportSelectionOptionSolid =
    function ExportSelectionOptionSolid(propertiesSolid: {
      readonly disabled: boolean;
      readonly item: {
        readonly id: number | string;
        readonly name: string;
      };
      readonly onToggle: (id: number, isChecked: boolean) => void;
      readonly selected: boolean;
    }): JSX.Element {
      return (
        <label class="export-collection-option">
          <input
            checked={propertiesSolid.selected}
            disabled={propertiesSolid.disabled}
            onChange={(eventSolid): void => {
              propertiesSolid.onToggle(
                Number(propertiesSolid.item.id),
                eventSolid.currentTarget.checked,
              );
            }}
            type="checkbox"
          />
          <span>{propertiesSolid.item.name}</span>
        </label>
      );
    },
  ExportSelectionListSolid = function ExportSelectionListSolid(
    propertiesSolid: ExportSelectionListProperties,
  ): JSX.Element {
    return (
      <div class="field-block">
        <span>
          {propertiesSolid.label}
          <span class="import-count" aria-hidden="true">
            {propertiesSolid.selectedIds.length}/{propertiesSolid.items.length}
          </span>
        </span>
        <div
          aria-label={propertiesSolid.label}
          class="export-collection-list"
          role="group"
        >
          <Show
            fallback={<p class="import-empty">{propertiesSolid.emptyText}</p>}
            when={propertiesSolid.items.length > 0}
          >
            <For each={propertiesSolid.items}>
              {(itemSolid) => {
                const optionSolid = (
                  <ExportSelectionOptionSolid
                    disabled={propertiesSolid.disabled}
                    item={itemSolid}
                    onToggle={propertiesSolid.onToggle}
                    selected={propertiesSolid.selectedIds.includes(
                      Number(itemSolid.id),
                    )}
                  />
                );
                return optionSolid;
              }}
            </For>
          </Show>
        </div>
        <Show when={propertiesSolid.help}>
          {(helpSolid) => <p class="field-help">{helpSolid()}</p>}
        </Show>
      </div>
    );
  },
  ArchiveContentsItemSolid =
    function ArchiveContentsItemSolid(propertiesSolid: {
      readonly description: string;
      readonly name: string;
    }): JSX.Element {
      return (
        <li>
          <code>{propertiesSolid.name}</code>
          <span>{propertiesSolid.description}</span>
        </li>
      );
    },
  ExportArchivePanelSolid = function ExportArchivePanelSolid(
    propertiesSolid: ExportArchivePanelProperties,
  ): JSX.Element {
    const transferSolid = (): ExportModel => propertiesSolid.transfer,
      isFrozenSolid = (): boolean =>
        propertiesSolid.busy || transferSolid().exportingArchive;
    return (
      <section aria-labelledby="import-export-title" class="import-card">
        <div class="import-card-head">
          <span class="import-card-glyph" aria-hidden="true">
            <ExportGlyph />
          </span>
          <div class="import-card-copy">
            <p class="eyebrow">Take data out</p>
            <h2 id="import-export-title">Export an archive</h2>
            <p>
              Pack the collections and showcases you choose into one portable
              .zip. Only the pictures they use travel with them.
            </p>
          </div>
        </div>
        <ExportSelectionListSolid
          disabled={isFrozenSolid()}
          emptyText="No collections yet. Import an archive, or create a collection first."
          items={propertiesSolid.collections}
          label="Collections to export"
          onToggle={transferSolid().handleCollectionToggle}
          selectedIds={transferSolid().selectedExportCollectionIds}
        />
        <ExportSelectionListSolid
          disabled={isFrozenSolid()}
          emptyText="No showcases yet. A showcase exports together with the collections it uses."
          help="Picking a showcase also picks the collections it needs. The export waits until every one of them is selected."
          items={propertiesSolid.showcases}
          label="Showcases to export"
          onToggle={transferSolid().handleShowcaseToggle}
          selectedIds={transferSolid().selectedExportShowcaseIds}
        />
        <div class="import-archive-contents">
          <p class="import-archive-contents-title">Inside the .zip</p>
          <ul>
            <ArchiveContentsItemSolid
              description="The collections and showcases you picked"
              name="banknotes.db"
            />
            <ArchiveContentsItemSolid
              description="Only the pictures those collections use"
              name="images/"
            />
          </ul>
        </div>
        <Show when={transferSolid().isExportBlocked}>
          <p class="error-text">{transferSolid().blockedExportMessage}</p>
        </Show>
        <div class="import-card-footer">
          <p aria-live="polite" class="import-summary">
            {transferSolid().summary}
          </p>
          <button
            class="button button-primary"
            disabled={
              isFrozenSolid() ||
              transferSolid().isExportBlocked ||
              transferSolid().selectedExportCollectionIds.length === 0
            }
            onClick={(): void => {
              void transferSolid().runExport();
            }}
            type="button"
          >
            Download archive
          </button>
        </div>
      </section>
    );
  },
  // Shared reactive state for an uncontrolled file input reset in tests.
  importScreenPanelsModuleSolid = {
    ArchiveContentsItem: ArchiveContentsItemSolid,
    ExportArchivePanel: ExportArchivePanelSolid,
    ExportSelectionList: ExportSelectionListSolid,
    ImportActions: ImportActionsSolid,
    ImportArchivePanel: ImportArchivePanelSolid,
    ImportDropzone: ImportDropzoneSolid,
    ImportModeField: ImportModeFieldSolid,
  };

export default importScreenPanelsModuleSolid;
