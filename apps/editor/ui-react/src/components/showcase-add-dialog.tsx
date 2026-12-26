"use no memo";

import {
  type ComponentProps,
  type Dispatch,
  type JSX,
  type ReactNode,
  type SetStateAction,
  useId,
  useRef,
  useState,
} from "react";
import CloseIcon from "./close-icon";
import type DomainTypes from "../types/domain";
import ModalBackdrop from "./modal-backdrop";
import ShowcaseCatalogShellForm from "./showcase-catalog-shell-form";
import ShowcaseNotePicker from "./showcase-note-picker";
import showcaseAddDialogFormModule from "./showcase-add-dialog-form";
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

interface AddDialogState {
  readonly mode: string;
  readonly panelReference: LockedReferenceObject<LockedHTMLDivElement | null>;
  readonly setMode: Dispatch<SetStateAction<string>>;
  readonly titleId: string;
}

interface AddDialogHeaderProperties {
  readonly afterLabel: string;
  readonly onClose: () => void;
  readonly parent: DomainTypes.ShowcaseNode | undefined;
  readonly titleId: string;
}

interface AddDialogModesProperties {
  readonly mode: string;
  readonly setMode: Dispatch<SetStateAction<string>>;
}

interface AddModeButtonProperties {
  readonly active: boolean;
  readonly label: string;
  readonly mode: string;
  readonly setMode: Dispatch<SetStateAction<string>>;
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
  ShowcaseAddCloseButton = function ShowcaseAddCloseButton(properties: {
    readonly onClose: () => void;
  }): JSX.Element {
    return (
      <button
        aria-label="Close add dialog"
        className="showcase-add-close showcase-add-close--icon"
        onClick={properties.onClose}
        title="Close"
        type="button"
      >
        <CloseIcon />
      </button>
    );
  },
  useAddDialogState = function useAddDialogState(
    properties: ShowcaseAddDialogProperties,
  ): AddDialogState {
    const [mode, setMode] = useState(properties.initialMode ?? "notes"),
      titleId = useId(),
      panelReference = useRef<LockedHTMLDivElement | null>(null),
      focusTrap = useFocusTrap(panelReference, {
        onDismiss: properties.onClose,
        visibleOnly: true,
      });
    useWindowShortcuts([focusTrap]);
    return {
      mode,
      panelReference,
      setMode,
      titleId,
    };
  },
  AddDialogHeader = function AddDialogHeader(
    properties: AddDialogHeaderProperties,
  ): JSX.Element {
    return (
      <div className="showcase-manager-head">
        <h2 className="showcase-manager-title" id={properties.titleId}>
          Add to “{properties.parent?.name ?? "this Category or Grouping"}”
        </h2>
        <p className="showcase-manager-subtitle">
          Add a real note from the library or a placeholder to fill in later.
          New cards land {properties.afterLabel}.
        </p>
        <ShowcaseAddCloseButton onClose={properties.onClose} />
      </div>
    );
  },
  createAddModeSelectHandler = function createAddModeSelectHandler(
    mode: string,
    setMode: Dispatch<SetStateAction<string>>,
  ): () => void {
    return function handleAddModeSelect(): void {
      setMode(mode);
    };
  },
  AddModeButton = function AddModeButton(
    properties: AddModeButtonProperties,
  ): JSX.Element {
    return (
      <button
        aria-selected={properties.active}
        className="showcase-picker-mode"
        onClick={createAddModeSelectHandler(
          properties.mode,
          properties.setMode,
        )}
        role="tab"
        type="button"
      >
        {properties.label}
      </button>
    );
  },
  renderAddModeButton = function renderAddModeButton(
    entry: AddModeEntry,
    properties: AddDialogModesProperties,
  ): JSX.Element {
    return (
      <AddModeButton
        active={properties.mode === entry.value}
        key={entry.value}
        label={entry.label}
        mode={entry.value}
        setMode={properties.setMode}
      />
    );
  },
  AddDialogModes = function AddDialogModes(
    properties: AddDialogModesProperties,
  ): JSX.Element {
    return (
      <div
        aria-label="What to add"
        className="showcase-picker-modes showcase-add-modes"
        role="tablist"
      >
        {ADD_MODES.map((entry) => renderAddModeButton(entry, properties))}
      </div>
    );
  },
  createNotePickerAddHandler = function createNotePickerAddHandler(
    properties: ShowcaseAddDialogProperties,
  ): (
    noteIds: readonly number[],
    allNotes: readonly DomainTypes.Note[],
  ) => Promise<void> {
    return async function handleNotePickerAdd(
      noteIds,
      allNotes,
    ): Promise<void> {
      await properties.onAddNotes(noteIds, allNotes);
      properties.onClose();
    };
  },
  NoteAddContent = function NoteAddContent(
    properties: ShowcaseAddDialogProperties,
  ): JSX.Element {
    return (
      <ShowcaseNotePicker
        collections={properties.collections ?? []}
        embedded
        node={properties.parent}
        onAdd={createNotePickerAddHandler(properties)}
        onClose={properties.onClose}
      />
    );
  },
  CatalogAddContent = function CatalogAddContent(
    properties: ShowcaseAddDialogProperties,
  ): JSX.Element {
    return (
      <ShowcaseCatalogShellForm
        onAdd={properties.onAddShells}
        onClose={properties.onClose}
        parentLabel={properties.parent?.name ?? "this Category or Grouping"}
      />
    );
  },
  renderAddDialogContent = function renderAddDialogContent(
    properties: ShowcaseAddDialogProperties,
    mode: string,
  ): ReactNode {
    if (mode === "notes") {
      return <NoteAddContent {...properties} />;
    }
    if (mode === "catalog") {
      return <CatalogAddContent {...properties} />;
    }
    return (
      <GroupingNameForm
        onAdd={properties.onAddGrouping}
        onClose={properties.onClose}
      />
    );
  },
  buildAddDialogHeaderProperties = function buildAddDialogHeaderProperties(
    properties: ShowcaseAddDialogProperties,
    state: AddDialogState,
  ): AddDialogHeaderProperties {
    return {
      afterLabel: showcaseAddDialogFormModule.addDialogAfterLabel(
        properties.afterId,
      ),
      onClose: properties.onClose,
      parent: properties.parent,
      titleId: state.titleId,
    };
  },
  buildAddDialogBackdropProperties = function buildAddDialogBackdropProperties(
    properties: ShowcaseAddDialogProperties,
    state: AddDialogState,
  ): Omit<ComponentProps<typeof ModalBackdrop>, "children"> {
    return {
      ariaLabelledBy: state.titleId,
      backdropClassName: "showcase-manager-backdrop",
      onClose: properties.onClose,
      panelClassName: "showcase-manager showcase-add-dialog",
      panelRef: state.panelReference,
    };
  },
  ShowcaseAddDialog = function ShowcaseAddDialog(
    properties: ShowcaseAddDialogProperties,
  ): JSX.Element {
    const state = useAddDialogState(properties);
    return (
      <ModalBackdrop {...buildAddDialogBackdropProperties(properties, state)}>
        <AddDialogHeader
          {...buildAddDialogHeaderProperties(properties, state)}
        />
        <AddDialogModes mode={state.mode} setMode={state.setMode} />
        <div className="showcase-add-body" role="tabpanel">
          {renderAddDialogContent(properties, state.mode)}
        </div>
      </ModalBackdrop>
    );
  };

export default ShowcaseAddDialog;
