/* oxlint-disable eslint/capitalized-comments, eslint/max-lines-per-function, unicorn-js/no-adjacent-block-comments -- The showcase-dialog-derived module keeps the ported React structure and co-located handlers. */
/* Solid port mirrors the React showcase source for behavior parity; jscpd skips the marked cross-app duplicate blocks. */
/* jscpd:ignore-start */
import type DomainTypes from "../types/domain";
import type { NameDialogState } from "./showcase-screen";
import showcaseDialogHelpersModule from "./showcase-dialog-helpers";

interface UseShowcaseDialogDerivedOptions {
  readonly categories: readonly DomainTypes.Category[];
  readonly duplicateSourceId: number | undefined;
  readonly editShellId: number | undefined;
  readonly moveTargetId: number | undefined;
  readonly nameDialog: NameDialogState | undefined;
  readonly nodes: readonly DomainTypes.ShowcaseNode[];
  readonly replaceNodeId: number | undefined;
  readonly showcaseId: number;
  readonly showcases: readonly DomainTypes.Showcase[];
  readonly siblingTrayNodeId: number | undefined;
}

interface ShowcaseDialogDerived {
  readonly duplicateSourceNode: DomainTypes.ShowcaseNode | undefined;
  readonly editShellNode: DomainTypes.ShowcaseNode | undefined;
  readonly moveTargetNode: DomainTypes.ShowcaseNode | undefined;
  readonly nameDialogSuggestions: readonly DomainTypes.Category[];
  readonly otherShowcases: DomainTypes.Showcase[];
  readonly replaceNode: DomainTypes.ShowcaseNode | undefined;
  readonly siblingTrayNode: DomainTypes.ShowcaseNode | undefined;
}

interface PlacedCategoryFilters {
  readonly hasId: (categoryIdSolid: number) => boolean;
  /* jscpd:ignore-end */
  readonly hasName: (categoryNameSolid: string) => boolean;
}

const {
    findNodeForDialog: findNodeForDialogSolid,
    resolveNameDialogSuggestions: resolveNameDialogSuggestionsSolid,
  } = showcaseDialogHelpersModule,
  placedCategoryFiltersSolid = function placedCategoryFiltersSolid(
    nodesSolid: readonly DomainTypes.ShowcaseNode[],
  ): PlacedCategoryFilters {
    const idsSolid = new Set(
        nodesSolid
          .map((nodeSolid) => nodeSolid.category_id)
          .filter((categoryIdSolid) => categoryIdSolid !== undefined),
      ),
      namesSolid = new Set(
        nodesSolid
          .filter((nodeSolid) => nodeSolid.node_type === "category")
          .map((nodeSolid) => (nodeSolid.name ?? "").toLowerCase()),
      );
    return {
      hasId: (categoryIdSolid): boolean => idsSolid.has(categoryIdSolid),
      hasName: (categoryNameSolid): boolean =>
        namesSolid.has(categoryNameSolid),
    };
  },
  isAvailableShowcaseCategorySolid = function isAvailableShowcaseCategorySolid(
    categorySolid: DomainTypes.Category,
    { hasId: hasIdSolid, hasName: hasNameSolid }: PlacedCategoryFilters,
  ): boolean {
    return (
      !hasIdSolid(categorySolid.id) &&
      !hasNameSolid(categorySolid.name.toLowerCase())
    );
  },
  availableShowcaseCategoriesSolid = function availableShowcaseCategoriesSolid(
    optionsSolid: UseShowcaseDialogDerivedOptions,
  ): readonly DomainTypes.Category[] {
    const filtersSolid = placedCategoryFiltersSolid(optionsSolid.nodes),
      availableSolid: DomainTypes.Category[] = [];

    for (const categorySolid of optionsSolid.categories) {
      if (isAvailableShowcaseCategorySolid(categorySolid, filtersSolid)) {
        availableSolid.push(categorySolid);
      }
    }
    return availableSolid;
  },
  dialogNodeSolid = function dialogNodeSolid(
    optionsSolid: UseShowcaseDialogDerivedOptions,
    nodeIdSolid: number | undefined,
  ): DomainTypes.ShowcaseNode | undefined {
    return findNodeForDialogSolid(optionsSolid.nodes, nodeIdSolid);
  },
  // A category name field is a pool picker, whether it creates or renames; a
  // Grouping name field has no pool. Read live so the delete action updates it.
  showcaseDialogDerivedSolid = function showcaseDialogDerivedSolid(
    optionsSolid: UseShowcaseDialogDerivedOptions,
  ): ShowcaseDialogDerived {
    const availableCategoriesSolid =
      availableShowcaseCategoriesSolid(optionsSolid);

    return {
      duplicateSourceNode: dialogNodeSolid(
        optionsSolid,
        optionsSolid.duplicateSourceId,
      ),
      editShellNode: dialogNodeSolid(optionsSolid, optionsSolid.editShellId),
      moveTargetNode: dialogNodeSolid(optionsSolid, optionsSolid.moveTargetId),
      nameDialogSuggestions: resolveNameDialogSuggestionsSolid(
        optionsSolid.nameDialog,
        availableCategoriesSolid,
      ),
      otherShowcases: optionsSolid.showcases.filter(
        (entrySolid) => entrySolid.id !== optionsSolid.showcaseId,
      ),
      replaceNode: dialogNodeSolid(optionsSolid, optionsSolid.replaceNodeId),
      siblingTrayNode: dialogNodeSolid(
        optionsSolid,
        optionsSolid.siblingTrayNodeId,
      ),
    };
  },
  showcaseDialogDerivedModuleSolid = {
    showcaseDialogDerived: showcaseDialogDerivedSolid,
  };

export default showcaseDialogDerivedModuleSolid;
