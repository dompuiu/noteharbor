/* oxlint-disable eslint/max-lines-per-function, typescript/explicit-function-return-type -- Items grid binds the showcase reorder controller to the shared grid content. */
import type { JSX } from "@solidjs/web";
import type ShowcaseItemsGridTypes from "./showcase-items-grid-types";
import type ShowcaseReorderController from "../lib/showcase-reorder-controller";
import showcaseItemsGridContentModule from "./showcase-items-grid-content";
import useShowcaseReorder from "../lib/showcase-reorder";

type ShowcaseItemsGridProperties =
  ShowcaseItemsGridTypes["ShowcaseItemsGridProperties"];
type CellGrid = ShowcaseItemsGridTypes["ShowcaseCellGridProperties"];

const { ShowcaseItemsGridContent } = showcaseItemsGridContentModule,
  createCellGridSolid = function createCellGridSolid(
    propertiesSolid: Readonly<ShowcaseItemsGridProperties>,
  ): CellGrid {
    return {
      get canDuplicate(): boolean {
        return propertiesSolid.canDuplicate ?? false;
      },
      get catalogLayout(): string {
        return propertiesSolid.catalogLayout ?? "labels";
      },
      get items() {
        return propertiesSolid.items;
      },
      get onAdd() {
        return propertiesSolid.onAdd;
      },
      get onAddGroupingAfter() {
        return propertiesSolid.onAddGroupingAfter;
      },
      get onAddNoteAfter() {
        return propertiesSolid.onAddNoteAfter;
      },
      get onAddShellAfter() {
        return propertiesSolid.onAddShellAfter;
      },
      get onClearCover() {
        return propertiesSolid.onClearCover;
      },
      get onDragState() {
        return propertiesSolid.onDragState;
      },
      get onDuplicate() {
        return propertiesSolid.onDuplicate;
      },
      get onEditNote() {
        return propertiesSolid.onEditNote;
      },
      get onEditShell() {
        return propertiesSolid.onEditShell;
      },
      get onMove() {
        return propertiesSolid.onMove;
      },
      get onMoveInto() {
        return propertiesSolid.onMoveInto;
      },
      get onMoveOut() {
        return propertiesSolid.onMoveOut;
      },
      get onOpenGrouping() {
        return propertiesSolid.onOpenGrouping;
      },
      get onOpenNote() {
        return propertiesSolid.onOpenNote;
      },
      get onOpenShell() {
        return propertiesSolid.onOpenShell;
      },
      get onOpenSiblings() {
        return propertiesSolid.onOpenSiblings;
      },
      get onOwnershipToggle() {
        return propertiesSolid.onOwnershipToggle;
      },
      get onPresent() {
        return propertiesSolid.onPresent;
      },
      get onRemove() {
        return propertiesSolid.onRemove;
      },
      get onRenameGrouping() {
        return propertiesSolid.onRenameGrouping;
      },
      get onReorder() {
        return propertiesSolid.onReorder;
      },
      get onReplaceNote() {
        return propertiesSolid.onReplaceNote;
      },
      get onSetCover() {
        return propertiesSolid.onSetCover;
      },
      get parent() {
        return propertiesSolid.parent;
      },
      get photoSize(): string {
        return propertiesSolid.photoSize;
      },
      get reorderEnabled(): boolean {
        return propertiesSolid.reorderEnabled ?? true;
      },
    };
  },
  useItemsGridReorderSolid = function useItemsGridReorderSolid(
    propertiesSolid: Readonly<ShowcaseItemsGridProperties>,
  ): ShowcaseReorderController {
    return useShowcaseReorder({
      get nodes() {
        return propertiesSolid.items;
      },
      get onDragState() {
        return propertiesSolid.onDragState;
      },
      get onMove() {
        return (
          sourceIdSolid: number,
          parentIdSolid: number | undefined,
          positionSolid: number,
        ): void => {
          void propertiesSolid.onMove(
            sourceIdSolid,
            parentIdSolid,
            positionSolid,
          );
        };
      },
      get onReorder() {
        return (orderedIdsSolid: readonly number[]): void => {
          propertiesSolid.onReorder(
            propertiesSolid.parent?.id ?? undefined,
            orderedIdsSolid,
          );
        };
      },
    });
  },
  ShowcaseItemsGrid = function ShowcaseItemsGrid(
    properties: Readonly<ShowcaseItemsGridProperties>,
  ): JSX.Element {
    const reorder = useItemsGridReorderSolid(properties),
      grid = createCellGridSolid(properties);
    return <ShowcaseItemsGridContent grid={grid} reorder={reorder} />;
  };

export default ShowcaseItemsGrid;
