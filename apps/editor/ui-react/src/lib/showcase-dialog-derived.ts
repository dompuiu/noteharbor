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

const { findNodeForDialog, resolveNameDialogSuggestions } =
    showcaseDialogHelpersModule,
  showcaseDialogDerived = function showcaseDialogDerived({
    categories,
    duplicateSourceId,
    editShellId,
    moveTargetId,
    nameDialog,
    nodes,
    replaceNodeId,
    showcaseId,
    showcases,
    siblingTrayNodeId,
  }: UseShowcaseDialogDerivedOptions): {
    duplicateSourceNode: DomainTypes.ShowcaseNode | undefined;
    editShellNode: DomainTypes.ShowcaseNode | undefined;
    moveTargetNode: DomainTypes.ShowcaseNode | undefined;
    nameDialogSuggestions: readonly DomainTypes.Category[];
    otherShowcases: DomainTypes.Showcase[];
    replaceNode: DomainTypes.ShowcaseNode | undefined;
    siblingTrayNode: DomainTypes.ShowcaseNode | undefined;
  } {
    const replaceNode = findNodeForDialog(nodes, replaceNodeId),
      siblingTrayNode = findNodeForDialog(nodes, siblingTrayNodeId),
      editShellNode = findNodeForDialog(nodes, editShellId),
      moveTargetNode = findNodeForDialog(nodes, moveTargetId),
      duplicateSourceNode = findNodeForDialog(nodes, duplicateSourceId),
      otherShowcases = showcases.filter((entry) => entry.id !== showcaseId),
      placedCategoryIds = new Set(
        nodes
          .map((node) => node.category_id)
          .filter((categoryId) => categoryId !== undefined),
      ),
      placedCategoryNames = new Set(
        nodes
          .filter((node) => node.node_type === "category")
          .map((node) => (node.name ?? "").toLowerCase()),
      ),
      availableCategories = categories.filter((category) => {
        const isReturnValue =
          !placedCategoryIds.has(category.id) &&
          !placedCategoryNames.has(category.name.toLowerCase());
        return isReturnValue;
      }),
      // A category name field is a pool picker, whether it creates or renames; a
      // Grouping name field has no pool. Read live so the delete action updates it.
      nameDialogSuggestions = resolveNameDialogSuggestions(
        nameDialog,
        availableCategories,
      );

    return {
      duplicateSourceNode,
      editShellNode,
      moveTargetNode,
      nameDialogSuggestions,
      otherShowcases,
      replaceNode,
      siblingTrayNode,
    };
  },
  showcaseDialogDerivedModule = {
    showcaseDialogDerived,
  };

export default showcaseDialogDerivedModule;
