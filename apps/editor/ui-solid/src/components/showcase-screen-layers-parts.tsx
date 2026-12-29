/* oxlint-disable eslint/arrow-body-style, eslint/capitalized-comments, eslint/max-lines, eslint/max-lines-per-function, eslint/sort-imports, typescript/prefer-readonly-parameter-types, typescript/strict-void-return, unicorn-js/no-adjacent-block-comments -- The showcase-screen-layers-parts module keeps the ported React structure and co-located handlers. */
/* Solid port mirrors the React showcase source for behavior parity; jscpd skips the marked cross-app duplicate blocks. */
import { type ComponentProps, Show, createMemo } from "solid-js";
/* jscpd:ignore-start */
import type { JSX } from "@solidjs/web";
import type DomainTypes from "../types/domain";
import ShowcaseDragDock from "./showcase-drag-dock";
import ShowcaseScreenDialogs from "./showcase-screen-dialogs";
import type ShowcaseScreenLayersTypes from "./showcase-screen-layers-types";
import ShowcaseScreenOverlays from "./showcase-screen-overlays";
import showcaseScreenModule from "../lib/showcase-screen";
import showcaseTreeModule from "../lib/showcase-tree";

type ShowcaseScreenLayersProperties =
  ShowcaseScreenLayersTypes["ShowcaseScreenLayersProperties"];
type DialogProperties = ComponentProps<typeof ShowcaseScreenDialogs>;
type OverlayProperties = ComponentProps<typeof ShowcaseScreenOverlays>;
type DialogDataKeys =
  | "addTarget"
  | "collections"
  | "duplicateSourceNode"
  | "editShellNode"
  | "moveTargetNode"
  | "nameDialog"
  | "nameDialogSuggestions"
  | "nodes"
  | "otherShowcases"
  | "replaceNode";
type DialogActionKeys =
  | "onAddGrouping"
  | "onAddNotes"
  | "onAddShells"
  | "onCloseAdd"
  | "onDuplicate"
  | "onEditShell"
  | "onMove"
  | "onReplaceNode"
  | "onSubmitName";

interface LayerSlotProperties {
  readonly properties: ShowcaseScreenLayersProperties;
}

type OverlayViewKeys =
  | "activePreviewItem"
  | "collectionNames"
  | "presentIndex"
  | "presentationNotes"
  | "previewIndex"
  | "previewItems"
  | "previewOpen"
  | "showcaseName"
  | "showcaseNoteIds";
type OverlayDialogKeys =
  | "collections"
  | "confirmDialog"
  | "confirmOpen"
  | "editingNote"
  | "noteEditorOverlayRef"
  | "showShortcutsHelp"
  | "siblingTrayNode";
type OverlayDirectActionKeys =
  | "onBrowseAllSiblings"
  | "onCloseNoteEditor"
  | "onClosePresentation"
  | "onClosePreview"
  | "onCloseSiblingTray"
  | "onGuardNoteEditorExit"
  | "onJumpPreview"
  | "onMovePreview";
type OverlayPreviewActionKeys =
  | "onNoteDirtyChange"
  | "onPreviewEnd"
  | "onPreviewStart"
  | "onReplaceSibling"
  | "onSelectPreviewSide"
  | "onSetPresentIndex"
  | "onShowShortcutsHelp";

const { dragOutcomeLabel: dragOutcomeLabelSolid } = showcaseScreenModule,
  /* jscpd:ignore-end */
  { collectShowcaseNoteIds: collectShowcaseNoteIdsSolid } = showcaseTreeModule,
  collectionEntrySolid = function collectionEntrySolid(
    collectionSolid: DomainTypes.Collection,
  ): readonly [number, string] {
    return [collectionSolid.id, collectionSolid.name];
  },
  layerCollectionNamesSolid = function layerCollectionNamesSolid(
    propertiesSolid: ShowcaseScreenLayersProperties,
  ): Record<number, string> {
    return Object.fromEntries(
      propertiesSolid.collections.map((collectionSolid) =>
        collectionEntrySolid(collectionSolid),
      ),
    );
  },
  dragDockPropertiesSolid = function dragDockPropertiesSolid(
    propertiesSolid: ShowcaseScreenLayersProperties,
    dragStateSolid: Parameters<typeof dragOutcomeLabelSolid>[0],
  ): ComponentProps<typeof ShowcaseDragDock> {
    return {
      displayPath: propertiesSolid.view.displayPath,
      onDropAtLevel: propertiesSolid.dnd.handleDropAtLevel,
      outcomeLabel: dragOutcomeLabelSolid(
        dragStateSolid,
        propertiesSolid.nodes,
      ),
    };
  },
  ShowcaseDragDockSlot = function ShowcaseDragDockSlot(
    propertiesSolid: LayerSlotProperties,
  ): JSX.Element {
    return (
      <Show when={propertiesSolid.properties.dnd.dragState()}>
        {(stateSolid) => {
          return (
            <ShowcaseDragDock
              {...dragDockPropertiesSolid(
                propertiesSolid.properties,
                stateSolid(),
              )}
            />
          );
        }}
      </Show>
    );
  },
  closeDialogHandlerSolid = function closeDialogHandlerSolid(
    closeSolid: (value?: undefined) => void,
  ): () => void {
    return (): void => {
      closeSolid();
    };
  },
  dialogDataPropertiesSolid = function dialogDataPropertiesSolid(
    propertiesSolid: ShowcaseScreenLayersProperties,
  ): Pick<DialogProperties, DialogDataKeys> {
    return {
      addTarget: propertiesSolid.dialogs.addTarget,
      collections: propertiesSolid.collections,
      duplicateSourceNode: propertiesSolid.dialogs.duplicateSourceNode,
      editShellNode: propertiesSolid.dialogs.editShellNode,
      moveTargetNode: propertiesSolid.dialogs.moveTargetNode,
      nameDialog: propertiesSolid.dialogs.nameDialog,
      nameDialogSuggestions: propertiesSolid.dialogs.nameDialogSuggestions,
      nodes: propertiesSolid.nodes,
      otherShowcases: propertiesSolid.dialogs.otherShowcases,
      replaceNode: propertiesSolid.dialogs.replaceNode,
    };
  },
  dialogActionPropertiesSolid = function dialogActionPropertiesSolid(
    propertiesSolid: ShowcaseScreenLayersProperties,
  ): Pick<DialogProperties, DialogActionKeys> {
    return {
      onAddGrouping: propertiesSolid.actions.handleAddGrouping,
      onAddNotes: propertiesSolid.actions.handleAddNotes,
      onAddShells: propertiesSolid.actions.handleAddShells,
      onCloseAdd: closeDialogHandlerSolid(propertiesSolid.dialogs.setAddTarget),
      onDuplicate: propertiesSolid.actions.handleDuplicateNode,
      onEditShell: propertiesSolid.actions.handleEditShell,
      onMove: propertiesSolid.actions.handleMoveNode,
      onReplaceNode: propertiesSolid.actions.handleReplaceNode,
      onSubmitName: propertiesSolid.actions.submitNameDialog,
    };
  },
  dialogClosePropertiesSolid = function dialogClosePropertiesSolid(
    propertiesSolid: ShowcaseScreenLayersProperties,
  ): Pick<
    DialogProperties,
    | "onCloseDuplicate"
    | "onCloseEditShell"
    | "onCloseMove"
    | "onCloseName"
    | "onCloseReplace"
  > {
    return {
      onCloseDuplicate: propertiesSolid.dialogs.closeDuplicate,
      onCloseEditShell: closeDialogHandlerSolid(
        propertiesSolid.dialogs.setEditShellId,
      ),
      onCloseMove: closeDialogHandlerSolid(
        propertiesSolid.dialogs.setMoveTargetId,
      ),
      onCloseName: closeDialogHandlerSolid(
        propertiesSolid.dialogs.setNameDialog,
      ),
      onCloseReplace: closeDialogHandlerSolid(
        propertiesSolid.dialogs.setReplaceNodeId,
      ),
    };
  },
  ShowcaseScreenDialogsSlot = function ShowcaseScreenDialogsSlot(
    propertiesSolid: LayerSlotProperties,
  ): JSX.Element {
    return (
      <ShowcaseScreenDialogs
        {...dialogDataPropertiesSolid(propertiesSolid.properties)}
        {...dialogActionPropertiesSolid(propertiesSolid.properties)}
        {...dialogClosePropertiesSolid(propertiesSolid.properties)}
      />
    );
  },
  overlayViewPropertiesSolid = function overlayViewPropertiesSolid(
    propertiesSolid: ShowcaseScreenLayersProperties,
    showcaseNoteIdsSolid: readonly number[],
  ): Pick<OverlayProperties, OverlayViewKeys> {
    return {
      activePreviewItem: propertiesSolid.preview.activePreviewItem,
      collectionNames: layerCollectionNamesSolid(propertiesSolid),
      presentIndex: propertiesSolid.preview.presentIndex,
      presentationNotes: propertiesSolid.preview.presentationNotes,
      previewIndex: propertiesSolid.preview.previewIndex,
      previewItems: propertiesSolid.preview.previewItems,
      previewOpen: propertiesSolid.preview.previewOpen,
      showcaseName: propertiesSolid.showcaseName,
      showcaseNoteIds: showcaseNoteIdsSolid,
    };
  },
  overlayDialogPropertiesSolid = function overlayDialogPropertiesSolid(
    propertiesSolid: ShowcaseScreenLayersProperties,
  ): Pick<OverlayProperties, OverlayDialogKeys> {
    return {
      collections: propertiesSolid.collections,
      confirmDialog: propertiesSolid.confirmDialog,
      confirmOpen: propertiesSolid.confirmOpen,
      editingNote: propertiesSolid.noteEditor.editingNote,
      noteEditorOverlayRef: propertiesSolid.noteEditor.noteEditorOverlayRef,
      showShortcutsHelp: propertiesSolid.showShortcutsHelp,
      siblingTrayNode: propertiesSolid.dialogs.siblingTrayNode,
    };
  },
  overlayDirectActionPropertiesSolid =
    function overlayDirectActionPropertiesSolid(
      propertiesSolid: ShowcaseScreenLayersProperties,
    ): Pick<OverlayProperties, OverlayDirectActionKeys> {
      return {
        onBrowseAllSiblings: propertiesSolid.dialogs.browseAllSiblings,
        onCloseNoteEditor: propertiesSolid.noteEditor.closeNoteEditor,
        onClosePresentation: propertiesSolid.preview.closePresentation,
        onClosePreview: propertiesSolid.preview.closeShowcasePreview,
        onCloseSiblingTray: propertiesSolid.dialogs.closeSiblingTray,
        onGuardNoteEditorExit: propertiesSolid.noteEditor.guardNoteEditorExit,
        onJumpPreview: propertiesSolid.preview.jumpShowcasePreview,
        onMovePreview: propertiesSolid.preview.moveShowcasePreview,
      };
    },
  overlayPreviewActionPropertiesSolid =
    function overlayPreviewActionPropertiesSolid(
      propertiesSolid: ShowcaseScreenLayersProperties,
    ): Pick<OverlayProperties, OverlayPreviewActionKeys> {
      return {
        onNoteDirtyChange:
          propertiesSolid.noteEditor.handleNoteEditorDirtyChange,
        onPreviewEnd: propertiesSolid.preview.endShowcasePreview,
        onPreviewStart: propertiesSolid.preview.startShowcasePreview,
        onReplaceSibling: propertiesSolid.actions.handleSiblingReplace,
        onSelectPreviewSide: propertiesSolid.preview.selectShowcaseSide,
        onSetPresentIndex: propertiesSolid.preview.changePresentIndex,
        onShowShortcutsHelp: propertiesSolid.setShowShortcutsHelp,
      };
    },
  createNoteSavedHandlerSolid = function createNoteSavedHandlerSolid(
    propertiesSolid: ShowcaseScreenLayersProperties,
  ): OverlayProperties["onNoteSaved"] {
    return (resultSolid): void => {
      void propertiesSolid.noteEditor.handleNoteSaved(resultSolid);
    };
  },
  createOpenCurrentImageHandlerSolid =
    function createOpenCurrentImageHandlerSolid(
      propertiesSolid: ShowcaseScreenLayersProperties,
    ): OverlayProperties["onOpenCurrentImage"] {
      return (nodeSolid): void => {
        propertiesSolid.preview.openShowcasePreview(nodeSolid, "front");
      };
    },
  overlayWrappedPropertiesSolid = function overlayWrappedPropertiesSolid(
    propertiesSolid: ShowcaseScreenLayersProperties,
  ): Pick<OverlayProperties, "onNoteSaved" | "onOpenCurrentImage"> {
    return {
      onNoteSaved: createNoteSavedHandlerSolid(propertiesSolid),
      onOpenCurrentImage: createOpenCurrentImageHandlerSolid(propertiesSolid),
    };
  },
  ShowcaseScreenOverlaysSlot = function ShowcaseScreenOverlaysSlot(
    propertiesSolid: LayerSlotProperties,
  ): JSX.Element {
    const showcaseNoteIdsSolid = createMemo(() =>
      collectShowcaseNoteIdsSolid(propertiesSolid.properties.nodes),
    );
    return (
      <ShowcaseScreenOverlays
        {...overlayViewPropertiesSolid(
          propertiesSolid.properties,
          showcaseNoteIdsSolid(),
        )}
        {...overlayDialogPropertiesSolid(propertiesSolid.properties)}
        {...overlayDirectActionPropertiesSolid(propertiesSolid.properties)}
        {...overlayPreviewActionPropertiesSolid(propertiesSolid.properties)}
        {...overlayWrappedPropertiesSolid(propertiesSolid.properties)}
      />
    );
  },
  showcaseScreenLayersPartsModule = {
    ShowcaseDragDockSlot,
    ShowcaseScreenDialogsSlot,
    ShowcaseScreenOverlaysSlot,
  };

export default showcaseScreenLayersPartsModule;
