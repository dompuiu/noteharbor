import type { AddTarget, NameDialogState } from "../lib/showcase-screen";
import type DomainTypes from "../types/domain";
import type { JSX } from "react";
import ShowcaseAddDialog from "./showcase-add-dialog";
import ShowcaseCatalogShellForm from "./showcase-catalog-shell-form";
import ShowcaseDialog from "./showcase-dialog";
import ShowcaseDuplicateDialog from "./showcase-duplicate-dialog";
import ShowcaseMoveDialog from "./showcase-move-dialog";
import ShowcaseNameDialog from "./showcase-name-dialog";
import ShowcaseNotePicker from "./showcase-note-picker";
import showcaseNoteLabelsModule from "../lib/showcase-note-labels";
import showcaseTreeModule from "../lib/showcase-tree";

interface ShowcaseScreenDialogsProperties {
  readonly addTarget: AddTarget | undefined;
  readonly collections?: readonly DomainTypes.Collection[];
  readonly duplicateSourceNode: DomainTypes.ShowcaseNode | undefined;
  readonly editShellNode: DomainTypes.ShowcaseNode | undefined;
  readonly moveTargetNode: DomainTypes.ShowcaseNode | undefined;
  readonly nameDialog: NameDialogState | undefined;
  readonly nameDialogSuggestions: readonly DomainTypes.Category[];
  readonly nodes: readonly DomainTypes.ShowcaseNode[];
  readonly otherShowcases: readonly DomainTypes.Showcase[];
  readonly replaceNode: DomainTypes.ShowcaseNode | undefined;
  readonly onAddGrouping: (name: string) => Promise<void> | void;
  readonly onAddNotes: (
    noteIds: readonly number[],
    notes: readonly DomainTypes.Note[],
  ) => Promise<void> | void;
  readonly onAddShells: (
    entries: readonly DomainTypes.CatalogEntry[],
  ) => Promise<void> | void;
  readonly onCloseAdd: () => void;
  readonly onCloseDuplicate: () => void;
  readonly onCloseEditShell: () => void;
  readonly onCloseMove: () => void;
  readonly onCloseName: () => void;
  readonly onCloseReplace: () => void;
  readonly onDuplicate: (
    showcaseId: number,
    parentId?: number,
  ) => Promise<void> | void;
  readonly onEditShell: (
    entries: readonly DomainTypes.CatalogEntry[],
  ) => Promise<void> | void;
  readonly onMove: (
    sourceId: number,
    parentId: number | undefined,
    position: number,
  ) => Promise<boolean> | boolean;
  readonly onReplaceNode: (noteIds: readonly number[]) => Promise<void> | void;
  readonly onSubmitName: (name: string) => Promise<void> | void;
}

interface ShowcaseReplacePickerProperties {
  readonly collections: readonly DomainTypes.Collection[] | undefined;
  readonly onCloseReplace: () => void;
  readonly onReplaceNode: (noteIds: readonly number[]) => Promise<void> | void;
  readonly replaceNode: DomainTypes.ShowcaseNode;
}

// The six forms a card or the rail can open. Each one closes itself on a
// Successful write; the screen keeps only which one is open.
const { catalogEntryIdentity, isCatalogEntry, isNoteNode } = showcaseTreeModule,
  { showcaseNoteTitleParts } = showcaseNoteLabelsModule,
  replacePickerName = function replacePickerName(
    node: DomainTypes.ShowcaseNode,
  ): string {
    if (isCatalogEntry(node)) {
      return catalogEntryIdentity(node.entry);
    }
    return showcaseNoteTitleParts(node.note ?? {}).join(" · ") || "note";
  },
  ShowcaseReplacePicker = function ShowcaseReplacePicker({
    collections,
    onCloseReplace,
    onReplaceNode,
    replaceNode,
  }: ShowcaseReplacePickerProperties): JSX.Element {
    let excludeNoteIds: readonly number[] | undefined = [];
    if (isNoteNode(replaceNode) && replaceNode.note_id !== undefined) {
      excludeNoteIds = [replaceNode.note_id];
    } else {
      excludeNoteIds = undefined;
    }

    const nameValue = replacePickerName(replaceNode);

    return (
      <ShowcaseNotePicker
        collections={collections}
        excludeNoteIds={excludeNoteIds}
        node={{
          ...replaceNode,
          name: nameValue,
        }}
        onAdd={onReplaceNode}
        onClose={onCloseReplace}
        singleSelect
      />
    );
  },
  ShowcaseScreenDialogs = function ShowcaseScreenDialogs({
    addTarget,
    collections,
    duplicateSourceNode,
    editShellNode,
    moveTargetNode,
    nameDialog,
    nameDialogSuggestions,
    nodes,
    otherShowcases,
    replaceNode,
    onAddGrouping,
    onAddNotes,
    onAddShells,
    onCloseAdd,
    onCloseDuplicate,
    onCloseEditShell,
    onCloseMove,
    onCloseName,
    onCloseReplace,
    onDuplicate,
    onEditShell,
    onMove,
    onReplaceNode,
    onSubmitName,
  }: ShowcaseScreenDialogsProperties): JSX.Element {
    return (
      <>
        {addTarget && (
          <ShowcaseAddDialog
            afterId={addTarget.afterId}
            collections={collections}
            initialMode={addTarget.mode}
            onAddGrouping={onAddGrouping}
            onAddNotes={onAddNotes}
            onAddShells={onAddShells}
            onClose={onCloseAdd}
            parent={addTarget.parent}
          />
        )}

        {replaceNode &&
          (isCatalogEntry(replaceNode) || isNoteNode(replaceNode)) && (
            <ShowcaseReplacePicker
              collections={collections}
              onCloseReplace={onCloseReplace}
              onReplaceNode={onReplaceNode}
              replaceNode={replaceNode}
            />
          )}

        {duplicateSourceNode && (
          <ShowcaseDuplicateDialog
            source={duplicateSourceNode}
            onClose={onCloseDuplicate}
            onDuplicate={onDuplicate}
            showcases={otherShowcases}
          />
        )}

        {nameDialog && (
          <ShowcaseNameDialog
            initialValue={nameDialog.initialValue}
            label={nameDialog.label}
            onClose={onCloseName}
            onDeleteSuggestion={nameDialog.onDeleteSuggestion}
            onSubmit={onSubmitName}
            submitLabel={nameDialog.submitLabel}
            subtitle={nameDialog.subtitle}
            suggestions={nameDialogSuggestions}
            suggestionsLabel={nameDialog.suggestionsLabel}
            title={nameDialog.title}
          />
        )}

        {moveTargetNode && (
          <ShowcaseMoveDialog
            nodes={nodes}
            onClose={onCloseMove}
            onMove={onMove}
            source={moveTargetNode}
          />
        )}

        {editShellNode && isCatalogEntry(editShellNode) && (
          <ShowcaseDialog
            panelClass="showcase-shell-dialog"
            onClose={onCloseEditShell}
            subtitle="Only this planned card's catalog metadata changes."
            title="Edit placeholder"
          >
            <ShowcaseCatalogShellForm
              entry={editShellNode.entry ?? undefined}
              onAdd={onEditShell}
              onClose={onCloseEditShell}
              submitLabel="Save details"
            />
          </ShowcaseDialog>
        )}
      </>
    );
  };

export default ShowcaseScreenDialogs;
