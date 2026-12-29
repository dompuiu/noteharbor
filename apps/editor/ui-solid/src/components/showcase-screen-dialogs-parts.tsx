/* oxlint-disable eslint/arrow-body-style, eslint/capitalized-comments, eslint/max-lines-per-function, eslint/sort-imports, unicorn-js/no-adjacent-block-comments -- The showcase-screen-dialogs-parts module keeps the ported React structure and co-located handlers. */
/* Solid port mirrors the React showcase source for behavior parity; jscpd skips the marked cross-app duplicate blocks. */
import { type ComponentProps, Show } from "solid-js";
/* jscpd:ignore-start */
import type { JSX } from "@solidjs/web";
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

const {
    catalogEntryIdentity: catalogEntryIdentitySolid,
    /* jscpd:ignore-end */
    isCatalogEntry: isCatalogEntrySolid,
    isNoteNode: isNoteNodeSolid,
  } = showcaseTreeModule,
  { showcaseNoteTitleParts: showcaseNoteTitlePartsSolid } =
    showcaseNoteLabelsModule,
  replacePickerNameSolid = function replacePickerNameSolid(
    nodeSolid: DomainTypes.ShowcaseNode,
  ): string {
    if (isCatalogEntrySolid(nodeSolid)) {
      return catalogEntryIdentitySolid(nodeSolid.entry);
    }
    return (
      showcaseNoteTitlePartsSolid(nodeSolid.note ?? {}).join(" · ") || "note"
    );
  },
  replacePickerExcludeIdsSolid = function replacePickerExcludeIdsSolid(
    replaceNodeSolid: DomainTypes.ShowcaseNode,
  ): readonly number[] | undefined {
    if (
      isNoteNodeSolid(replaceNodeSolid) &&
      replaceNodeSolid.note_id !== undefined
    ) {
      return [replaceNodeSolid.note_id];
    }
    return undefined;
  },
  replacePickerNodeSolid = function replacePickerNodeSolid(
    replaceNodeSolid: DomainTypes.ShowcaseNode,
    nameValueSolid: string,
  ): DomainTypes.ShowcaseNode {
    return {
      ...replaceNodeSolid,
      name: nameValueSolid,
    };
  },
  ShowcaseReplacePicker = function ShowcaseReplacePicker(
    propertiesSolid: ShowcaseReplacePickerProperties,
  ): JSX.Element {
    return (
      <ShowcaseNotePicker
        collections={propertiesSolid.collections}
        excludeNoteIds={replacePickerExcludeIdsSolid(
          propertiesSolid.replaceNode,
        )}
        node={replacePickerNodeSolid(
          propertiesSolid.replaceNode,
          replacePickerNameSolid(propertiesSolid.replaceNode),
        )}
        onAdd={propertiesSolid.onReplaceNode}
        onClose={propertiesSolid.onCloseReplace}
        singleSelect
      />
    );
  },
  ShowcaseAddDialogSlot = function ShowcaseAddDialogSlot(
    propertiesSolid: DialogSlotProperties,
  ): JSX.Element {
    return (
      <Show when={propertiesSolid.properties.addTarget}>
        {(addTargetSolid) => {
          return (
            <ShowcaseAddDialog
              afterId={addTargetSolid().afterId}
              collections={propertiesSolid.properties.collections}
              initialMode={addTargetSolid().mode}
              onAddGrouping={propertiesSolid.properties.onAddGrouping}
              onAddNotes={propertiesSolid.properties.onAddNotes}
              onAddShells={propertiesSolid.properties.onAddShells}
              onClose={propertiesSolid.properties.onCloseAdd}
              parent={addTargetSolid().parent}
            />
          );
        }}
      </Show>
    );
  },
  ShowcaseReplaceDialogSlot = function ShowcaseReplaceDialogSlot(
    propertiesSolid: DialogSlotProperties,
  ): JSX.Element {
    return (
      <Show when={propertiesSolid.properties.replaceNode}>
        {(nodeSolid) => {
          return (
            <Show
              when={
                isCatalogEntrySolid(nodeSolid()) || isNoteNodeSolid(nodeSolid())
              }
            >
              <ShowcaseReplacePicker
                collections={propertiesSolid.properties.collections}
                onCloseReplace={propertiesSolid.properties.onCloseReplace}
                onReplaceNode={propertiesSolid.properties.onReplaceNode}
                replaceNode={nodeSolid()}
              />
            </Show>
          );
        }}
      </Show>
    );
  },
  ShowcaseDuplicateDialogSlot = function ShowcaseDuplicateDialogSlot(
    propertiesSolid: DialogSlotProperties,
  ): JSX.Element {
    return (
      <Show when={propertiesSolid.properties.duplicateSourceNode}>
        {(sourceSolid) => {
          return (
            <ShowcaseDuplicateDialog
              source={sourceSolid()}
              onClose={propertiesSolid.properties.onCloseDuplicate}
              onDuplicate={propertiesSolid.properties.onDuplicate}
              showcases={propertiesSolid.properties.otherShowcases}
            />
          );
        }}
      </Show>
    );
  },
  nameDialogPropertiesSolid = function nameDialogPropertiesSolid(
    propertiesSolid: ShowcaseScreenDialogsProperties,
    dialogSolid: NonNullable<ShowcaseScreenDialogsProperties["nameDialog"]>,
  ): ComponentProps<typeof ShowcaseNameDialog> {
    return {
      initialValue: dialogSolid.initialValue,
      label: dialogSolid.label,
      onClose: propertiesSolid.onCloseName,
      onDeleteSuggestion: dialogSolid.onDeleteSuggestion,
      onSubmit: propertiesSolid.onSubmitName,
      submitLabel: dialogSolid.submitLabel,
      subtitle: dialogSolid.subtitle,
      suggestions: propertiesSolid.nameDialogSuggestions,
      suggestionsLabel: dialogSolid.suggestionsLabel,
      title: dialogSolid.title,
    };
  },
  ShowcaseNameDialogSlot = function ShowcaseNameDialogSlot(
    propertiesSolid: DialogSlotProperties,
  ): JSX.Element {
    return (
      <Show when={propertiesSolid.properties.nameDialog}>
        {(nameDialogSolid) => {
          return (
            <ShowcaseNameDialog
              {...nameDialogPropertiesSolid(
                propertiesSolid.properties,
                nameDialogSolid(),
              )}
            />
          );
        }}
      </Show>
    );
  },
  ShowcaseMoveDialogSlot = function ShowcaseMoveDialogSlot(
    propertiesSolid: DialogSlotProperties,
  ): JSX.Element {
    return (
      <Show when={propertiesSolid.properties.moveTargetNode}>
        {(moveTargetSolid) => {
          return (
            <ShowcaseMoveDialog
              nodes={propertiesSolid.properties.nodes}
              onClose={propertiesSolid.properties.onCloseMove}
              onMove={propertiesSolid.properties.onMove}
              source={moveTargetSolid()}
            />
          );
        }}
      </Show>
    );
  },
  editShellFormPropertiesSolid = function editShellFormPropertiesSolid(
    propertiesSolid: EditShellFormProperties,
  ): ComponentProps<typeof ShowcaseCatalogShellForm> {
    return {
      get entry(): DomainTypes.CatalogEntry | undefined {
        return propertiesSolid.node.entry ?? undefined;
      },
      get onAdd(): ComponentProps<typeof ShowcaseCatalogShellForm>["onAdd"] {
        return propertiesSolid.properties.onEditShell;
      },
      get onClose(): (() => void) | undefined {
        return propertiesSolid.properties.onCloseEditShell;
      },
      submitLabel: "Save details",
    };
  },
  ShowcaseEditShellDialog = function ShowcaseEditShellDialog(
    propertiesSolid: EditShellFormProperties,
  ): JSX.Element {
    return (
      <ShowcaseDialog
        panelClass="showcase-shell-dialog"
        onClose={propertiesSolid.properties.onCloseEditShell}
        subtitle="Only this planned card's catalog metadata changes."
        title="Edit placeholder"
      >
        <ShowcaseCatalogShellForm
          {...editShellFormPropertiesSolid(propertiesSolid)}
        />
      </ShowcaseDialog>
    );
  },
  ShowcaseEditShellDialogSlot = function ShowcaseEditShellDialogSlot(
    propertiesSolid: DialogSlotProperties,
  ): JSX.Element {
    return (
      <Show when={propertiesSolid.properties.editShellNode}>
        {(nodeSolid) => {
          return (
            <Show when={isCatalogEntrySolid(nodeSolid())}>
              <ShowcaseEditShellDialog
                node={nodeSolid()}
                properties={propertiesSolid.properties}
              />
            </Show>
          );
        }}
      </Show>
    );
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
