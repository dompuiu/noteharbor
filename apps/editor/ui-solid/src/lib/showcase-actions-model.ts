/* oxlint-disable eslint/max-lines-per-function, eslint/sort-imports, eslint/sort-keys, typescript/explicit-function-return-type, typescript/prefer-readonly-parameter-types -- The showcase-actions-model module keeps the ported React structure and co-located handlers. */
import type DomainTypes from "../types/domain";
import showcaseActionFactoriesModule from "./showcase-action-factories";
import showcaseActionHelpersModule from "./showcase-action-helpers";
import showcaseActionsOwnershipModule from "./showcase-actions-ownership";
import { useLocation, useNavigate } from "@solidjs/router";

interface ShowcaseActionGroupOne {
  readonly handleAddCategory: (nameSolid: string) => Promise<void>;
  readonly handleAddGrouping: (nameSolid: string) => Promise<void>;
  readonly handleAddNotes: (
    noteIdsSolid: readonly number[],
    allNotesSolid: readonly DomainTypes.Note[],
  ) => Promise<void>;
  readonly handleAddShells: (
    entriesSolid: readonly DomainTypes.CatalogEntry[],
  ) => Promise<void>;
  readonly handleMoveCategory: (
    nodeSolid: DomainTypes.ShowcaseNode,
    directionSolid: number,
  ) => Promise<void>;
  readonly handleMoveNode: (
    sourceIdSolid: number,
    parentIdSolid: number | undefined,
    positionSolid: number,
  ) => Promise<boolean>;
  readonly handleMoveOut: (nodeSolid: DomainTypes.ShowcaseNode) => void;
  readonly handleOwnershipToggle: (
    noteSolid: DomainTypes.Note | undefined,
    isOwnedSolid: boolean,
    nodeIdSolid?: number,
  ) => void;
  readonly handleReorder: (
    parentIdSolid: number | undefined,
    orderedIdsSolid: readonly number[],
  ) => Promise<void>;
}

interface ShowcaseActionGroupTwo {
  readonly handleClearCover: (
    groupingNodeSolid: DomainTypes.ShowcaseNode,
  ) => Promise<void>;
  readonly handleDuplicateNode: (
    targetShowcaseIdSolid: number,
    parentIdSolid?: number,
  ) => Promise<void>;
  readonly handleEditShell: (
    entriesSolid: readonly DomainTypes.CatalogEntry[],
  ) => Promise<void>;
  readonly handleRemove: (
    nodeSolid?: DomainTypes.ShowcaseNode,
  ) => Promise<void>;
  readonly handleReplaceNode: (
    noteIdsSolid: readonly number[],
  ) => Promise<void>;
  readonly handleSetCover: (
    noteNodeSolid: DomainTypes.ShowcaseNode,
  ) => Promise<void>;
  readonly handleSiblingReplace: (
    siblingSolid: DomainTypes.Note,
  ) => Promise<void>;
  readonly submitNameDialog: (trimmedSolid: string) => Promise<void>;
}

type ShowcaseActionGroups = ReturnType<
  typeof showcaseActionFactoriesModule.createShowcaseActionGroups
>;

type ShowcaseActionFactoryOptions = Parameters<
  typeof showcaseActionFactoriesModule.createShowcaseActionGroups
>[0];

type ShowcaseActionsTree = ShowcaseActionFactoryOptions["tree"];
type ShowcaseActionsDialogs = ShowcaseActionFactoryOptions["dialogs"];

const { useOwnershipFocus: useOwnershipFocusSolid } =
    showcaseActionsOwnershipModule,
  { createShowcasesRefresher: createShowcasesRefresherSolid } =
    showcaseActionHelpersModule,
  { createShowcaseActionGroups: createShowcaseActionGroupsSolid } =
    showcaseActionFactoriesModule,
  normalizeTreeOptionsSolid = function normalizeTreeOptionsSolid(
    optionsSolid: ShowcaseActionFactoryOptions,
  ): ShowcaseActionsTree {
    return {
      get categories() {
        return optionsSolid.tree.categories;
      },
      get nodes() {
        return optionsSolid.tree.nodes;
      },
      get nodesRef() {
        return optionsSolid.tree.nodesRef;
      },
      get placeCreated() {
        return optionsSolid.tree.placeCreated;
      },
      get refreshCategoryPool() {
        return optionsSolid.tree.refreshCategoryPool;
      },
      get replaceServerNode() {
        return optionsSolid.tree.replaceServerNode;
      },
      get reportActionError() {
        return optionsSolid.tree.reportActionError;
      },
      get setActionError() {
        return optionsSolid.tree.setActionError;
      },
      get setAnnouncement() {
        return optionsSolid.tree.setAnnouncement;
      },
      get setNodes() {
        return optionsSolid.tree.setNodes;
      },
    };
  },
  normalizeDialogsOptionsSolid = function normalizeDialogsOptionsSolid(
    optionsSolid: ShowcaseActionFactoryOptions,
  ): ShowcaseActionsDialogs {
    return {
      get addTarget() {
        return optionsSolid.dialogs.addTarget;
      },
      get duplicateSourceId() {
        return optionsSolid.dialogs.duplicateSourceId;
      },
      get editShellId() {
        return optionsSolid.dialogs.editShellId;
      },
      get nameDialog() {
        return optionsSolid.dialogs.nameDialog;
      },
      get replaceNodeId() {
        return optionsSolid.dialogs.replaceNodeId;
      },
      get setReplaceNodeId() {
        return optionsSolid.dialogs.setReplaceNodeId;
      },
      get setSiblingTrayNodeId() {
        return optionsSolid.dialogs.setSiblingTrayNodeId;
      },
      get siblingTrayNodeId() {
        return optionsSolid.dialogs.siblingTrayNodeId;
      },
    };
  },
  normalizeShowcaseOptionsSolid = function normalizeShowcaseOptionsSolid(
    optionsSolid: ShowcaseActionFactoryOptions,
    treeSolid: ShowcaseActionsTree,
    dialogsSolid: ShowcaseActionsDialogs,
  ): ShowcaseActionFactoryOptions {
    return {
      get cardFilter() {
        return optionsSolid.cardFilter;
      },
      get confirm() {
        return optionsSolid.confirm;
      },
      get displayNode() {
        return optionsSolid.displayNode;
      },
      get loading() {
        return optionsSolid.loading;
      },
      get refreshShowcases() {
        return optionsSolid.refreshShowcases;
      },
      get sectionRef() {
        return optionsSolid.sectionRef;
      },
      get showcaseId() {
        return optionsSolid.showcaseId;
      },
      get showcases() {
        return optionsSolid.showcases;
      },
      get toastHost() {
        return optionsSolid.toastHost;
      },
      dialogs: dialogsSolid,
      tree: treeSolid,
      get urlDrillIds() {
        return optionsSolid.urlDrillIds;
      },
    };
  },
  buildShowcaseActionGroupOneSolid = function buildShowcaseActionGroupOneSolid(
    groupsSolid: ShowcaseActionGroups,
    handleOwnershipToggleSolid: ShowcaseActionGroupOne["handleOwnershipToggle"],
  ): ShowcaseActionGroupOne {
    return {
      handleAddCategory: groupsSolid.categories.handleAddCategory,
      handleAddGrouping: groupsSolid.adds.handleAddGrouping,
      handleAddNotes: groupsSolid.adds.handleAddNotes,
      handleAddShells: groupsSolid.adds.handleAddShells,
      handleMoveCategory: groupsSolid.categories.handleMoveCategory,
      handleMoveNode: groupsSolid.moves.handleMoveNode,
      handleMoveOut: groupsSolid.moves.handleMoveOut,
      handleOwnershipToggle: handleOwnershipToggleSolid,
      handleReorder: groupsSolid.categories.handleReorder,
    };
  },
  buildShowcaseActionGroupTwoSolid = function buildShowcaseActionGroupTwoSolid(
    groupsSolid: ShowcaseActionGroups,
  ): ShowcaseActionGroupTwo {
    return {
      handleClearCover: groupsSolid.items.handleClearCover,
      handleDuplicateNode: groupsSolid.items.handleDuplicateNode,
      handleEditShell: groupsSolid.items.handleEditShell,
      handleRemove: groupsSolid.items.handleRemove,
      handleReplaceNode: groupsSolid.notes.handleReplaceNode,
      handleSetCover: groupsSolid.items.handleSetCover,
      handleSiblingReplace: groupsSolid.notes.handleSiblingReplace,
      submitNameDialog: groupsSolid.categories.submitNameDialog,
    };
  },
  buildShowcaseActionsResultSolid = function buildShowcaseActionsResultSolid(
    groupsSolid: ShowcaseActionGroups,
    handleOwnershipToggleSolid: ShowcaseActionGroupOne["handleOwnershipToggle"],
  ): ShowcaseActionGroupOne & ShowcaseActionGroupTwo {
    return {
      ...buildShowcaseActionGroupOneSolid(
        groupsSolid,
        handleOwnershipToggleSolid,
      ),
      ...buildShowcaseActionGroupTwoSolid(groupsSolid),
    };
  },
  useShowcaseActionsModelSolid = function useShowcaseActionsModelSolid(
    optionsSolid: ShowcaseActionFactoryOptions,
  ): ShowcaseActionGroupOne & ShowcaseActionGroupTwo {
    const navigateSolid = useNavigate(),
      locationSolid = useLocation(),
      treeSolid = normalizeTreeOptionsSolid(optionsSolid),
      dialogsSolid = normalizeDialogsOptionsSolid(optionsSolid),
      actionOptionsSolid = normalizeShowcaseOptionsSolid(
        optionsSolid,
        treeSolid,
        dialogsSolid,
      ),
      locationViewSolid = {
        get hash() {
          return locationSolid.hash;
        },
        get pathname() {
          return locationSolid.pathname;
        },
        get search() {
          return locationSolid.search;
        },
      },
      refreshShowcasesQuietlySolid =
        async function refreshShowcasesQuietlySolid(): Promise<void> {
          await createShowcasesRefresherSolid(optionsSolid.refreshShowcases)();
        },
      groupsSolid = createShowcaseActionGroupsSolid(
        actionOptionsSolid,
        navigateSolid,
        locationViewSolid,
        refreshShowcasesQuietlySolid,
      ),
      ownershipOptionsSolid = {
        get cardFilter() {
          return optionsSolid.cardFilter;
        },
        get loading() {
          return optionsSolid.loading;
        },
        get sectionRef() {
          return optionsSolid.sectionRef;
        },
        tree: treeSolid,
      },
      handleOwnershipToggleSolid = useOwnershipFocusSolid(
        ownershipOptionsSolid,
        groupsSolid.ownership.applyOwnershipToggle,
      );
    return buildShowcaseActionsResultSolid(
      groupsSolid,
      handleOwnershipToggleSolid,
    );
  };

export default useShowcaseActionsModelSolid;
