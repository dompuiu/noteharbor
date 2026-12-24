import type { ComponentProps } from "react";
import type DomainTypes from "../types/domain";
import type ShowcaseCanvas from "./showcase-canvas";
import type ShowcaseScreenStageTypes from "./showcase-screen-stage-types";

type ShowcaseScreenStageProperties =
  ShowcaseScreenStageTypes["ShowcaseScreenStageProperties"];
type GridProperties = ComponentProps<typeof ShowcaseCanvas>["gridProps"];
type GridSimpleKeys =
  | "canDuplicate"
  | "catalogLayout"
  | "onAddGroupingAfter"
  | "onAddNoteAfter"
  | "onAddShellAfter"
  | "onClearCover"
  | "onDragState"
  | "onDuplicate"
  | "onEditNote"
  | "onMove"
  | "onMoveOut"
  | "onOpenGrouping";
type GridSecondaryKeys =
  | "onOpenNote"
  | "onOpenShell"
  | "onOpenSiblings"
  | "onOwnershipToggle"
  | "onRemove"
  | "onRenameGrouping"
  | "onReorder"
  | "onReplaceNote"
  | "onSetCover"
  | "photoSize"
  | "reorderEnabled";
type GridHandlerKeys = "onAdd" | "onEditShell" | "onMoveInto" | "onPresent";
type StageGridSimpleProperties = Pick<GridProperties, GridSimpleKeys>;
type StageGridSecondaryProperties = Pick<GridProperties, GridSecondaryKeys>;
type StageGridHandlerProperties = Pick<GridProperties, GridHandlerKeys>;

const createGridNodeAction = function createGridNodeAction(
    action: (node: DomainTypes.ShowcaseNode) => Promise<void>,
  ): (node: DomainTypes.ShowcaseNode) => void {
    return (node): void => {
      void action(node);
    };
  },
  createGridReorderAction = function createGridReorderAction(
    action: (
      parentId: number | undefined,
      orderedIds: readonly number[],
    ) => Promise<void>,
  ): (parentId: number | undefined, orderedIds: readonly number[]) => void {
    return (parentId, orderedIds): void => {
      void action(parentId, orderedIds);
    };
  },
  stageGridSimpleProperties = function stageGridSimpleProperties(
    properties: ShowcaseScreenStageProperties,
  ): StageGridSimpleProperties {
    const { actions, dialogs } = properties;
    return {
      canDuplicate: dialogs.otherShowcases.length > 0,
      catalogLayout: properties.catalogLayout,
      onAddGroupingAfter: dialogs.addAfter("grouping"),
      onAddNoteAfter: dialogs.addAfter("notes"),
      onAddShellAfter: dialogs.addAfter("catalog"),
      onClearCover: createGridNodeAction(actions.handleClearCover),
      onDragState: properties.dnd.handleDragState,
      onDuplicate: dialogs.openDuplicate,
      onEditNote: properties.noteEditor.openNoteEditor,
      onMove: actions.handleMoveNode,
      onMoveOut: actions.handleMoveOut,
      onOpenGrouping: properties.view.openNode,
    };
  },
  stageGridSecondaryProperties = function stageGridSecondaryProperties(
    properties: ShowcaseScreenStageProperties,
  ): StageGridSecondaryProperties {
    const { actions, dialogs, preview } = properties;
    return {
      onOpenNote: preview.openShowcasePreview,
      onOpenShell: dialogs.openReplaceFinder,
      onOpenSiblings: dialogs.openSiblingTray,
      onOwnershipToggle: actions.handleOwnershipToggle,
      onRemove: createGridNodeAction(actions.handleRemove),
      onRenameGrouping: dialogs.openRename,
      onReorder: createGridReorderAction(actions.handleReorder),
      onReplaceNote: dialogs.openReplaceFinder,
      onSetCover: createGridNodeAction(actions.handleSetCover),
      photoSize: properties.photoSize,
      reorderEnabled: !properties.view.filterActive,
    };
  },
  createGridAddHandler = function createGridAddHandler(
    properties: ShowcaseScreenStageProperties,
  ): (parent: DomainTypes.ShowcaseNode | undefined) => void {
    return (parent): void => {
      properties.dialogs.openAdd(parent);
    };
  },
  createGridEditShellHandler = function createGridEditShellHandler(
    properties: ShowcaseScreenStageProperties,
  ): (node: DomainTypes.ShowcaseNode) => void {
    return (node): void => {
      properties.dialogs.setEditShellId(node.id);
    };
  },
  createGridMoveIntoHandler = function createGridMoveIntoHandler(
    properties: ShowcaseScreenStageProperties,
  ): (node: DomainTypes.ShowcaseNode) => void {
    return (node): void => {
      properties.dialogs.setMoveTargetId(node.id);
    };
  },
  createGridPresentHandler = function createGridPresentHandler(
    properties: ShowcaseScreenStageProperties,
  ): (node: DomainTypes.ShowcaseNode) => void {
    return (node): void => {
      properties.preview.openPresentation(node.id);
    };
  },
  stageGridHandlerProperties = function stageGridHandlerProperties(
    properties: ShowcaseScreenStageProperties,
  ): StageGridHandlerProperties {
    return {
      onAdd: createGridAddHandler(properties),
      onEditShell: createGridEditShellHandler(properties),
      onMoveInto: createGridMoveIntoHandler(properties),
      onPresent: createGridPresentHandler(properties),
    };
  },
  stageGridProperties = function stageGridProperties(
    properties: ShowcaseScreenStageProperties,
  ): GridProperties {
    return {
      ...stageGridSimpleProperties(properties),
      ...stageGridSecondaryProperties(properties),
      ...stageGridHandlerProperties(properties),
    };
  },
  showcaseScreenStageGridModule = {
    stageGridHandlerProperties,
    stageGridProperties,
    stageGridSecondaryProperties,
    stageGridSimpleProperties,
  };

export default showcaseScreenStageGridModule;
