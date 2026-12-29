/* oxlint-disable eslint/arrow-body-style, eslint/capitalized-comments, eslint/max-lines, eslint/max-lines-per-function, eslint/max-statements, eslint/no-magic-numbers, eslint/no-ternary, eslint/one-var, eslint/sort-imports, typescript/prefer-readonly-parameter-types, typescript/strict-void-return, unicorn-js/consistent-boolean-name, unicorn-js/no-adjacent-block-comments, unicorn/no-null -- Add dialog composes mode tabs, picker/shell/grouping bodies, and its modal focus contract in one module. */
/* Solid port mirrors the React showcase source for behavior parity; jscpd skips the marked cross-app duplicate blocks. */
import { For, type Setter, createSignal } from "solid-js";
import type { JSX } from "@solidjs/web";
import CloseIcon from "./close-icon";
import ModalBackdrop from "./modal-backdrop";
import ShowcaseCatalogShellForm from "./showcase-catalog-shell-form";
import ShowcaseNotePicker from "./showcase-note-picker";
import showcaseAddDialogFormModule from "./showcase-add-dialog-form";
import type DomainTypes from "../types/domain";
import ariaBoolean from "../lib/aria";
/* jscpd:ignore-start */
import reactiveModule from "../lib/reactive";
import useFocusTrap from "../lib/use-focus-trap";
import useWindowShortcuts from "../lib/use-window-shortcuts";

interface ShowcaseAddDialogProperties {
  readonly collections?: readonly DomainTypes.Collection[];
  readonly parent: DomainTypes.ShowcaseNode | undefined;
  readonly afterId?: number;
  readonly initialMode?: string;
  readonly onAddNotes: (
    noteIds: readonly number[],
    allNotes: readonly DomainTypes.Note[],
  ) => Promise<void> | void;
  readonly onAddShells: (
    entries: readonly DomainTypes.CatalogEntry[],
  ) => Promise<void> | void;
  readonly onAddGrouping: (name: string) => Promise<void> | void;
  readonly onClose: () => void;
}

interface AddDialogHeaderProperties {
  /* jscpd:ignore-end */
  readonly afterLabel: string;
  readonly onClose: () => void;
  readonly parent: DomainTypes.ShowcaseNode | undefined;
  readonly titleId: string;
}

interface AddDialogModesProperties {
  readonly mode: string;
  readonly setMode: Setter<string>;
}

interface AddModeButtonProperties {
  readonly active: boolean;
  readonly label: string;
  readonly mode: string;
  readonly setMode: Setter<string>;
}

interface NoteAddContentProperties {
  readonly collections: readonly DomainTypes.Collection[];
  readonly parent: DomainTypes.ShowcaseNode | undefined;
  readonly onAddNotes: ShowcaseAddDialogProperties["onAddNotes"];
  readonly onClose: () => void;
}

interface CatalogAddContentProperties {
  readonly parent: DomainTypes.ShowcaseNode | undefined;
  readonly onAddShells: ShowcaseAddDialogProperties["onAddShells"];
  readonly onClose: () => void;
}

interface AddModeEntry {
  readonly label: string;
  readonly value: string;
}

const ADD_MODES: readonly AddModeEntry[] = [
    { label: "Notes", value: "notes" },
    { label: "Placeholder", value: "catalog" },
    { label: "Grouping", value: "grouping" },
  ],
  { GroupingNameForm } = showcaseAddDialogFormModule,
  { createDomId } = reactiveModule,
  ShowcaseAddCloseButton = function ShowcaseAddCloseButton(properties: {
    readonly onClose: () => void;
  }): JSX.Element {
    return (
      <button
        aria-label="Close add dialog"
        class="showcase-add-close showcase-add-close--icon"
        onClick={(): void => {
          properties.onClose();
        }}
        title="Close"
        type="button"
      >
        <CloseIcon />
      </button>
    );
  },
  AddDialogHeader = function AddDialogHeader(
    properties: AddDialogHeaderProperties,
  ): JSX.Element {
    return (
      <div class="showcase-manager-head">
        <h2 class="showcase-manager-title" id={properties.titleId}>
          Add to “{properties.parent?.name ?? "this Category or Grouping"}”
        </h2>
        <p class="showcase-manager-subtitle">
          Add a real note from the library or a placeholder to fill in later.
          New cards land {properties.afterLabel}.
        </p>
        <ShowcaseAddCloseButton onClose={properties.onClose} />
      </div>
    );
  },
  AddModeButton = function AddModeButton(
    properties: AddModeButtonProperties,
  ): JSX.Element {
    return (
      <button
        aria-selected={ariaBoolean(properties.active)}
        class="showcase-picker-mode"
        onClick={(): void => {
          properties.setMode(properties.mode);
        }}
        role="tab"
        type="button"
      >
        {properties.label}
      </button>
    );
  },
  AddDialogModes = function AddDialogModes(
    properties: AddDialogModesProperties,
  ): JSX.Element {
    return (
      <div
        aria-label="What to add"
        class="showcase-picker-modes showcase-add-modes"
        role="tablist"
      >
        <For each={ADD_MODES} keyed={(entrySolid) => entrySolid.value}>
          {(entrySolid) => {
            return (
              <AddModeButton
                active={properties.mode === entrySolid().value}
                label={entrySolid().label}
                mode={entrySolid().value}
                setMode={properties.setMode}
              />
            );
          }}
        </For>
      </div>
    );
  },
  createNotePickerAddHandlerSolid = function createNotePickerAddHandlerSolid(
    propertiesSolid: NoteAddContentProperties,
  ): (
    noteIdsSolid: readonly number[],
    allNotesSolid: readonly DomainTypes.Note[],
  ) => Promise<void> {
    return async function handleNotePickerAddSolid(
      noteIdsSolid,
      allNotesSolid,
    ): Promise<void> {
      await propertiesSolid.onAddNotes(noteIdsSolid, allNotesSolid);
      propertiesSolid.onClose();
    };
  },
  NoteAddContent = function NoteAddContent(
    properties: NoteAddContentProperties,
  ): JSX.Element {
    return (
      <ShowcaseNotePicker
        collections={properties.collections}
        embedded
        node={properties.parent}
        onAdd={createNotePickerAddHandlerSolid(properties)}
        onClose={properties.onClose}
      />
    );
  },
  CatalogAddContent = function CatalogAddContent(
    properties: CatalogAddContentProperties,
  ): JSX.Element {
    return (
      <ShowcaseCatalogShellForm
        onAdd={properties.onAddShells}
        onClose={properties.onClose}
        parentLabel={properties.parent?.name ?? "this Category or Grouping"}
      />
    );
  },
  renderAddDialogContentSolid = function renderAddDialogContentSolid(
    propertiesSolid: ShowcaseAddDialogProperties,
    modeSolid: string,
  ): JSX.Element {
    if (modeSolid === "notes") {
      return (
        <NoteAddContent
          collections={propertiesSolid.collections ?? []}
          onAddNotes={propertiesSolid.onAddNotes}
          onClose={propertiesSolid.onClose}
          parent={propertiesSolid.parent}
        />
      );
    }
    if (modeSolid === "catalog") {
      return (
        <CatalogAddContent
          onAddShells={propertiesSolid.onAddShells}
          onClose={propertiesSolid.onClose}
          parent={propertiesSolid.parent}
        />
      );
    }
    return (
      <GroupingNameForm
        onAdd={propertiesSolid.onAddGrouping}
        onClose={propertiesSolid.onClose}
      />
    );
  },
  ShowcaseAddDialog = function ShowcaseAddDialog(
    properties: ShowcaseAddDialogProperties,
  ): JSX.Element {
    const [mode, setMode] = createSignal(
        () => properties.initialMode ?? "notes",
      ),
      titleId = createDomId("showcase-add-title"),
      dialogPanelBox: { value?: LockedHTMLElement } = {},
      focusTrap = useFocusTrap(dialogPanelBox, {
        onDismiss: (): void => {
          properties.onClose();
        },
        visibleOnly: true,
      });
    useWindowShortcuts(() => [focusTrap]);
    const afterLabel = (): string =>
        showcaseAddDialogFormModule.addDialogAfterLabel(properties.afterId),
      setPanelReference = function setPanelReference(
        element: LockedHTMLElement | null,
      ): void {
        dialogPanelBox.value = element ?? undefined;
      };
    return (
      <ModalBackdrop
        ariaLabelledBy={titleId}
        backdropClassName="showcase-manager-backdrop"
        onClose={properties.onClose}
        panelClassName="showcase-manager showcase-add-dialog"
        panelRef={setPanelReference}
      >
        <AddDialogHeader
          afterLabel={afterLabel()}
          onClose={properties.onClose}
          parent={properties.parent}
          titleId={titleId}
        />
        <AddDialogModes mode={mode()} setMode={setMode} />
        <div class="showcase-add-body" role="tabpanel">
          {renderAddDialogContentSolid(properties, mode())}
        </div>
      </ModalBackdrop>
    );
  };

export default ShowcaseAddDialog;
