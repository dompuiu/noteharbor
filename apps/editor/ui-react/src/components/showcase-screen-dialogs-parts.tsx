"use no memo";

import type { ComponentProps, JSX } from "react";
import type DomainTypes from "../types/domain";
import ShowcaseAddDialog from "./showcase-add-dialog";
import ShowcaseCatalogShellForm from "./showcase-catalog-shell-form";
import ShowcaseDialog from "./showcase-dialog";
import ShowcaseDuplicateDialog from "./showcase-duplicate-dialog";
import ShowcaseMoveDialog from "./showcase-move-dialog";
import ShowcaseNameDialog from "./showcase-name-dialog";
import ShowcaseNotePicker from "./showcase-note-picker";
import type ShowcaseScreenDialogsTypes from "./showcase-screen-dialogs-types";
import showcaseNoteLabelsModule from "../lib/showcase-note-labels";
import showcaseTreeModule from "../lib/showcase-tree";

type ShowcaseScreenDialogsProperties =
  ShowcaseScreenDialogsTypes["ShowcaseScreenDialogsProperties"];

interface ShowcaseReplacePickerProperties {
  readonly collections: readonly DomainTypes.Collection[] | undefined;
  readonly onCloseReplace: () => void;
  readonly onReplaceNode: (noteIds: readonly number[]) => Promise<void> | void;
  readonly replaceNode: DomainTypes.ShowcaseNode;
}

interface DialogSlotProperties {
  readonly properties: ShowcaseScreenDialogsProperties;
}

interface EditShellFormProperties {
  readonly node: DomainTypes.ShowcaseNode;
  readonly properties: ShowcaseScreenDialogsProperties;
}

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
  replacePickerExcludeIds = function replacePickerExcludeIds(
    replaceNode: DomainTypes.ShowcaseNode,
  ): readonly number[] | undefined {
    if (isNoteNode(replaceNode) && replaceNode.note_id !== undefined) {
      return [replaceNode.note_id];
    }
    return undefined;
  },
  replacePickerNode = function replacePickerNode(
    replaceNode: DomainTypes.ShowcaseNode,
    nameValue: string,
  ): DomainTypes.ShowcaseNode {
    return {
      ...replaceNode,
      name: nameValue,
    };
  },
  ShowcaseReplacePicker = function ShowcaseReplacePicker({
    collections,
    onCloseReplace,
    onReplaceNode,
    replaceNode,
  }: ShowcaseReplacePickerProperties): JSX.Element {
    const nameValue = replacePickerName(replaceNode);
    return (
      <ShowcaseNotePicker
        collections={collections}
        excludeNoteIds={replacePickerExcludeIds(replaceNode)}
        node={replacePickerNode(replaceNode, nameValue)}
        onAdd={onReplaceNode}
        onClose={onCloseReplace}
        singleSelect
      />
    );
  },
  ShowcaseAddDialogSlot = function ShowcaseAddDialogSlot({
    properties,
  }: DialogSlotProperties): JSX.Element | undefined {
    if (!properties.addTarget) {
      return undefined;
    }
    return (
      <ShowcaseAddDialog
        afterId={properties.addTarget.afterId}
        collections={properties.collections}
        initialMode={properties.addTarget.mode}
        onAddGrouping={properties.onAddGrouping}
        onAddNotes={properties.onAddNotes}
        onAddShells={properties.onAddShells}
        onClose={properties.onCloseAdd}
        parent={properties.addTarget.parent}
      />
    );
  },
  ShowcaseReplaceDialogSlot = function ShowcaseReplaceDialogSlot({
    properties,
  }: DialogSlotProperties): JSX.Element | undefined {
    const node = properties.replaceNode;
    if (!node || (!isCatalogEntry(node) && !isNoteNode(node))) {
      return undefined;
    }
    return (
      <ShowcaseReplacePicker
        collections={properties.collections}
        onCloseReplace={properties.onCloseReplace}
        onReplaceNode={properties.onReplaceNode}
        replaceNode={node}
      />
    );
  },
  ShowcaseDuplicateDialogSlot = function ShowcaseDuplicateDialogSlot({
    properties,
  }: DialogSlotProperties): JSX.Element | undefined {
    if (!properties.duplicateSourceNode) {
      return undefined;
    }
    return (
      <ShowcaseDuplicateDialog
        source={properties.duplicateSourceNode}
        onClose={properties.onCloseDuplicate}
        onDuplicate={properties.onDuplicate}
        showcases={properties.otherShowcases}
      />
    );
  },
  nameDialogProperties = function nameDialogProperties(
    properties: ShowcaseScreenDialogsProperties,
    dialog: NonNullable<ShowcaseScreenDialogsProperties["nameDialog"]>,
  ): ComponentProps<typeof ShowcaseNameDialog> {
    return {
      initialValue: dialog.initialValue,
      label: dialog.label,
      onClose: properties.onCloseName,
      onDeleteSuggestion: dialog.onDeleteSuggestion,
      onSubmit: properties.onSubmitName,
      submitLabel: dialog.submitLabel,
      subtitle: dialog.subtitle,
      suggestions: properties.nameDialogSuggestions,
      suggestionsLabel: dialog.suggestionsLabel,
      title: dialog.title,
    };
  },
  ShowcaseNameDialogSlot = function ShowcaseNameDialogSlot({
    properties,
  }: DialogSlotProperties): JSX.Element | undefined {
    const { nameDialog } = properties;
    if (!nameDialog) {
      return undefined;
    }
    return (
      <ShowcaseNameDialog {...nameDialogProperties(properties, nameDialog)} />
    );
  },
  ShowcaseMoveDialogSlot = function ShowcaseMoveDialogSlot({
    properties,
  }: DialogSlotProperties): JSX.Element | undefined {
    if (!properties.moveTargetNode) {
      return undefined;
    }
    return (
      <ShowcaseMoveDialog
        nodes={properties.nodes}
        onClose={properties.onCloseMove}
        onMove={properties.onMove}
        source={properties.moveTargetNode}
      />
    );
  },
  editShellFormProperties = function editShellFormProperties({
    node,
    properties,
  }: EditShellFormProperties): ComponentProps<typeof ShowcaseCatalogShellForm> {
    return {
      entry: node.entry ?? undefined,
      onAdd: properties.onEditShell,
      onClose: properties.onCloseEditShell,
      submitLabel: "Save details",
    };
  },
  ShowcaseEditShellDialog = function ShowcaseEditShellDialog({
    node,
    properties,
  }: EditShellFormProperties): JSX.Element {
    const formProperties = editShellFormProperties({ node, properties });
    return (
      <ShowcaseDialog
        panelClass="showcase-shell-dialog"
        onClose={properties.onCloseEditShell}
        subtitle="Only this planned card's catalog metadata changes."
        title="Edit placeholder"
      >
        <ShowcaseCatalogShellForm {...formProperties} />
      </ShowcaseDialog>
    );
  },
  ShowcaseEditShellDialogSlot = function ShowcaseEditShellDialogSlot({
    properties,
  }: DialogSlotProperties): JSX.Element | undefined {
    const node = properties.editShellNode;
    if (!node || !isCatalogEntry(node)) {
      return undefined;
    }
    return <ShowcaseEditShellDialog node={node} properties={properties} />;
  },
  showcaseScreenDialogsPartsModule = {
    ShowcaseAddDialogSlot,
    ShowcaseDuplicateDialogSlot,
    ShowcaseEditShellDialogSlot,
    ShowcaseMoveDialogSlot,
    ShowcaseNameDialogSlot,
    ShowcaseReplaceDialogSlot,
  };

export default showcaseScreenDialogsPartsModule;
