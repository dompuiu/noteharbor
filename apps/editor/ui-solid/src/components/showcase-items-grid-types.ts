/* oxlint-disable eslint/capitalized-comments, unicorn-js/no-adjacent-block-comments -- The showcase-items-grid-types module keeps the ported React structure and co-located handlers. */
/* Solid port mirrors the React showcase source for behavior parity; jscpd skips the marked cross-app duplicate blocks. */
/* jscpd:ignore-start */
import type DomainTypes from "../types/domain";
import type ShowcaseGridActionProperties from "../types/showcase";
import type ShowcaseReorderController from "../lib/showcase-reorder-controller";

interface ShowcaseItemsGridProperties extends ShowcaseGridActionProperties {
  readonly parent: DomainTypes.ShowcaseNode | undefined;
  readonly items: readonly DomainTypes.ShowcaseNode[];
  readonly onRenameGrouping: (node: DomainTypes.ShowcaseNode) => void;
}

interface ShowcaseCellGridProperties extends ShowcaseItemsGridProperties {
  readonly canDuplicate: boolean;
  readonly catalogLayout: string;
  readonly reorderEnabled: boolean;
}

interface ShowcaseItemsGridContentProperties {
  readonly grid: ShowcaseCellGridProperties;
  readonly reorder: ShowcaseReorderController;
}

interface ShowcaseNodeMenuFlags {
  readonly isGrouping?: boolean;
  readonly isShell?: boolean;
}

interface ShowcaseNodeMenuProperties {
  readonly flags: ShowcaseNodeMenuFlags;
  readonly grid: ShowcaseCellGridProperties;
  readonly node: DomainTypes.ShowcaseNode;
}

interface ShowcaseCardContentProperties {
  readonly grid: ShowcaseCellGridProperties;
  readonly grip: ReadonlyContent;
  readonly menu: ReadonlyContent;
  readonly node: DomainTypes.ShowcaseNode;
}

type ReorderActions = ShowcaseReorderController["actions"];
type ReorderDropTarget = NonNullable<ShowcaseReorderController["dropTarget"]>;
type ReorderDrawerTarget = NonNullable<
  ShowcaseReorderController["drawerTarget"]
>;
type ReorderPlacement = ReorderDropTarget["placement"];

interface ShowcaseGridItemProperties {
  readonly actions: ReorderActions;
  readonly drawerDraggedId: number | undefined;
  readonly drawerTarget: ReorderDrawerTarget | undefined;
  readonly dropPlacement: ReorderPlacement | undefined;
  readonly grid: ShowcaseCellGridProperties;
  readonly isDragged: boolean;
  readonly isDrawerOpen: boolean;
  readonly isSpringing: boolean;
  readonly node: DomainTypes.ShowcaseNode;
}

export default interface ShowcaseItemsGridTypes {
  readonly ShowcaseItemsGridProperties: ShowcaseItemsGridProperties;
  readonly ShowcaseCellGridProperties: ShowcaseCellGridProperties;
  readonly ShowcaseItemsGridContentProperties: ShowcaseItemsGridContentProperties;
  readonly ShowcaseNodeMenuFlags: ShowcaseNodeMenuFlags;
  readonly ShowcaseNodeMenuProperties: ShowcaseNodeMenuProperties;
  readonly ShowcaseCardContentProperties: ShowcaseCardContentProperties;
  readonly ShowcaseGridItemProperties: ShowcaseGridItemProperties;
  readonly ReorderActions: ReorderActions;
  readonly ReorderDropTarget: ReorderDropTarget;
  readonly ReorderDrawerTarget: ReorderDrawerTarget;
  readonly ReorderPlacement: ReorderPlacement;
}
/* jscpd:ignore-end */
