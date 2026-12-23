import type { JSX } from "react";
import NotesTableBody from "./notes-table-body";
import type NotesTableScreenProperties from "./notes-table-screen.types";
import notesTableScreenModelsModule from "./notes-table-screen-models";
import notesTableScreenTableModelModule from "./notes-table-screen-table-model";
import useTableDragScroll from "../lib/use-table-drag-scroll";

const { bulkModelFor, containerModelFor, headingModelFor, panelsModelFor } =
    notesTableScreenModelsModule,
  { moveModelFor, tableModelFor } = notesTableScreenTableModelModule,
  NotesTableScreenBody = function NotesTableScreenBody(
    properties: Readonly<NotesTableScreenProperties>,
  ): JSX.Element {
    const autoScrollTableShell = useTableDragScroll({
      dragStateRef: properties.data.dragStateRef,
      tableScrollRef: properties.controller.tableScrollRef,
      tableShellRef: properties.data.tableShellRef,
    });

    return (
      <NotesTableBody
        actionError={properties.data.actionError}
        bulk={bulkModelFor(properties)}
        collectionsError={properties.collectionsError}
        container={containerModelFor(properties)}
        handlers={properties.rowState.rowHandlers}
        heading={headingModelFor(properties)}
        inert={
          properties.interactions.editorOverlayOpen ||
          properties.interactions.slideshowOpen
        }
        localToastRef={properties.data.localToastRef}
        move={moveModelFor(properties)}
        panels={panelsModelFor(properties)}
        showLocalToastHost={!properties.data.shellToastRef}
        table={tableModelFor(properties, autoScrollTableShell)}
      />
    );
  };

export default NotesTableScreenBody;
