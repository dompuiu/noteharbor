import type { ComponentProps } from "react";
import type DomainTypes from "../types/domain";
import type ShowcaseCanvas from "./showcase-canvas";
import type ShowcaseFilterRail from "./showcase-filter-rail";
import type ShowcaseScreenStageTypes from "./showcase-screen-stage-types";
import catalogLayoutModule from "../lib/catalog-layout";
import photoSizeModule from "../lib/photo-size";
import showcaseScreenHelpersModule from "./showcase-screen-helpers";
import showcaseScreenStageGridModule from "./showcase-screen-stage-grid";

type ShowcaseScreenStageProperties =
  ShowcaseScreenStageTypes["ShowcaseScreenStageProperties"];
type FilterRailProperties = ComponentProps<typeof ShowcaseFilterRail>;
type CanvasProperties = ComponentProps<typeof ShowcaseCanvas>;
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
type CanvasHandlerKeys =
  | "onMoveCategory"
  | "onNavigate"
  | "onOpenAddCategory"
  | "onRename"
  | "onShowAllCards";

const { isCatalogLayout } = catalogLayoutModule,
  { isPhotoSize } = photoSizeModule,
  { slideshowTitleFor } = showcaseScreenHelpersModule,
  { stageGridProperties } = showcaseScreenStageGridModule,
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
  createShowAllCardsHandler = function createShowAllCardsHandler(
    properties: ShowcaseScreenStageProperties,
  ): () => void {
    return (): void => {
      properties.setCardFilter("all");
    };
  },
  createMoveCategoryHandler = function createMoveCategoryHandler(
    properties: ShowcaseScreenStageProperties,
  ): (node: DomainTypes.ShowcaseNode, direction: number) => void {
    return (node, direction): void => {
      void properties.actions.handleMoveCategory(node, direction);
    };
  },
  stageCanvasDataProperties = function stageCanvasDataProperties(
    properties: ShowcaseScreenStageProperties,
  ): Pick<CanvasProperties, CanvasDataKeys> {
    return {
      activeFilter: properties.view.activeFilter,
      displayNode: properties.view.displayNode,
      displayPath: properties.view.displayPath,
      filterEmpty: properties.view.filterEmpty,
      filteredDisplayChildren: properties.view.filteredDisplayChildren,
      gridProps: stageGridProperties(properties),
      isRootExpanded: properties.view.isRootExpanded,
      nodes: properties.nodes,
      showEmpty: properties.nodes.length === 0,
      showcaseName: properties.showcaseName,
    };
  },
  stageCanvasHandlerProperties = function stageCanvasHandlerProperties(
    properties: ShowcaseScreenStageProperties,
  ): Pick<CanvasProperties, CanvasHandlerKeys> {
    return {
      onMoveCategory: createMoveCategoryHandler(properties),
      onNavigate: properties.view.navigateTo,
      onOpenAddCategory: properties.dialogs.openAddCategory,
      onRename: properties.dialogs.openRename,
      onShowAllCards: createShowAllCardsHandler(properties),
    };
  },
  showcaseScreenStageProperties = {
    stageCanvasDataProperties,
    stageCanvasHandlerProperties,
    stageFilterDataProperties,
    stageFilterHandlerProperties,
  };

export default showcaseScreenStageProperties;
