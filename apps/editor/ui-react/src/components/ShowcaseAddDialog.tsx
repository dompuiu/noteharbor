import type {
  CatalogEntry,
  Collection,
  Note,
  ShowcaseNode,
} from "../types/domain";
import type { ComponentType, FormEvent, ReactNode } from "react";
import { useId, useRef, useState } from "react";
import { ModalBackdrop } from "./ModalBackdrop";
import { ShowcaseCatalogShellForm } from "./ShowcaseCatalogShellForm";
import { ShowcaseNotePicker } from "./ShowcaseNotePicker";
import { useFocusTrap } from "../lib/useFocusTrap";
import { useWindowShortcuts } from "../lib/useWindowShortcuts";

interface GroupingNameFormProps {
  onAdd: (name: string) => Promise<void> | void;
  onClose?: () => void;
}

interface ShowcaseAddDialogProps {
  collections?: Collection[];
  parent: ShowcaseNode | undefined;
  afterId?: number;
  initialMode?: string;
  onAddNotes: (noteIds: number[], allNotes: Note[]) => Promise<void> | void;
  onAddShells: (entries: CatalogEntry[]) => Promise<void> | void;
  onAddGrouping: (name: string) => Promise<void> | void;
  onClose: () => void;
}

// ShowcaseNotePicker is still untyped; the Add dialog's Notes tab only passes
// These props.
const ShowcaseNotePickerView = ShowcaseNotePicker as unknown as ComponentType<{
    collections?: Collection[];
    embedded?: boolean;
    excludeNoteIds?: number[];
    mode?: string;
    node: ShowcaseNode | undefined;
    notice?: string;
    singleSelect?: boolean;
    onAdd: (noteIds: number[], allNotes: Note[]) => Promise<void> | void;
    onClose: () => void;
    onModeChange?: (mode: string) => void;
  }>,
  // One add surface for a showcase level. Notes, catalog shells, and groupings
  // Used to be separate edit-mode flows; they are one dialog with tabs now
  // Because all three add a card to the same place. The caller passes the
  // Insertion point: `afterId` names the item the menu was opened on, or undefined for
  // "at the end".
  GroupingNameForm = function GroupingNameForm({
    onAdd,
    onClose,
  }: GroupingNameFormProps) {
    const [name, setName] = useState(""),
      [busy, setBusy] = useState(false),
      [error, setError] = useState(""),
      trimmed = name.trim();

    let submit = async function submit(event: FormEvent<HTMLFormElement>) {
      event.preventDefault();

      if (!trimmed || busy) {
        return;
      }

      setBusy(true);
      setError("");

      try {
        await onAdd(trimmed);
        onClose?.();
      } catch (submitError) {
        setError(groupingSubmitErrorMessage(submitError));
        setBusy(false);
      }
    };

    return (
      <form className="showcase-shell-form" onSubmit={submit}>
        <label className="field-block">
          <span>Grouping name</span>
          <input
            aria-label="Grouping name"
            autoFocus
            onChange={(event) => setName(event.target.value)}
            value={name}
          />
          <small className="field-help">For example, Kingdom.</small>
        </label>

        {Boolean(error) && (
          <p className="showcase-error" role="alert">
            {error}
          </p>
        )}

        <div className="showcase-shell-form-actions">
          <button className="button" onClick={onClose} type="button">
            Cancel
          </button>
          <button
            className="button button-primary"
            disabled={!trimmed || busy}
            type="submit"
          >
            Add grouping
          </button>
        </div>
      </form>
    );
  },
  ShowcaseAddDialog = function ShowcaseAddDialog({
    collections = [],
    parent,
    afterId,
    initialMode = "notes",
    onAddNotes,
    onAddShells,
    onAddGrouping,
    onClose,
  }: ShowcaseAddDialogProps) {
    const [mode, setMode] = useState(initialMode),
      titleId = useId(),
      panelRef = useRef<HTMLDivElement | null>(null),
      focusTrap = useFocusTrap(panelRef, {
        onDismiss: onClose,
        visibleOnly: true,
      });
    useWindowShortcuts([focusTrap]);

    {
      const parentLabel = parent?.name ?? "this Category or Grouping",
        afterLabel = addDialogAfterLabel(afterId),
        content = renderAddDialogContent({
          collections,
          mode,
          onAddGrouping,
          onAddNotes,
          onAddShells,
          onClose,
          parent,
        });
      return (
        <ModalBackdrop
          ariaLabelledBy={titleId}
          backdropClassName="showcase-manager-backdrop"
          onClose={onClose}
          panelClassName="showcase-manager showcase-add-dialog"
          panelRef={panelRef}
        >
          <div className="showcase-manager-head">
            <h2 className="showcase-manager-title" id={titleId}>
              Add to “{parentLabel}”
            </h2>
            <p className="showcase-manager-subtitle">
              Add a real note from the library or a placeholder to fill in
              later. New cards land {afterLabel}.
            </p>
            <button
              aria-label="Close add dialog"
              className="showcase-add-close showcase-add-close--icon"
              onClick={onClose}
              title="Close"
              type="button"
            >
              <svg
                aria-hidden="true"
                focusable="false"
                height="16"
                viewBox="0 0 24 24"
                width="16"
              >
                <path
                  d="M6 6l12 12M18 6L6 18"
                  fill="none"
                  stroke="currentColor"
                  strokeLinecap="round"
                  strokeWidth="2"
                />
              </svg>
            </button>
          </div>

          <div
            aria-label="What to add"
            className="showcase-picker-modes showcase-add-modes"
            role="tablist"
          >
            <button
              aria-selected={mode === "notes"}
              className="showcase-picker-mode"
              onClick={() => setMode("notes")}
              role="tab"
              type="button"
            >
              Notes
            </button>
            <button
              aria-selected={mode === "catalog"}
              className="showcase-picker-mode"
              onClick={() => setMode("catalog")}
              role="tab"
              type="button"
            >
              Placeholder
            </button>
            <button
              aria-selected={mode === "grouping"}
              className="showcase-picker-mode"
              onClick={() => setMode("grouping")}
              role="tab"
              type="button"
            >
              Grouping
            </button>
          </div>

          <div className="showcase-add-body" role="tabpanel">
            {content}
          </div>
        </ModalBackdrop>
      );
    }
  };

let groupingSubmitErrorMessage = function groupingSubmitErrorMessage(
    submitError: unknown,
  ): string {
    if (submitError instanceof Error) {
      return submitError.message || "Could not add the grouping.";
    }
    return "Could not add the grouping.";
  },
  addDialogAfterLabel = function addDialogAfterLabel(
    afterId: number | undefined,
  ): string {
    if (afterId == undefined) {
      return "at the end";
    }
    return "after the chosen item";
  },
  renderAddDialogContent = function renderAddDialogContent({
    collections,
    mode,
    onAddGrouping,
    onAddNotes,
    onAddShells,
    onClose,
    parent,
  }: {
    collections: Collection[];
    mode: string;
    onAddGrouping: (name: string) => Promise<void> | void;
    onAddNotes: (noteIds: number[], allNotes: Note[]) => Promise<void> | void;
    onAddShells: (entries: CatalogEntry[]) => Promise<void> | void;
    onClose: () => void;
    parent: ShowcaseNode | undefined;
  }): ReactNode {
    if (mode === "notes") {
      return (
        <ShowcaseNotePickerView
          collections={collections}
          embedded
          node={parent}
          onAdd={async (noteIds, allNotes) => {
            await onAddNotes(noteIds, allNotes);
            onClose();
          }}
          onClose={onClose}
        />
      );
    }

    if (mode === "catalog") {
      const parentLabel = parent?.name ?? "this Category or Grouping";

      return (
        <ShowcaseCatalogShellForm
          onAdd={onAddShells}
          onClose={onClose}
          parentLabel={parentLabel}
        />
      );
    }

    return <GroupingNameForm onAdd={onAddGrouping} onClose={onClose} />;
  };

export { ShowcaseAddDialog };
