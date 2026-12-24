import type { ComponentProps, JSX } from "react";
import notesTableLayersPartsModule from "./notes-table-layers-parts";

// The two overlay layers above the table (the slideshow and the Note editor)
// Plus the header's floating thumbnail preview and the confirmation dialog.

type NotesTableLayersProperties = ComponentProps<
  typeof notesTableLayersPartsModule.FloatingThumbPreview
>;

const { FloatingThumbPreview, NoteEditorOverlaySection, SlideshowOverlay } =
    notesTableLayersPartsModule,
  NotesTableLayers = function NotesTableLayers(
    properties: NotesTableLayersProperties,
  ): JSX.Element {
    return (
      <>
        {properties.confirmDialog}
        <FloatingThumbPreview {...properties} />
        <SlideshowOverlay {...properties} />
        <NoteEditorOverlaySection {...properties} />
      </>
    );
  };

export default NotesTableLayers;
