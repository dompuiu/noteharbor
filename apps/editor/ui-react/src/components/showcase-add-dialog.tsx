import { type JSX, type ReactNode, useId, useRef, useState } from "react";
import CloseIcon from "./close-icon";
import type DomainTypes from "../types/domain";
import ModalBackdrop from "./modal-backdrop";
import ShowcaseCatalogShellForm from "./showcase-catalog-shell-form";
import ShowcaseNotePicker from "./showcase-note-picker";
import useFocusTrap from "../lib/use-focus-trap";
import useWindowShortcuts from "../lib/use-window-shortcuts";

interface GroupingNameFormProperties {
  readonly onAdd: (name: string) => Promise<void> | void;
  readonly onClose?: () => void;
}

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

const groupingSubmitErrorMessage = function groupingSubmitErrorMessage(
    submitError: unknown,
  ): string {
    if (Error.isError(submitError)) {
      return submitError.message || "Could not add the grouping.";
    }
    return "Could not add the grouping.";
  },
  // One add surface for a showcase level. Notes, catalog shells, and groupings
  // Used to be separate edit-mode flows; they are one dialog with tabs now
  // Because all three add a card to the same place. The caller passes the
  // Insertion point: `afterId` names the item the menu was opened on, or undefined for
  // "at the end".
  GroupingNameForm = function GroupingNameForm({
    onAdd,
    onClose,
  }: GroupingNameFormProperties): JSX.Element {
    const [name, setName] = useState(""),
      [busy, setBusy] = useState(false),
      [error, setError] = useState(""),
      trimmed = name.trim(),
      close = onClose ?? ((): void => {}),
      submit = async function submit(
        event: LockedReactFormEvent<LockedHTMLFormElement>,
      ): Promise<void> {
        event.preventDefault();

        if (!trimmed || busy) {
          return;
        }

        setBusy(true);
        setError("");

        try {
          await onAdd(trimmed);
          close();
        } catch (submitError) {
          setError(groupingSubmitErrorMessage(submitError));
          setBusy(false);
        }
      };

    return (
      <form
        className="showcase-shell-form"
        onSubmit={(event: LockedReactFormEvent<LockedHTMLFormElement>) => {
          void submit(event);
        }}
      >
        <label className="field-block">
          <span>Grouping name</span>
          <input
            aria-label="Grouping name"
            autoFocus
            onChange={(
              event: LockedReactChangeEvent<LockedHTMLInputElement>,
            ) => {
              setName(event.target.value);
            }}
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
  ShowcaseAddCloseButton = function ShowcaseAddCloseButton({
    onClose,
  }: {
    readonly onClose: () => void;
  }): JSX.Element {
    return (
      <button
        aria-label="Close add dialog"
        className="showcase-add-close showcase-add-close--icon"
        onClick={onClose}
        title="Close"
        type="button"
      >
        <CloseIcon />
      </button>
    );
  },
  addDialogAfterLabel = function addDialogAfterLabel(
    afterId: number | undefined,
  ): string {
    if (afterId === undefined) {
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
    readonly collections: readonly DomainTypes.Collection[];
    readonly mode: string;
    readonly onAddGrouping: (name: string) => Promise<void> | void;
    readonly onAddNotes: (
      noteIds: readonly number[],
      allNotes: readonly DomainTypes.Note[],
    ) => Promise<void> | void;
    readonly onAddShells: (
      entries: readonly DomainTypes.CatalogEntry[],
    ) => Promise<void> | void;
    readonly onClose: () => void;
    readonly parent: DomainTypes.ShowcaseNode | undefined;
  }): ReactNode {
    if (mode === "notes") {
      return (
        <ShowcaseNotePicker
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
  }: ShowcaseAddDialogProperties): JSX.Element {
    const [mode, setMode] = useState(initialMode),
      titleId = useId(),
      panelReference = useRef<HTMLDivElement | null>(null),
      focusTrap = useFocusTrap(panelReference, {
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
          panelRef={panelReference}
        >
          <div className="showcase-manager-head">
            <h2 className="showcase-manager-title" id={titleId}>
              Add to “{parentLabel}”
            </h2>
            <p className="showcase-manager-subtitle">
              Add a real note from the library or a placeholder to fill in
              later. New cards land {afterLabel}.
            </p>
            <ShowcaseAddCloseButton onClose={onClose} />
          </div>

          <div
            aria-label="What to add"
            className="showcase-picker-modes showcase-add-modes"
            role="tablist"
          >
            <button
              aria-selected={mode === "notes"}
              className="showcase-picker-mode"
              onClick={() => {
                setMode("notes");
              }}
              role="tab"
              type="button"
            >
              Notes
            </button>
            <button
              aria-selected={mode === "catalog"}
              className="showcase-picker-mode"
              onClick={() => {
                setMode("catalog");
              }}
              role="tab"
              type="button"
            >
              Placeholder
            </button>
            <button
              aria-selected={mode === "grouping"}
              className="showcase-picker-mode"
              onClick={() => {
                setMode("grouping");
              }}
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

export default ShowcaseAddDialog;
