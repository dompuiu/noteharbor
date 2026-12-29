/* oxlint-disable eslint/capitalized-comments, typescript/prefer-readonly-parameter-types, typescript/strict-void-return, unicorn-js/no-adjacent-block-comments -- The showcase-screen-stage-properties module keeps the ported React structure and co-located handlers. */
/* Solid port mirrors the React showcase source for behavior parity; jscpd skips the marked cross-app duplicate blocks. */
/* jscpd:ignore-start */
import type { ComponentProps } from "solid-js";
import type ShowcaseCanvas from "./showcase-canvas";
import type ShowcaseFilterRail from "./showcase-filter-rail";
import type ShowcaseScreenStageTypes from "./showcase-screen-stage-types";
import catalogLayoutModule from "../lib/catalog-layout";
import photoSizeModule from "../lib/photo-size";
import showcaseScreenHelpersModule from "./showcase-screen-helpers";

type ShowcaseScreenStageProperties =
  ShowcaseScreenStageTypes["ShowcaseScreenStageProperties"];
type FilterRailProperties = ComponentProps<typeof ShowcaseFilterRail>;
type CanvasProperties = ComponentProps<typeof ShowcaseCanvas>;
type GridProperties = CanvasProperties["gridProps"];
type FilterDataKeys =
  | "cardFilter"
  | "catalogLayout"
  | "levelTotals"
  | "meterAria"
  | "ownedPercent"
  | "photoSize"
  | "slideshowReady"
  | "slideshowTitle";
type FilterHandlerKeys =
  | "onChangeCardFilter"
  | "onChangeCatalogLayout"
  | "onChangePhotoSize"
  | "onFocusFirstCard"
  | "onOpenPresentation";
type CanvasDataKeys =
  | "activeFilter"
  | "displayNode"
  | "displayPath"
  | "filterEmpty"
  | "filteredDisplayChildren"
  | "gridProps"
  | "isRootExpanded"
  | "nodes"
  | "showcaseName"
  | "showEmpty";

const { isCatalogLayout: isCatalogLayoutSolid } = catalogLayoutModule,
  /* jscpd:ignore-end */
  { isPhotoSize: isPhotoSizeSolid } = photoSizeModule,
  { slideshowTitleFor: slideshowTitleForSolid } = showcaseScreenHelpersModule,
  createPhotoSizeChangeHandlerSolid =
    function createPhotoSizeChangeHandlerSolid(
      propertiesSolid: ShowcaseScreenStageProperties,
    ): (valueSolid: string) => void {
      return (valueSolid): void => {
        if (isPhotoSizeSolid(valueSolid)) {
          propertiesSolid.setPhotoSize(valueSolid);
        }
      };
    },
  createCatalogLayoutChangeHandlerSolid =
    function createCatalogLayoutChangeHandlerSolid(
      propertiesSolid: ShowcaseScreenStageProperties,
    ): (valueSolid: string) => void {
      return (valueSolid): void => {
        if (isCatalogLayoutSolid(valueSolid)) {
          propertiesSolid.setCatalogLayout(valueSolid);
        }
      };
    },
  createFocusFirstCardHandlerSolid = function createFocusFirstCardHandlerSolid(
    propertiesSolid: ShowcaseScreenStageProperties,
  ): () => void {
    return (): void => {
      propertiesSolid.focusCardAt(0);
    };
  },
  createOpenPresentationHandlerSolid =
    function createOpenPresentationHandlerSolid(
      propertiesSolid: ShowcaseScreenStageProperties,
    ): () => void {
      return (): void => {
        propertiesSolid.preview.openPresentation();
      };
    },
  stageFilterDataPropertiesSolid = function stageFilterDataPropertiesSolid(
    propertiesSolid: ShowcaseScreenStageProperties,
  ): Pick<FilterRailProperties, FilterDataKeys> {
    const isSlideshowReadySolid =
      propertiesSolid.preview.presentationNotes.length > 0;
    return {
      cardFilter: propertiesSolid.cardFilter,
      catalogLayout: propertiesSolid.catalogLayout,
      levelTotals: propertiesSolid.view.levelTotals,
      meterAria: propertiesSolid.view.meterAria,
      ownedPercent: propertiesSolid.view.ownedPercent,
      photoSize: propertiesSolid.photoSize,
      slideshowReady: isSlideshowReadySolid,
      slideshowTitle: slideshowTitleForSolid(isSlideshowReadySolid),
    };
  },
  stageFilterHandlerPropertiesSolid =
    function stageFilterHandlerPropertiesSolid(
      propertiesSolid: ShowcaseScreenStageProperties,
    ): Pick<FilterRailProperties, FilterHandlerKeys> {
      return {
        onChangeCardFilter: propertiesSolid.setCardFilter,
        onChangeCatalogLayout:
          createCatalogLayoutChangeHandlerSolid(propertiesSolid),
        onChangePhotoSize: createPhotoSizeChangeHandlerSolid(propertiesSolid),
        onFocusFirstCard: createFocusFirstCardHandlerSolid(propertiesSolid),
        onOpenPresentation: createOpenPresentationHandlerSolid(propertiesSolid),
      };
    },
  stageCanvasDataPropertiesSolid = function stageCanvasDataPropertiesSolid(
    propertiesSolid: ShowcaseScreenStageProperties,
    gridPropertiesSolid: GridProperties,
  ): Pick<CanvasProperties, CanvasDataKeys> {
    return {
      activeFilter: propertiesSolid.view.activeFilter,
      displayNode: propertiesSolid.view.displayNode,
      displayPath: propertiesSolid.view.displayPath,
      filterEmpty: propertiesSolid.view.filterEmpty,
      filteredDisplayChildren: propertiesSolid.view.filteredDisplayChildren,
      gridProps: gridPropertiesSolid,
      isRootExpanded: propertiesSolid.view.isRootExpanded,
      nodes: propertiesSolid.nodes,
      showEmpty: propertiesSolid.nodes.length === 0,
      showcaseName: propertiesSolid.showcaseName,
    };
  },
  showcaseScreenStagePropertiesSolid = {
    stageCanvasDataProperties: stageCanvasDataPropertiesSolid,
    stageFilterDataProperties: stageFilterDataPropertiesSolid,
    stageFilterHandlerProperties: stageFilterHandlerPropertiesSolid,
  };

export default showcaseScreenStagePropertiesSolid;
