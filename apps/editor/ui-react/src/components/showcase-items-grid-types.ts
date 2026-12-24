import type DomainTypes from "../types/domain";
import type ShowcaseGridActionProperties from "../types/showcase";
import type ShowcaseReorderController from "../lib/showcase-reorder-controller";

interface ShowcaseItemsGridProperties extends ShowcaseGridActionProperties {
  readonly parent: DomainTypes.ShowcaseNode | undefined;
  readonly items: readonly DomainTypes.ShowcaseNode[];
  readonly onRenameGrouping: (node: DomainTypes.ShowcaseNode) => void;
}

interface ShowcaseItemsGridContentProperties extends ShowcaseItemsGridProperties {
  readonly canDuplicate: boolean;
  readonly catalogLayout: string;
  readonly reorderEnabled: boolean;
  readonly reorder: ShowcaseReorderController;
}

interface ShowcaseNodeMenuFlags {
  readonly isGrouping?: boolean;
  readonly isShell?: boolean;
}

interface ShowcaseNodeMenuProperties {
  readonly flags: ShowcaseNodeMenuFlags;
  readonly grid: ShowcaseItemsGridContentProperties;
  readonly node: DomainTypes.ShowcaseNode;
}

interface ShowcaseCellProperties {
  readonly grid: ShowcaseItemsGridContentProperties;
  readonly node: DomainTypes.ShowcaseNode;
}

interface ShowcaseNodeDrawerProperties {
  readonly node: DomainTypes.ShowcaseNode;
  readonly reorder: ShowcaseReorderController;
}

interface ShowcaseCardContentProperties {
  readonly grid: ShowcaseItemsGridContentProperties;
  readonly grip: LockedReactNode;
  readonly menu: LockedReactNode;
  readonly node: DomainTypes.ShowcaseNode;
}

interface ShowcaseCellContentProperties {
  readonly grid: ShowcaseItemsGridContentProperties;
  readonly label: string | undefined;
  readonly menu: LockedReactNode;
  readonly node: DomainTypes.ShowcaseNode;
}

interface ShowcaseGroupingCellContentProperties extends ShowcaseCellContentProperties {
  readonly isSpringing: boolean;
}

export default interface ShowcaseItemsGridTypes {
  readonly ShowcaseItemsGridProperties: ShowcaseItemsGridProperties;
  readonly ShowcaseItemsGridContentProperties: ShowcaseItemsGridContentProperties;
  readonly ShowcaseNodeMenuFlags: ShowcaseNodeMenuFlags;
  readonly ShowcaseNodeMenuProperties: ShowcaseNodeMenuProperties;
  readonly ShowcaseCellProperties: ShowcaseCellProperties;
  readonly ShowcaseNodeDrawerProperties: ShowcaseNodeDrawerProperties;
  readonly ShowcaseCardContentProperties: ShowcaseCardContentProperties;
  readonly ShowcaseCellContentProperties: ShowcaseCellContentProperties;
  readonly ShowcaseGroupingCellContentProperties: ShowcaseGroupingCellContentProperties;
}
