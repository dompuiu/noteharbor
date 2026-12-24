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
  readonly hasId: (categoryId: number) => boolean;
  readonly hasName: (categoryName: string) => boolean;
}

const { findNodeForDialog, resolveNameDialogSuggestions } =
    showcaseDialogHelpersModule,
  placedCategoryFilters = function placedCategoryFilters(
    nodes: readonly DomainTypes.ShowcaseNode[],
  ): PlacedCategoryFilters {
    const ids = new Set(
        nodes
          .map((node) => node.category_id)
          .filter((categoryId) => categoryId !== undefined),
      ),
      names = new Set(
        nodes
          .filter((node) => node.node_type === "category")
          .map((node) => (node.name ?? "").toLowerCase()),
      );
    return {
      hasId: (categoryId): boolean => ids.has(categoryId),
      hasName: (categoryName): boolean => names.has(categoryName),
    };
  },
  isAvailableShowcaseCategory = function isAvailableShowcaseCategory(
    category: DomainTypes.Category,
    { hasId, hasName }: PlacedCategoryFilters,
  ): boolean {
    return !hasId(category.id) && !hasName(category.name.toLowerCase());
  },
  availableShowcaseCategories = function availableShowcaseCategories(
    options: UseShowcaseDialogDerivedOptions,
  ): readonly DomainTypes.Category[] {
    const filters = placedCategoryFilters(options.nodes),
      available: DomainTypes.Category[] = [];

    for (const category of options.categories) {
      if (isAvailableShowcaseCategory(category, filters)) {
        available.push(category);
      }
    }
    return available;
  },
  dialogNode = function dialogNode(
    options: UseShowcaseDialogDerivedOptions,
    nodeId: number | undefined,
  ): DomainTypes.ShowcaseNode | undefined {
    return findNodeForDialog(options.nodes, nodeId);
  },
  // A category name field is a pool picker, whether it creates or renames; a
  // Grouping name field has no pool. Read live so the delete action updates it.
  showcaseDialogDerived = function showcaseDialogDerived(
    options: UseShowcaseDialogDerivedOptions,
  ): ShowcaseDialogDerived {
    const availableCategories = availableShowcaseCategories(options);

    return {
      duplicateSourceNode: dialogNode(options, options.duplicateSourceId),
      editShellNode: dialogNode(options, options.editShellId),
      moveTargetNode: dialogNode(options, options.moveTargetId),
      nameDialogSuggestions: resolveNameDialogSuggestions(
        options.nameDialog,
        availableCategories,
      ),
      otherShowcases: options.showcases.filter(
        (entry) => entry.id !== options.showcaseId,
      ),
      replaceNode: dialogNode(options, options.replaceNodeId),
      siblingTrayNode: dialogNode(options, options.siblingTrayNodeId),
    };
  },
  showcaseDialogDerivedModule = {
    showcaseDialogDerived,
  };

export default showcaseDialogDerivedModule;
