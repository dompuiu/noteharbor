/* oxlint-disable typescript/prefer-readonly-parameter-types -- The showcase-screen-layers module keeps the ported React structure and co-located handlers. */
import type { JSX } from "@solidjs/web";
import type ShowcaseScreenLayersTypes from "./showcase-screen-layers-types";
import showcaseScreenLayersPartsModule from "./showcase-screen-layers-parts";

type ShowcaseScreenLayersProperties =
  ShowcaseScreenLayersTypes["ShowcaseScreenLayersProperties"];

const {
    ShowcaseDragDockSlot,
    ShowcaseScreenDialogsSlot,
    ShowcaseScreenOverlaysSlot,
  } = showcaseScreenLayersPartsModule,
  ShowcaseScreenLayers = function ShowcaseScreenLayers(
    properties: ShowcaseScreenLayersProperties,
  ): JSX.Element {
    return (
      <>
        <ShowcaseDragDockSlot properties={properties} />
        <ShowcaseScreenDialogsSlot properties={properties} />
        <ShowcaseScreenOverlaysSlot properties={properties} />
      </>
    );
  };

export default ShowcaseScreenLayers;
