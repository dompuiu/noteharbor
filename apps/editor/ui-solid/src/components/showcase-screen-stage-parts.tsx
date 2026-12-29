/* oxlint-disable typescript/prefer-readonly-parameter-types -- The showcase-screen-stage-parts module keeps the ported React structure and co-located handlers. */
import type { JSX } from "@solidjs/web";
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
    stageHeaderDataProperties: stageHeaderDataPropertiesSolid,
    stageHeaderHandlerProperties: stageHeaderHandlerPropertiesSolid,
    stageStatusProperties: stageStatusPropertiesSolid,
  } = showcaseScreenStageHeaderProperties,
  {
    stageCanvasDataProperties: stageCanvasDataPropertiesSolid,
    stageFilterDataProperties: stageFilterDataPropertiesSolid,
    stageFilterHandlerProperties: stageFilterHandlerPropertiesSolid,
  } = showcaseScreenStageProperties,
  { useShowcaseStageProperties } = useShowcaseStagePropertiesModule,
  StageHeader = function StageHeader(
    propertiesSolid: StagePartProperties,
  ): JSX.Element {
    return (
      <ShowcaseScreenHeader
        {...stageHeaderDataPropertiesSolid(propertiesSolid.properties)}
        {...stageHeaderHandlerPropertiesSolid(propertiesSolid.properties)}
      />
    );
  },
  StageStatus = function StageStatus(
    propertiesSolid: StagePartProperties,
  ): JSX.Element {
    return (
      <ShowcaseStatus
        {...stageStatusPropertiesSolid(propertiesSolid.properties)}
      />
    );
  },
  StageFilterRail = function StageFilterRail(
    propertiesSolid: StagePartProperties,
  ): JSX.Element {
    return (
      <ShowcaseFilterRail
        {...stageFilterDataPropertiesSolid(propertiesSolid.properties)}
        {...stageFilterHandlerPropertiesSolid(propertiesSolid.properties)}
      />
    );
  },
  StageCanvas = function StageCanvas(
    propertiesSolid: StagePartProperties,
  ): JSX.Element {
    // oxlint-disable-next-line solid/reactivity -- The hook receives the reactive properties object and returns stage getters.
    const stageSolid = useShowcaseStageProperties(propertiesSolid.properties);
    return (
      <ShowcaseCanvas
        {...stageCanvasDataPropertiesSolid(
          propertiesSolid.properties,
          stageSolid.gridProperties,
        )}
        {...stageSolid.canvasHandlers}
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
