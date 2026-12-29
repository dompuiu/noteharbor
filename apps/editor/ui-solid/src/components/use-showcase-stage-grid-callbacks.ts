/* oxlint-disable eslint/arrow-body-style, eslint/max-lines-per-function, typescript/prefer-readonly-parameter-types -- Stage grid callbacks adapt the stage model to the canvas grid action contract. */
import { type ComponentProps, createEffect } from "solid-js";
import type ShowcaseCanvas from "./showcase-canvas";
import type ShowcaseScreenStageTypes from "./showcase-screen-stage-types";

type ShowcaseScreenStageProperties =
  ShowcaseScreenStageTypes["ShowcaseScreenStageProperties"];
type CanvasProperties = ComponentProps<typeof ShowcaseCanvas>;
type GridProperties = CanvasProperties["gridProps"];
type GridCallbacks = Pick<
  GridProperties,
  | "onAdd"
  | "onAddGroupingAfter"
  | "onAddNoteAfter"
  | "onAddShellAfter"
  | "onClearCover"
  | "onDragState"
  | "onDuplicate"
  | "onEditNote"
  | "onEditShell"
  | "onMove"
  | "onMoveInto"
  | "onMoveOut"
  | "onOpenGrouping"
  | "onOpenNote"
  | "onOpenShell"
  | "onOpenSiblings"
  | "onOwnershipToggle"
  | "onPresent"
  | "onRemove"
  | "onRenameGrouping"
  | "onReorder"
  | "onReplaceNote"
  | "onSetCover"
>;

interface StageHandlerSnapshot {
  readonly actions: ShowcaseScreenStageProperties["actions"];
  readonly dialogs: ShowcaseScreenStageProperties["dialogs"];
  readonly dnd: ShowcaseScreenStageProperties["dnd"];
  readonly noteEditor: ShowcaseScreenStageProperties["noteEditor"];
  readonly preview: ShowcaseScreenStageProperties["preview"];
  readonly view: ShowcaseScreenStageProperties["view"];
}

const useLatestStageHandlers = function useLatestStageHandlers(
    properties: Readonly<ShowcaseScreenStageProperties>,
  ): LockedReferenceObject<StageHandlerSnapshot | undefined> {
    const reference: LockedReferenceObject<StageHandlerSnapshot | undefined> = {
      current: undefined,
    };
    createEffect(
      () => {
        return {
          actions: properties.actions,
          dialogs: properties.dialogs,
          dnd: properties.dnd,
          noteEditor: properties.noteEditor,
          preview: properties.preview,
          view: properties.view,
        };
      },
      (snapshotSolid): void => {
        reference.current = snapshotSolid;
      },
    );
    return reference;
  },
  useStageGridCallbacks = function useStageGridCallbacks(
    properties: Readonly<ShowcaseScreenStageProperties>,
  ): GridCallbacks {
    const reference = useLatestStageHandlers(properties);
    return {
      onAdd: (parent): void => {
        reference.current?.dialogs.openAdd(parent);
      },
      onAddGroupingAfter: (parent, node): void => {
        reference.current?.dialogs.addAfter("grouping")(parent, node);
      },
      onAddNoteAfter: (parent, node): void => {
        reference.current?.dialogs.addAfter("notes")(parent, node);
      },
      onAddShellAfter: (parent, node): void => {
        reference.current?.dialogs.addAfter("catalog")(parent, node);
      },
      onClearCover: (node): void => {
        void reference.current?.actions.handleClearCover(node);
      },
      onDragState: (state): void => {
        reference.current?.dnd.handleDragState(state);
      },
      onDuplicate: (node): void => {
        reference.current?.dialogs.openDuplicate(node);
      },
      onEditNote: (note, nodeId): void => {
        reference.current?.noteEditor.openNoteEditor(note, nodeId);
      },
      onEditShell: (node): void => {
        reference.current?.dialogs.setEditShellId(node.id);
      },
      onMove: async (sourceId, parentId, position): Promise<boolean> => {
        if (!reference.current) {
          return false;
        }
        return reference.current.actions.handleMoveNode(
          sourceId,
          parentId,
          position,
        );
      },
      onMoveInto: (node): void => {
        reference.current?.dialogs.setMoveTargetId(node.id);
      },
      onMoveOut: (node): void => {
        reference.current?.actions.handleMoveOut(node);
      },
      onOpenGrouping: (node): void => {
        reference.current?.view.openNode(node);
      },
      onOpenNote: (node, side): void => {
        reference.current?.preview.openShowcasePreview(node, side);
      },
      onOpenShell: (node): void => {
        reference.current?.dialogs.openReplaceFinder(node);
      },
      onOpenSiblings: (node): void => {
        reference.current?.dialogs.openSiblingTray(node);
      },
      onOwnershipToggle: (note, isOwned, nodeId): void => {
        reference.current?.actions.handleOwnershipToggle(note, isOwned, nodeId);
      },
      onPresent: (node): void => {
        reference.current?.preview.openPresentation(node.id);
      },
      onRemove: (node): void => {
        void reference.current?.actions.handleRemove(node);
      },
      onRenameGrouping: (node): void => {
        reference.current?.dialogs.openRename(node);
      },
      onReorder: (parentId, orderedIds): void => {
        void reference.current?.actions.handleReorder(parentId, orderedIds);
      },
      onReplaceNote: (node): void => {
        reference.current?.dialogs.openReplaceFinder(node);
      },
      onSetCover: (node): void => {
        void reference.current?.actions.handleSetCover(node);
      },
    };
  },
  showcaseStageGridCallbacksModule = {
    useLatestStageHandlers,
    useStageGridCallbacks,
  };

export default showcaseStageGridCallbacksModule;
