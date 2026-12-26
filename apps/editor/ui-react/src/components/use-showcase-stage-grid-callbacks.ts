import { type ComponentProps, useLayoutEffect, useMemo, useRef } from "react";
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
type StageReference = LockedReferenceObject<ShowcaseScreenStageProperties>;
type GridAdd = Pick<
  GridCallbacks,
  "onAdd" | "onAddGroupingAfter" | "onAddNoteAfter"
>;
type GridAddTail = Pick<
  GridCallbacks,
  "onAddShellAfter" | "onClearCover" | "onDragState"
>;
type GridEdit = Pick<
  GridCallbacks,
  "onDuplicate" | "onEditNote" | "onEditShell"
>;
type GridMove = Pick<GridCallbacks, "onMove" | "onMoveInto" | "onMoveOut">;
type GridOpen = Pick<
  GridCallbacks,
  "onOpenGrouping" | "onOpenNote" | "onOpenShell"
>;
type GridSibling = Pick<
  GridCallbacks,
  "onOpenSiblings" | "onOwnershipToggle" | "onPresent"
>;
type GridOwnership = Pick<
  GridCallbacks,
  "onRemove" | "onRenameGrouping" | "onReorder"
>;
type GridCover = Pick<GridCallbacks, "onReplaceNote" | "onSetCover">;
type GridFirstHalf = GridAdd & GridAddTail & GridEdit & GridMove;
type GridSecondHalf = GridOpen & GridSibling & GridOwnership & GridCover;
type MoveNodeHandler = GridCallbacks["onMove"];

const useLatestStageProperties = function useLatestStageProperties(
    properties: Readonly<ShowcaseScreenStageProperties>,
  ): StageReference {
    const reference = useRef(properties);
    useLayoutEffect(() => {
      Reflect.set(reference, "current", properties);
    });
    return reference;
  },
  canMoveGridNode = async function canMoveGridNode(
    reference: StageReference,
    input: Readonly<Parameters<MoveNodeHandler>>,
  ): Promise<boolean> {
    return reference.current.actions.handleMoveNode(...input);
  },
  useGridAdd = function useGridAdd(reference: StageReference): GridAdd {
    return useMemo(() => {
      const returnValue: GridAdd = {
        onAdd: (parent): void => {
          reference.current.dialogs.openAdd(parent);
        },
        onAddGroupingAfter: (parent, node): void => {
          reference.current.dialogs.addAfter("grouping")(parent, node);
        },
        onAddNoteAfter: (parent, node): void => {
          reference.current.dialogs.addAfter("notes")(parent, node);
        },
      };
      return returnValue;
    }, [reference]);
  },
  useGridAddTail = function useGridAddTail(
    reference: StageReference,
  ): GridAddTail {
    return useMemo(() => {
      const returnValue: GridAddTail = {
        onAddShellAfter: (parent, node): void => {
          reference.current.dialogs.addAfter("catalog")(parent, node);
        },
        onClearCover: (node): void => {
          void reference.current.actions.handleClearCover(node);
        },
        onDragState: (state): void => {
          reference.current.dnd.handleDragState(state);
        },
      };
      return returnValue;
    }, [reference]);
  },
  useGridEdit = function useGridEdit(reference: StageReference): GridEdit {
    return useMemo(() => {
      const returnValue: GridEdit = {
        onDuplicate: (node): void => {
          reference.current.dialogs.openDuplicate(node);
        },
        onEditNote: (note, nodeId): void => {
          reference.current.noteEditor.openNoteEditor(note, nodeId);
        },
        onEditShell: (node): void => {
          reference.current.dialogs.setEditShellId(node.id);
        },
      };
      return returnValue;
    }, [reference]);
  },
  useGridMove = function useGridMove(reference: StageReference): GridMove {
    return useMemo(() => {
      const returnValue: GridMove = {
        onMove: async (sourceId, parentId, position): Promise<boolean> =>
          canMoveGridNode(reference, [sourceId, parentId, position]),
        onMoveInto: (node): void => {
          reference.current.dialogs.setMoveTargetId(node.id);
        },
        onMoveOut: (node): void => {
          reference.current.actions.handleMoveOut(node);
        },
      };
      return returnValue;
    }, [reference]);
  },
  useGridOpen = function useGridOpen(reference: StageReference): GridOpen {
    return useMemo(() => {
      const returnValue: GridOpen = {
        onOpenGrouping: (node): void => {
          reference.current.view.openNode(node);
        },
        onOpenNote: (node, side): void => {
          reference.current.preview.openShowcasePreview(node, side);
        },
        onOpenShell: (node): void => {
          reference.current.dialogs.openReplaceFinder(node);
        },
      };
      return returnValue;
    }, [reference]);
  },
  useGridSibs = function useGridSibs(reference: StageReference): GridSibling {
    return useMemo(() => {
      const returnValue: GridSibling = {
        onOpenSiblings: (node): void => {
          reference.current.dialogs.openSiblingTray(node);
        },
        onOwnershipToggle: (note, isOwned, nodeId): void => {
          const { actions } = reference.current;
          actions.handleOwnershipToggle(note, isOwned, nodeId);
        },
        onPresent: (node): void => {
          reference.current.preview.openPresentation(node.id);
        },
      };
      return returnValue;
    }, [reference]);
  },
  useGridOwn = function useGridOwn(reference: StageReference): GridOwnership {
    return useMemo(() => {
      const returnValue: GridOwnership = {
        onRemove: (node): void => {
          void reference.current.actions.handleRemove(node);
        },
        onRenameGrouping: (node): void => {
          reference.current.dialogs.openRename(node);
        },
        onReorder: (parentId, orderedIds): void => {
          void reference.current.actions.handleReorder(parentId, orderedIds);
        },
      };
      return returnValue;
    }, [reference]);
  },
  useGridCover = function useGridCover(reference: StageReference): GridCover {
    return useMemo(() => {
      const returnValue: GridCover = {
        onReplaceNote: (node): void => {
          reference.current.dialogs.openReplaceFinder(node);
        },
        onSetCover: (node): void => {
          void reference.current.actions.handleSetCover(node);
        },
      };
      return returnValue;
    }, [reference]);
  },
  useGridFirstHalf = function useGridFirstHalf(
    reference: StageReference,
  ): GridFirstHalf {
    const add = useGridAdd(reference),
      addTail = useGridAddTail(reference),
      edit = useGridEdit(reference),
      move = useGridMove(reference);
    return useMemo(
      () => ({ ...add, ...addTail, ...edit, ...move }),
      [add, addTail, edit, move],
    );
  },
  useGridSecondHalf = function useGridSecondHalf(
    reference: StageReference,
  ): GridSecondHalf {
    const open = useGridOpen(reference),
      sibling = useGridSibs(reference),
      ownership = useGridOwn(reference),
      cover = useGridCover(reference);
    return useMemo(
      () => ({ ...open, ...sibling, ...ownership, ...cover }),
      [open, sibling, ownership, cover],
    );
  },
  useStageGridCallbacks = function useStageGridCallbacks(
    properties: Readonly<ShowcaseScreenStageProperties>,
  ): GridCallbacks {
    const reference = useLatestStageProperties(properties),
      firstHalf = useGridFirstHalf(reference),
      secondHalf = useGridSecondHalf(reference),
      callbacks = useMemo(
        () => ({ ...firstHalf, ...secondHalf }),
        [firstHalf, secondHalf],
      );
    return callbacks;
  },
  showcaseStageGridCallbacksModule = {
    useLatestStageProperties,
    useStageGridCallbacks,
  };

// eslint-disable-next-line import/no-named-export -- Named type exports keep helpers typed across modules.
export type { GridCallbacks };
export default showcaseStageGridCallbacksModule;
