"use no memo";

import type { JSX } from "react";
import ShowcaseCanvas from "./showcase-canvas";
import ShowcaseFilterRail from "./showcase-filter-rail";
import ShowcaseScreenHeader from "./showcase-screen-header";
import type ShowcaseScreenStageTypes from "./showcase-screen-stage-types";
import ShowcaseStatus from "./showcase-status";
import showcaseScreenStageHeaderProperties from "./showcase-screen-stage-header-properties";
import showcaseScreenStageProperties from "./showcase-screen-stage-properties";
import useShowcaseStagePropertiesModule from "./use-showcase-stage-properties";

type ShowcaseScreenStageProperties =
  ShowcaseScreenStageTypes["ShowcaseScreenStageProperties"];

interface StagePartProperties {
  readonly properties: ShowcaseScreenStageProperties;
}

const {
    stageHeaderDataProperties,
    stageHeaderHandlerProperties,
    stageStatusProperties,
  } = showcaseScreenStageHeaderProperties,
  {
    stageCanvasDataProperties,
    stageFilterDataProperties,
    stageFilterHandlerProperties,
  } = showcaseScreenStageProperties,
  { useShowcaseStageProperties } = useShowcaseStagePropertiesModule,
  StageHeader = function StageHeader({
    properties,
  }: StagePartProperties): JSX.Element {
    return (
      <ShowcaseScreenHeader
        {...stageHeaderDataProperties(properties)}
        {...stageHeaderHandlerProperties(properties)}
      />
    );
  },
  StageStatus = function StageStatus({
    properties,
  }: StagePartProperties): JSX.Element {
    return <ShowcaseStatus {...stageStatusProperties(properties)} />;
  },
  StageFilterRail = function StageFilterRail({
    properties,
  }: StagePartProperties): JSX.Element {
    return (
      <ShowcaseFilterRail
        {...stageFilterDataProperties(properties)}
        {...stageFilterHandlerProperties(properties)}
      />
    );
  },
  StageCanvas = function StageCanvas({
    properties,
  }: StagePartProperties): JSX.Element {
    const stage = useShowcaseStageProperties(properties);
    return (
      <ShowcaseCanvas
        {...stageCanvasDataProperties(properties, stage.gridProperties)}
        {...stage.canvasHandlers}
      />
    );
  },
  showcaseScreenStagePartsModule = {
    StageCanvas,
    StageFilterRail,
    StageHeader,
    StageStatus,
  };

export default showcaseScreenStagePartsModule;
