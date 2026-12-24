import type DomainTypes from "../types/domain";
import showcaseActionFactoriesModule from "./showcase-action-factories";
import showcaseActionHelpersModule from "./showcase-action-helpers";
import showcaseActionsOwnershipModule from "./showcase-actions-ownership";
import { useNavigate } from "react-router-dom";

interface ShowcaseActionGroupOne {
  readonly handleAddCategory: (name: string) => Promise<void>;
  readonly handleAddGrouping: (name: string) => Promise<void>;
  readonly handleAddNotes: (
    noteIds: readonly number[],
    allNotes: readonly DomainTypes.Note[],
  ) => Promise<void>;
  readonly handleAddShells: (
    entries: readonly DomainTypes.CatalogEntry[],
  ) => Promise<void>;
  readonly handleMoveCategory: (
    node: DomainTypes.ShowcaseNode,
    direction: number,
  ) => Promise<void>;
  readonly handleMoveNode: (
    sourceId: number,
    parentId: number | undefined,
    position: number,
  ) => Promise<boolean>;
  readonly handleMoveOut: (node: DomainTypes.ShowcaseNode) => void;
  readonly handleOwnershipToggle: (
    note: DomainTypes.Note | undefined,
    isOwned: boolean,
    nodeId?: number,
  ) => void;
  readonly handleReorder: (
    parentId: number | undefined,
    orderedIds: readonly number[],
  ) => Promise<void>;
}

interface ShowcaseActionGroupTwo {
  readonly handleClearCover: (
    groupingNode: DomainTypes.ShowcaseNode,
  ) => Promise<void>;
  readonly handleDuplicateNode: (
    targetShowcaseId: number,
    parentId?: number,
  ) => Promise<void>;
  readonly handleEditShell: (
    entries: readonly DomainTypes.CatalogEntry[],
  ) => Promise<void>;
  readonly handleRemove: (node?: DomainTypes.ShowcaseNode) => Promise<void>;
  readonly handleReplaceNode: (noteIds: readonly number[]) => Promise<void>;
  readonly handleSetCover: (
    noteNode: DomainTypes.ShowcaseNode,
  ) => Promise<void>;
  readonly handleSiblingReplace: (sibling: DomainTypes.Note) => Promise<void>;
  readonly submitNameDialog: (trimmed: string) => Promise<void>;
}

type ShowcaseActionGroups = ReturnType<
  typeof showcaseActionFactoriesModule.createShowcaseActionGroups
>;

const { useOwnershipFocus } = showcaseActionsOwnershipModule,
  { createShowcasesRefresher } = showcaseActionHelpersModule,
  { createShowcaseActionGroups } = showcaseActionFactoriesModule,
  buildShowcaseActionGroupOne = function buildShowcaseActionGroupOne(
    groups: ShowcaseActionGroups,
    handleOwnershipToggle: ShowcaseActionGroupOne["handleOwnershipToggle"],
  ): ShowcaseActionGroupOne {
    return {
      handleAddCategory: groups.categories.handleAddCategory,
      handleAddGrouping: groups.adds.handleAddGrouping,
      handleAddNotes: groups.adds.handleAddNotes,
      handleAddShells: groups.adds.handleAddShells,
      handleMoveCategory: groups.categories.handleMoveCategory,
      handleMoveNode: groups.moves.handleMoveNode,
      handleMoveOut: groups.moves.handleMoveOut,
      handleOwnershipToggle,
      handleReorder: groups.categories.handleReorder,
    };
  },
  buildShowcaseActionGroupTwo = function buildShowcaseActionGroupTwo(
    groups: ShowcaseActionGroups,
  ): ShowcaseActionGroupTwo {
    return {
      handleClearCover: groups.items.handleClearCover,
      handleDuplicateNode: groups.items.handleDuplicateNode,
      handleEditShell: groups.items.handleEditShell,
      handleRemove: groups.items.handleRemove,
      handleReplaceNode: groups.notes.handleReplaceNode,
      handleSetCover: groups.items.handleSetCover,
      handleSiblingReplace: groups.notes.handleSiblingReplace,
      submitNameDialog: groups.categories.submitNameDialog,
    };
  },
  buildShowcaseActionsResult = function buildShowcaseActionsResult(
    groups: ShowcaseActionGroups,
    handleOwnershipToggle: ShowcaseActionGroupOne["handleOwnershipToggle"],
  ): ShowcaseActionGroupOne & ShowcaseActionGroupTwo {
    return {
      ...buildShowcaseActionGroupOne(groups, handleOwnershipToggle),
      ...buildShowcaseActionGroupTwo(groups),
    };
  },
  useShowcaseActionsModel = function useShowcaseActionsModel(
    options: Parameters<typeof createShowcaseActionGroups>[0],
  ): ShowcaseActionGroupOne & ShowcaseActionGroupTwo {
    const navigate = useNavigate(),
      groups = createShowcaseActionGroups(
        options,
        navigate,
        createShowcasesRefresher(options.refreshShowcases),
      ),
      handleOwnershipToggle = useOwnershipFocus(
        options,
        groups.ownership.applyOwnershipToggle,
      );
    return buildShowcaseActionsResult(groups, handleOwnershipToggle);
  },
  useShowcaseActionsModelModule = {
    useShowcaseActionsModel,
  };

export default useShowcaseActionsModelModule;
