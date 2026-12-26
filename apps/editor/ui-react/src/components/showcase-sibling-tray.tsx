"use no memo";

import type { JSX } from "react";
import type ShowcaseSiblingTrayTypes from "./showcase-sibling-tray-types";
import SiblingTraySurface from "./showcase-sibling-tray-parts";
import showcaseSiblingTrayStateModule from "./showcase-sibling-tray-state";

type ShowcaseSiblingTrayProperties =
  ShowcaseSiblingTrayTypes["ShowcaseSiblingTrayProperties"];

const { useSiblingTrayModel } = showcaseSiblingTrayStateModule,
  // The Compare tray: a bottom sheet with the current Note pinned on the left
  // And its siblings in a filmstrip. It fetches its own fresh list when it opens
  // (the tree's count can be stale), marks siblings already presented by another
  // Note card in this Showcase, and replaces the pinned Note in place through the
  // Showcase screen. A pinned Note and a sibling share one card anatomy; only the
  // Pinned state and the select action differ. Sibling photos open the shared
  // Image popover over the sibling set; the current Note's photo keeps the
  // Showcase preview.
  ShowcaseSiblingTray = function ShowcaseSiblingTray(
    properties: ShowcaseSiblingTrayProperties,
  ): JSX.Element | undefined {
    const model = useSiblingTrayModel(properties);
    return <SiblingTraySurface model={model} />;
  };

export default ShowcaseSiblingTray;
