"use no memo";

import {
  type ComponentProps,
  type JSX,
  useMemo,
  useSyncExternalStore,
} from "react";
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

const { dragOutcomeLabel } = showcaseScreenModule,
  { collectShowcaseNoteIds } = showcaseTreeModule,
  collectionEntry = function collectionEntry(
    collection: DomainTypes.Collection,
  ): readonly [number, string] {
    return [collection.id, collection.name];
  },
  layerCollectionNames = function layerCollectionNames(
    properties: ShowcaseScreenLayersProperties,
  ): Record<number, string> {
    return Object.fromEntries(
      properties.collections.map((collection) => collectionEntry(collection)),
    );
  },
  dragDockProperties = function dragDockProperties(
    properties: ShowcaseScreenLayersProperties,
    dragState: Parameters<typeof dragOutcomeLabel>[0],
  ): ComponentProps<typeof ShowcaseDragDock> {
    return {
      displayPath: properties.view.displayPath,
      onDropAtLevel: properties.dnd.handleDropAtLevel,
      outcomeLabel: dragOutcomeLabel(dragState, properties.nodes),
    };
  },
  ShowcaseDragDockSlot = function ShowcaseDragDockSlot({
    properties,
  }: LayerSlotProperties): JSX.Element | undefined {
    const dragState = useSyncExternalStore(
      properties.dnd.subscribe,
      properties.dnd.getSnapshot,
    );
    if (dragState === undefined) {
      return undefined;
    }
    return <ShowcaseDragDock {...dragDockProperties(properties, dragState)} />;
  },
  closeDialogHandler = function closeDialogHandler(
    close: (value?: undefined) => void,
  ): () => void {
    return (): void => {
      close();
    };
  },
  dialogDataProperties = function dialogDataProperties(
    properties: ShowcaseScreenLayersProperties,
  ): Pick<DialogProperties, DialogDataKeys> {
    return {
      addTarget: properties.dialogs.addTarget,
      collections: properties.collections,
      duplicateSourceNode: properties.dialogs.duplicateSourceNode,
      editShellNode: properties.dialogs.editShellNode,
      moveTargetNode: properties.dialogs.moveTargetNode,
      nameDialog: properties.dialogs.nameDialog,
      nameDialogSuggestions: properties.dialogs.nameDialogSuggestions,
      nodes: properties.nodes,
      otherShowcases: properties.dialogs.otherShowcases,
      replaceNode: properties.dialogs.replaceNode,
    };
  },
  dialogActionProperties = function dialogActionProperties(
    properties: ShowcaseScreenLayersProperties,
  ): Pick<DialogProperties, DialogActionKeys> {
    return {
      onAddGrouping: properties.actions.handleAddGrouping,
      onAddNotes: properties.actions.handleAddNotes,
      onAddShells: properties.actions.handleAddShells,
      onCloseAdd: closeDialogHandler(properties.dialogs.setAddTarget),
      onDuplicate: properties.actions.handleDuplicateNode,
      onEditShell: properties.actions.handleEditShell,
      onMove: properties.actions.handleMoveNode,
      onReplaceNode: properties.actions.handleReplaceNode,
      onSubmitName: properties.actions.submitNameDialog,
    };
  },
  dialogCloseProperties = function dialogCloseProperties(
    properties: ShowcaseScreenLayersProperties,
  ): Pick<
    DialogProperties,
    | "onCloseDuplicate"
    | "onCloseEditShell"
    | "onCloseMove"
    | "onCloseName"
    | "onCloseReplace"
  > {
    return {
      onCloseDuplicate: properties.dialogs.closeDuplicate,
      onCloseEditShell: closeDialogHandler(properties.dialogs.setEditShellId),
      onCloseMove: closeDialogHandler(properties.dialogs.setMoveTargetId),
      onCloseName: closeDialogHandler(properties.dialogs.setNameDialog),
      onCloseReplace: closeDialogHandler(properties.dialogs.setReplaceNodeId),
    };
  },
  ShowcaseScreenDialogsSlot = function ShowcaseScreenDialogsSlot({
    properties,
  }: LayerSlotProperties): JSX.Element {
    return (
      <ShowcaseScreenDialogs
        {...dialogDataProperties(properties)}
        {...dialogActionProperties(properties)}
        {...dialogCloseProperties(properties)}
      />
    );
  },
  overlayViewProperties = function overlayViewProperties(
    properties: ShowcaseScreenLayersProperties,
    showcaseNoteIds: readonly number[],
  ): Pick<OverlayProperties, OverlayViewKeys> {
    return {
      activePreviewItem: properties.preview.activePreviewItem,
      collectionNames: layerCollectionNames(properties),
      presentIndex: properties.preview.presentIndex,
      presentationNotes: properties.preview.presentationNotes,
      previewIndex: properties.preview.previewIndex,
      previewItems: properties.preview.previewItems,
      previewOpen: properties.preview.previewOpen,
      showcaseName: properties.showcaseName,
      showcaseNoteIds,
    };
  },
  overlayDialogProperties = function overlayDialogProperties(
    properties: ShowcaseScreenLayersProperties,
  ): Pick<OverlayProperties, OverlayDialogKeys> {
    return {
      collections: properties.collections,
      confirmDialog: properties.confirmDialog,
      confirmOpen: properties.confirmOpen,
      editingNote: properties.noteEditor.editingNote,
      noteEditorOverlayRef: properties.noteEditor.noteEditorOverlayRef,
      showShortcutsHelp: properties.showShortcutsHelp,
      siblingTrayNode: properties.dialogs.siblingTrayNode,
    };
  },
  overlayDirectActionProperties = function overlayDirectActionProperties(
    properties: ShowcaseScreenLayersProperties,
  ): Pick<OverlayProperties, OverlayDirectActionKeys> {
    return {
      onBrowseAllSiblings: properties.dialogs.browseAllSiblings,
      onCloseNoteEditor: properties.noteEditor.closeNoteEditor,
      onClosePresentation: properties.preview.closePresentation,
      onClosePreview: properties.preview.closeShowcasePreview,
      onCloseSiblingTray: properties.dialogs.closeSiblingTray,
      onGuardNoteEditorExit: properties.noteEditor.guardNoteEditorExit,
      onJumpPreview: properties.preview.jumpShowcasePreview,
      onMovePreview: properties.preview.moveShowcasePreview,
    };
  },
  overlayPreviewActionProperties = function overlayPreviewActionProperties(
    properties: ShowcaseScreenLayersProperties,
  ): Pick<OverlayProperties, OverlayPreviewActionKeys> {
    return {
      onNoteDirtyChange: properties.noteEditor.handleNoteEditorDirtyChange,
      onPreviewEnd: properties.preview.endShowcasePreview,
      onPreviewStart: properties.preview.startShowcasePreview,
      onReplaceSibling: properties.actions.handleSiblingReplace,
      onSelectPreviewSide: properties.preview.selectShowcaseSide,
      onSetPresentIndex: properties.preview.changePresentIndex,
      onShowShortcutsHelp: properties.setShowShortcutsHelp,
    };
  },
  createNoteSavedHandler = function createNoteSavedHandler(
    properties: ShowcaseScreenLayersProperties,
  ): OverlayProperties["onNoteSaved"] {
    return (result): void => {
      void properties.noteEditor.handleNoteSaved(result);
    };
  },
  createOpenCurrentImageHandler = function createOpenCurrentImageHandler(
    properties: ShowcaseScreenLayersProperties,
  ): OverlayProperties["onOpenCurrentImage"] {
    return (node): void => {
      properties.preview.openShowcasePreview(node, "front");
    };
  },
  overlayWrappedProperties = function overlayWrappedProperties(
    properties: ShowcaseScreenLayersProperties,
  ): Pick<OverlayProperties, "onNoteSaved" | "onOpenCurrentImage"> {
    return {
      onNoteSaved: createNoteSavedHandler(properties),
      onOpenCurrentImage: createOpenCurrentImageHandler(properties),
    };
  },
  ShowcaseScreenOverlaysSlot = function ShowcaseScreenOverlaysSlot({
    properties,
  }: LayerSlotProperties): JSX.Element {
    const showcaseNoteIds = useMemo(
      () => collectShowcaseNoteIds(properties.nodes),
      [properties.nodes],
    );
    return (
      <ShowcaseScreenOverlays
        {...overlayViewProperties(properties, showcaseNoteIds)}
        {...overlayDialogProperties(properties)}
        {...overlayDirectActionProperties(properties)}
        {...overlayPreviewActionProperties(properties)}
        {...overlayWrappedProperties(properties)}
      />
    );
  },
  showcaseScreenLayersPartsModule = {
    ShowcaseDragDockSlot,
    ShowcaseScreenDialogsSlot,
    ShowcaseScreenOverlaysSlot,
  };

export default showcaseScreenLayersPartsModule;
