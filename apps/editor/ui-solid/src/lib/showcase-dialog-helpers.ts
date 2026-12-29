import showcaseScreenModule, {
  type NameDialogBase,
  type NameDialogState,
} from "./showcase-screen";
import type DomainTypes from "../types/domain";

const { findNodeById: findNodeByIdSolid } = showcaseScreenModule,
  ADD_CATEGORY_DIALOGSolid: NameDialogBase = {
    initialValue: "",
    label: "Category name",
    submitLabel: "Add category",
    subtitle:
      "Reuse a category from the pool or type a new name; Add category places it in the showcase.",
    suggestionsLabel: "Category suggestions",
    title: "New category",
  },
  renameTitleTextSolid = function renameTitleTextSolid(
    isCategorySolid: boolean,
  ): string {
    if (isCategorySolid) {
      return "category";
    }
    return "grouping";
  },
  renameSubtitleSolid = function renameSubtitleSolid(
    isCategorySolid: boolean,
  ): string {
    if (isCategorySolid) {
      return "Pick a category from the pool or type a new name. Only this showcase changes.";
    }
    return "The new name is saved immediately.";
  },
  renameSuggestionsLabelSolid = function renameSuggestionsLabelSolid(
    isCategorySolid: boolean,
  ): string | undefined {
    if (isCategorySolid) {
      return "Category suggestions";
    }
    return undefined;
  },
  resolveRenameDialogSolid = function resolveRenameDialogSolid(
    nodeSolid: DomainTypes.ShowcaseNode,
  ): NameDialogState {
    const isCategorySolid = nodeSolid.node_type === "category";

    return {
      initialValue: nodeSolid.name ?? "",
      kind: "rename",
      label: "Name",
      node: nodeSolid,
      submitLabel: "Save name",
      subtitle: renameSubtitleSolid(isCategorySolid),
      suggestionsLabel: renameSuggestionsLabelSolid(isCategorySolid),
      title: `Rename ${renameTitleTextSolid(isCategorySolid)}`,
    };
  },
  resolveNameDialogSuggestionsSolid =
    function resolveNameDialogSuggestionsSolid(
      nameDialogSolid: NameDialogState | undefined,
      availableCategoriesSolid: readonly DomainTypes.Category[],
    ): readonly DomainTypes.Category[] {
      if (!nameDialogSolid) {
        return [];
      }
      if (
        nameDialogSolid.kind === "add-category" ||
        nameDialogSolid.node.node_type === "category"
      ) {
        return availableCategoriesSolid;
      }
      return nameDialogSolid.suggestions ?? [];
    },
  findNodeForDialogSolid = function findNodeForDialogSolid(
    nodesSolid: readonly DomainTypes.ShowcaseNode[],
    idSolid: number | undefined,
  ): DomainTypes.ShowcaseNode | undefined {
    if (idSolid === undefined) {
      return undefined;
    }
    return findNodeByIdSolid(nodesSolid, idSolid);
  },
  showcaseDialogHelpersModuleSolid = {
    ADD_CATEGORY_DIALOG: ADD_CATEGORY_DIALOGSolid,
    findNodeForDialog: findNodeForDialogSolid,
    resolveNameDialogSuggestions: resolveNameDialogSuggestionsSolid,
    resolveRenameDialog: resolveRenameDialogSolid,
  };

export default showcaseDialogHelpersModuleSolid;
