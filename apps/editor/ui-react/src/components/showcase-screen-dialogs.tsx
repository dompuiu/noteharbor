import type { AddTarget, NameDialogState } from "../lib/showcase-screen";
import type DomainTypes from "../types/domain";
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
  addTarget: AddTarget | undefined;
  collections?: DomainTypes.Collection[];
  duplicateSourceNode: DomainTypes.ShowcaseNode | undefined;
  editShellNode: DomainTypes.ShowcaseNode | undefined;
  moveTargetNode: DomainTypes.ShowcaseNode | undefined;
  nameDialog: NameDialogState | undefined;
  nameDialogSuggestions: DomainTypes.Category[];
  nodes: DomainTypes.ShowcaseNode[];
  otherShowcases: DomainTypes.Showcase[];
  replaceNode: DomainTypes.ShowcaseNode | undefined;
  onAddGrouping: (name: string) => Promise<void> | void;
  onAddNotes: (
    noteIds: number[],
    notes: DomainTypes.Note[],
  ) => Promise<void> | void;
  onAddShells: (entries: DomainTypes.CatalogEntry[]) => Promise<void> | void;
  onCloseAdd: () => void;
  onCloseDuplicate: () => void;
  onCloseEditShell: () => void;
  onCloseMove: () => void;
  onCloseName: () => void;
  onCloseReplace: () => void;
  onDuplicate: (showcaseId: number, parentId?: number) => Promise<void> | void;
  onEditShell: (entries: DomainTypes.CatalogEntry[]) => Promise<void> | void;
  onMove: (
    sourceId: number,
    parentId: number | undefined,
    position: number,
  ) => Promise<boolean> | boolean;
  onReplaceNode: (noteIds: number[]) => Promise<void> | void;
  onSubmitName: (name: string) => Promise<void> | void;
}

interface ShowcaseReplacePickerProperties {
  collections: DomainTypes.Collection[] | undefined;
  onCloseReplace: () => void;
  onReplaceNode: (noteIds: number[]) => Promise<void> | void;
  replaceNode: DomainTypes.ShowcaseNode;
}

// The six forms a card or the rail can open. Each one closes itself on a
// Successful write; the screen keeps only which one is open.
const { catalogEntryIdentity, isCatalogEntry, isNoteNode } = showcaseTreeModule,
  { showcaseNoteTitleParts } = showcaseNoteLabelsModule,
  ShowcaseReplacePicker = function ShowcaseReplacePicker({
    collections,
    onCloseReplace,
    onReplaceNode,
    replaceNode,
  }: ShowcaseReplacePickerProperties) {
    let excludeNoteIds, nameValue;
    if (isNoteNode(replaceNode) && replaceNode.note_id != undefined) {
      excludeNoteIds = [replaceNode.note_id];
    } else {
      excludeNoteIds = undefined;
    }

    if (isCatalogEntry(replaceNode)) {
      nameValue = catalogEntryIdentity(replaceNode.entry);
    } else {
      nameValue =
        showcaseNoteTitleParts(replaceNode.note ?? {}).join(" · ") || "note";
    }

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
  }: ShowcaseScreenDialogsProperties) {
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
