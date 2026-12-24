import type { ComponentProps } from "react";
import type ShowcaseScreenLayers from "./showcase-screen-layers";
import type ShowcaseScreenModelTypes from "./showcase-screen-model-types";
import type ShowcaseScreenStage from "./showcase-screen-stage";

type ShowcaseScreenModel = ShowcaseScreenModelTypes["ShowcaseScreenModel"];
type StageProperties = ComponentProps<typeof ShowcaseScreenStage>;
type LayerProperties = ComponentProps<typeof ShowcaseScreenLayers>;
type StageModelKeys =
  | "actions"
  | "dialogs"
  | "dnd"
  | "focusCardAt"
  | "handleDelete"
  | "name"
  | "noteEditor"
  | "preview"
  | "tree"
  | "view";
type StageLayoutKeys =
  | "cardFilter"
  | "catalogLayout"
  | "deleting"
  | "loadError"
  | "loading"
  | "nodes"
  | "photoSize"
  | "setCardFilter"
  | "setCatalogLayout"
  | "setPhotoSize"
  | "showcase"
  | "showcaseName";
type LayerModelKeys =
  | "actions"
  | "collections"
  | "dialogs"
  | "dnd"
  | "nodes"
  | "noteEditor"
  | "preview";
type LayerUiKeys =
  | "confirmDialog"
  | "confirmOpen"
  | "setShowShortcutsHelp"
  | "showShortcutsHelp"
  | "showcaseName"
  | "view";

const stageModelProperties = function stageModelProperties(
    model: ShowcaseScreenModel,
  ): Pick<StageProperties, StageModelKeys> {
    return {
      actions: model.actions,
      dialogs: model.base.dialogs,
      dnd: model.dnd,
      focusCardAt: model.focusCardAt,
      handleDelete: model.handleDelete,
      name: model.base.name,
      noteEditor: model.noteEditor,
      preview: model.preview,
      tree: model.base.tree,
      view: model.base.view,
    };
  },
  stageLayoutProperties = function stageLayoutProperties(
    model: LockNode<ShowcaseScreenModel>,
  ): Pick<StageProperties, StageLayoutKeys> {
    return {
      cardFilter: model.base.layout.cardFilter,
      catalogLayout: model.base.layout.catalogLayout,
      deleting: model.base.deleteState.deleting,
      loadError: model.base.tree.loadError,
      loading: model.base.tree.loading,
      nodes: model.base.tree.nodes,
      photoSize: model.base.layout.photoSize,
      setCardFilter: model.base.layout.setCardFilter,
      setCatalogLayout: model.base.layout.setCatalogLayout,
      setPhotoSize: model.base.layout.setPhotoSize,
      showcase: model.base.identity.showcase,
      showcaseName: model.base.identity.showcaseName,
    };
  },
  layerModelProperties = function layerModelProperties(
    model: LockNode<ShowcaseScreenModel>,
  ): Pick<LayerProperties, LayerModelKeys> {
    return {
      actions: model.actions,
      collections: model.base.libraries.collections,
      dialogs: model.base.dialogs,
      dnd: model.dnd,
      nodes: model.base.tree.nodes,
      noteEditor: model.noteEditor,
      preview: model.preview,
    };
  },
  layerUiProperties = function layerUiProperties(
    model: LockNode<ShowcaseScreenModel>,
  ): Pick<LayerProperties, LayerUiKeys> {
    return {
      confirmDialog: model.base.libraries.dialog,
      confirmOpen: model.base.libraries.confirmOpen,
      setShowShortcutsHelp: model.base.layout.setShowShortcutsHelp,
      showShortcutsHelp: model.base.layout.showShortcutsHelp,
      showcaseName: model.base.identity.showcaseName,
      view: model.base.view,
    };
  },
  showcaseScreenProperties = {
    layerModelProperties,
    layerUiProperties,
    stageLayoutProperties,
    stageModelProperties,
  };

export default showcaseScreenProperties;
