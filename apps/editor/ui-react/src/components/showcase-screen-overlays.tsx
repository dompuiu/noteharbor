"use no memo";

import type { JSX } from "react";
import type ShowcaseScreenOverlaysTypes from "./showcase-screen-overlays-types";
import showcaseScreenOverlaysPartsModule from "./showcase-screen-overlays-parts";

type ShowcaseScreenOverlaysProperties =
  ShowcaseScreenOverlaysTypes["ShowcaseScreenOverlaysProperties"];

// Every full-screen layer above the canvas: the slideshow, the shared Note
// Editor, the shortcut sheet, the Compare tray, the Image popover and the
// Confirmation dialog.
const {
    NoteEditorSlot,
    PreviewImageSlot,
    ShortcutsHelpSlot,
    SiblingTraySlot,
    SlideshowSlot,
  } = showcaseScreenOverlaysPartsModule,
  ShowcaseScreenOverlays = function ShowcaseScreenOverlays(
    properties: ShowcaseScreenOverlaysProperties,
  ): JSX.Element {
    return (
      <>
        <SlideshowSlot properties={properties} />
        <NoteEditorSlot properties={properties} />
        <ShortcutsHelpSlot properties={properties} />
        <SiblingTraySlot properties={properties} />
        <PreviewImageSlot properties={properties} />
        {properties.confirmDialog}
      </>
    );
  };

export default ShowcaseScreenOverlays;
