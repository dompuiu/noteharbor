"use no memo";

import type { JSX } from "react";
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
