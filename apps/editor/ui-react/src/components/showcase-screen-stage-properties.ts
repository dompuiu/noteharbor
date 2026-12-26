import type { ComponentProps } from "react";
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

const { isCatalogLayout } = catalogLayoutModule,
  { isPhotoSize } = photoSizeModule,
  { slideshowTitleFor } = showcaseScreenHelpersModule,
  createPhotoSizeChangeHandler = function createPhotoSizeChangeHandler(
    properties: ShowcaseScreenStageProperties,
  ): (value: string) => void {
    return (value): void => {
      if (isPhotoSize(value)) {
        properties.setPhotoSize(value);
      }
    };
  },
  createCatalogLayoutChangeHandler = function createCatalogLayoutChangeHandler(
    properties: ShowcaseScreenStageProperties,
  ): (value: string) => void {
    return (value): void => {
      if (isCatalogLayout(value)) {
        properties.setCatalogLayout(value);
      }
    };
  },
  createFocusFirstCardHandler = function createFocusFirstCardHandler(
    properties: ShowcaseScreenStageProperties,
  ): () => void {
    return (): void => {
      properties.focusCardAt(0);
    };
  },
  createOpenPresentationHandler = function createOpenPresentationHandler(
    properties: ShowcaseScreenStageProperties,
  ): () => void {
    return (): void => {
      properties.preview.openPresentation();
    };
  },
  stageFilterDataProperties = function stageFilterDataProperties(
    properties: ShowcaseScreenStageProperties,
  ): Pick<FilterRailProperties, FilterDataKeys> {
    const isSlideshowReady = properties.preview.presentationNotes.length > 0;
    return {
      cardFilter: properties.cardFilter,
      catalogLayout: properties.catalogLayout,
      levelTotals: properties.view.levelTotals,
      meterAria: properties.view.meterAria,
      ownedPercent: properties.view.ownedPercent,
      photoSize: properties.photoSize,
      slideshowReady: isSlideshowReady,
      slideshowTitle: slideshowTitleFor(isSlideshowReady),
    };
  },
  stageFilterHandlerProperties = function stageFilterHandlerProperties(
    properties: ShowcaseScreenStageProperties,
  ): Pick<FilterRailProperties, FilterHandlerKeys> {
    return {
      onChangeCardFilter: properties.setCardFilter,
      onChangeCatalogLayout: createCatalogLayoutChangeHandler(properties),
      onChangePhotoSize: createPhotoSizeChangeHandler(properties),
      onFocusFirstCard: createFocusFirstCardHandler(properties),
      onOpenPresentation: createOpenPresentationHandler(properties),
    };
  },
  stageCanvasDataProperties = function stageCanvasDataProperties(
    properties: ShowcaseScreenStageProperties,
    gridProperties: GridProperties,
  ): Pick<CanvasProperties, CanvasDataKeys> {
    return {
      activeFilter: properties.view.activeFilter,
      displayNode: properties.view.displayNode,
      displayPath: properties.view.displayPath,
      filterEmpty: properties.view.filterEmpty,
      filteredDisplayChildren: properties.view.filteredDisplayChildren,
      gridProps: gridProperties,
      isRootExpanded: properties.view.isRootExpanded,
      nodes: properties.nodes,
      showEmpty: properties.nodes.length === 0,
      showcaseName: properties.showcaseName,
    };
  },
  showcaseScreenStageProperties = {
    stageCanvasDataProperties,
    stageFilterDataProperties,
    stageFilterHandlerProperties,
  };

export default showcaseScreenStageProperties;
