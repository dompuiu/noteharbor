/* oxlint-disable eslint/capitalized-comments, typescript/prefer-readonly-parameter-types, unicorn-js/no-adjacent-block-comments -- The showcase-screen-overlays module keeps the ported React structure and co-located handlers. */
/* Solid port mirrors the React showcase source for behavior parity; jscpd skips the marked cross-app duplicate blocks. */
/* jscpd:ignore-start */
import type { JSX } from "@solidjs/web";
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
/* jscpd:ignore-end */
