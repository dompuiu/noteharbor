"use no memo";

import type { JSX } from "react";
import type ShowcaseScreenStageTypes from "./showcase-screen-stage-types";
import showcaseScreenStagePartsModule from "./showcase-screen-stage-parts";

type ShowcaseScreenStageProperties =
  ShowcaseScreenStageTypes["ShowcaseScreenStageProperties"];

const { StageCanvas, StageFilterRail, StageHeader, StageStatus } =
    showcaseScreenStagePartsModule,
  ShowcaseScreenStage = function ShowcaseScreenStage(
    properties: ShowcaseScreenStageProperties,
  ): JSX.Element {
    return (
      <div
        className="screen-body"
        inert={properties.noteEditor.editingNote !== undefined}
      >
        <StageHeader properties={properties} />
        <StageStatus properties={properties} />
        {properties.loadError === "" && (
          <StageFilterRail properties={properties} />
        )}
        {!properties.loading && properties.loadError === "" && (
          <StageCanvas properties={properties} />
        )}
      </div>
    );
  };

export default ShowcaseScreenStage;
