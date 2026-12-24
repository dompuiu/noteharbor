import type { ComponentProps, JSX } from "react";
import NotesTableBody from "./notes-table-body";
import type NotesTableScreenProperties from "./notes-table-screen.types";
import notesTableScreenModelsModule from "./notes-table-screen-models";
import notesTableScreenTableModelModule from "./notes-table-screen-table-model";
import useTableDragScroll from "../lib/use-table-drag-scroll";

type BodyProperties = ComponentProps<typeof NotesTableBody>;

type BodyModelProperties = Pick<
  BodyProperties,
  "bulk" | "container" | "heading" | "move" | "panels"
>;
type BodyStateProperties = Pick<
  BodyProperties,
  | "actionError"
  | "collectionsError"
  | "handlers"
  | "inert"
  | "localToastRef"
  | "showLocalToastHost"
  | "table"
>;

const { bulkModelFor, containerModelFor, headingModelFor, panelsModelFor } =
    notesTableScreenModelsModule,
  { moveModelFor, tableModelFor } = notesTableScreenTableModelModule,
  buildBodyModelProperties = function buildBodyModelProperties(
    properties: Readonly<NotesTableScreenProperties>,
  ): BodyModelProperties {
    return {
      bulk: bulkModelFor(properties),
      container: containerModelFor(properties),
      heading: headingModelFor(properties),
      move: moveModelFor(properties),
      panels: panelsModelFor(properties),
    };
  },
  buildBodyStateProperties = function buildBodyStateProperties(
    properties: Readonly<NotesTableScreenProperties>,
    autoScrollTableShell: ReturnType<typeof useTableDragScroll>,
  ): BodyStateProperties {
    return {
      actionError: properties.data.actionError,
      collectionsError: properties.collectionsError,
      handlers: properties.rowState.rowHandlers,
      inert:
        properties.interactions.editorOverlayOpen ||
        properties.interactions.slideshowOpen,
      localToastRef: properties.data.localToastRef,
      showLocalToastHost: !properties.data.shellToastRef,
      table: tableModelFor(properties, autoScrollTableShell),
    };
  },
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
        {...buildBodyModelProperties(properties)}
        {...buildBodyStateProperties(properties, autoScrollTableShell)}
      />
    );
  };

export default NotesTableScreenBody;
