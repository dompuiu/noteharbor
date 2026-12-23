import showcaseScreenModule, {
  type NameDialogBase,
  type NameDialogState,
} from "./showcase-screen";
import type DomainTypes from "../types/domain";

const { findNodeById } = showcaseScreenModule,
  ADD_CATEGORY_DIALOG: NameDialogBase = {
    initialValue: "",
    label: "Category name",
    submitLabel: "Add category",
    subtitle:
      "Reuse a category from the pool or type a new name; Add category places it in the showcase.",
    suggestionsLabel: "Category suggestions",
    title: "New category",
  },
  renameTitleText = function renameTitleText(isCategory: boolean): string {
    if (isCategory) {
      return "category";
    }
    return "grouping";
  },
  renameSubtitle = function renameSubtitle(isCategory: boolean): string {
    if (isCategory) {
      return "Pick a category from the pool or type a new name. Only this showcase changes.";
    }
    return "The new name is saved immediately.";
  },
  renameSuggestionsLabel = function renameSuggestionsLabel(
    isCategory: boolean,
  ): string | undefined {
    if (isCategory) {
      return "Category suggestions";
    }
    return undefined;
  },
  resolveRenameDialog = function resolveRenameDialog(
    node: DomainTypes.ShowcaseNode,
  ): NameDialogState {
    const isCategory = node.node_type === "category";

    return {
      initialValue: node.name ?? "",
      kind: "rename",
      label: "Name",
      node,
      submitLabel: "Save name",
      subtitle: renameSubtitle(isCategory),
      suggestionsLabel: renameSuggestionsLabel(isCategory),
      title: `Rename ${renameTitleText(isCategory)}`,
    };
  },
  resolveNameDialogSuggestions = function resolveNameDialogSuggestions(
    nameDialog: NameDialogState | undefined,
    availableCategories: readonly DomainTypes.Category[],
  ): readonly DomainTypes.Category[] {
    if (!nameDialog) {
      return [];
    }
    if (
      nameDialog.kind === "add-category" ||
      nameDialog.node.node_type === "category"
    ) {
      return availableCategories;
    }
    return nameDialog.suggestions ?? [];
  },
  findNodeForDialog = function findNodeForDialog(
    nodes: readonly DomainTypes.ShowcaseNode[],
    id: number | undefined,
  ): DomainTypes.ShowcaseNode | undefined {
    if (id === undefined) {
      return undefined;
    }
    return findNodeById(nodes, id);
  },
  showcaseDialogHelpersModule = {
    ADD_CATEGORY_DIALOG,
    findNodeForDialog,
    resolveNameDialogSuggestions,
    resolveRenameDialog,
  };

export default showcaseDialogHelpersModule;
