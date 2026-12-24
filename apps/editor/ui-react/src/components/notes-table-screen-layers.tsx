import type { JSX } from "react";
import NotesTableLayers from "./notes-table-layers";
import type NotesTableScreenProperties from "./notes-table-screen.types";
import notesTableScreenLayersPropertiesModule from "./notes-table-screen-layers-properties";

const { buildLayersProperties } = notesTableScreenLayersPropertiesModule,
  NotesTableScreenLayers = function NotesTableScreenLayers(
    properties: Readonly<NotesTableScreenProperties>,
  ): JSX.Element {
    return <NotesTableLayers {...buildLayersProperties(properties)} />;
  };

export default NotesTableScreenLayers;
