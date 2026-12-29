/* oxlint-disable eslint/capitalized-comments, eslint/max-lines-per-function, typescript/explicit-function-return-type, typescript/prefer-readonly-parameter-types, unicorn-js/no-adjacent-block-comments -- The showcase-screen-properties module keeps the ported React structure and co-located handlers. */
/* Solid port mirrors the React showcase source for behavior parity; jscpd skips the marked cross-app duplicate blocks. */
/* jscpd:ignore-start */
import type { ComponentProps } from "solid-js";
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

const stageModelPropertiesSolid = function stageModelPropertiesSolid(
    /* jscpd:ignore-end */
    modelSolid: ShowcaseScreenModel,
  ): Pick<StageProperties, StageModelKeys> {
    return {
      get actions() {
        return modelSolid.actions;
      },
      get dialogs() {
        return modelSolid.base.dialogs;
      },
      get dnd() {
        return modelSolid.dnd;
      },
      get focusCardAt() {
        return modelSolid.focusCardAt;
      },
      get handleDelete() {
        return modelSolid.handleDelete;
      },
      get name() {
        return modelSolid.base.name;
      },
      get noteEditor() {
        return modelSolid.noteEditor;
      },
      get preview() {
        return modelSolid.preview;
      },
      get tree() {
        return modelSolid.base.tree;
      },
      get view() {
        return modelSolid.base.view;
      },
    };
  },
  stageLayoutPropertiesSolid = function stageLayoutPropertiesSolid(
    modelSolid: Readonly<ShowcaseScreenModel>,
  ): Pick<StageProperties, StageLayoutKeys> {
    return {
      get cardFilter() {
        return modelSolid.base.layout.cardFilter;
      },
      get catalogLayout() {
        return modelSolid.base.layout.catalogLayout;
      },
      get deleting() {
        return modelSolid.base.deleteState.deleting;
      },
      get loadError() {
        return modelSolid.base.tree.loadError;
      },
      get loading() {
        return modelSolid.base.tree.loading;
      },
      get nodes() {
        return modelSolid.base.tree.nodes;
      },
      get photoSize() {
        return modelSolid.base.layout.photoSize;
      },
      get setCardFilter() {
        return modelSolid.base.layout.setCardFilter;
      },
      get setCatalogLayout() {
        return modelSolid.base.layout.setCatalogLayout;
      },
      get setPhotoSize() {
        return modelSolid.base.layout.setPhotoSize;
      },
      get showcase() {
        return modelSolid.base.identity.showcase;
      },
      get showcaseName() {
        return modelSolid.base.identity.showcaseName;
      },
    };
  },
  layerModelPropertiesSolid = function layerModelPropertiesSolid(
    modelSolid: Readonly<ShowcaseScreenModel>,
  ): Pick<LayerProperties, LayerModelKeys> {
    return {
      get actions() {
        return modelSolid.actions;
      },
      get collections() {
        return modelSolid.base.libraries.collections;
      },
      get dialogs() {
        return modelSolid.base.dialogs;
      },
      get dnd() {
        return modelSolid.dnd;
      },
      get nodes() {
        return modelSolid.base.tree.nodes;
      },
      get noteEditor() {
        return modelSolid.noteEditor;
      },
      get preview() {
        return modelSolid.preview;
      },
    };
  },
  layerUiPropertiesSolid = function layerUiPropertiesSolid(
    modelSolid: Readonly<ShowcaseScreenModel>,
  ): Pick<LayerProperties, LayerUiKeys> {
    return {
      get confirmDialog() {
        return modelSolid.base.libraries.dialog;
      },
      get confirmOpen() {
        return modelSolid.base.libraries.confirmOpen;
      },
      get setShowShortcutsHelp() {
        return modelSolid.base.layout.setShowShortcutsHelp;
      },
      get showShortcutsHelp() {
        return modelSolid.base.layout.showShortcutsHelp;
      },
      get showcaseName() {
        return modelSolid.base.identity.showcaseName;
      },
      get view() {
        return modelSolid.base.view;
      },
    };
  },
  showcaseScreenPropertiesSolid = {
    layerModelProperties: layerModelPropertiesSolid,
    layerUiProperties: layerUiPropertiesSolid,
    stageLayoutProperties: stageLayoutPropertiesSolid,
    stageModelProperties: stageModelPropertiesSolid,
  };

export default showcaseScreenPropertiesSolid;
