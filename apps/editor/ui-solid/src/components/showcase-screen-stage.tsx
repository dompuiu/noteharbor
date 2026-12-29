/* oxlint-disable eslint/sort-imports, typescript/prefer-readonly-parameter-types -- The showcase-screen-stage module keeps the ported React structure and co-located handlers. */
import { Show } from "solid-js";
import type { JSX } from "@solidjs/web";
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
        class="screen-body"
        inert={properties.noteEditor.editingNote !== undefined}
      >
        <StageHeader properties={properties} />
        <StageStatus properties={properties} />
        <Show when={properties.loadError === ""}>
          <StageFilterRail properties={properties} />
        </Show>
        <Show when={!properties.loading && properties.loadError === ""}>
          <StageCanvas properties={properties} />
        </Show>
      </div>
    );
  };

export default ShowcaseScreenStage;
