import type AllNotesScreenTypes from "../lib/all-notes-screen-types";
import type { JSX } from "@solidjs/web";
import NotesTableView from "./notes-table-view";
import allNotesTableControllerModule from "./all-notes-table-controller";
import allNotesTablePropertiesModule from "./all-notes-table-properties";
import { merge } from "solid-js";

type Rows = AllNotesScreenTypes["AllNotesRowsProperties"];
type TableBaseProperties = ReturnType<typeof createStaticProperties> &
  ReturnType<typeof createModelProperties> &
  ReturnType<typeof createDataProperties> &
  ReturnType<typeof createConditionProperties> &
  ReturnType<typeof createNoteProperties> &
  ReturnType<typeof createColumnDataProperties>;
type TableDisplayProperties = ReturnType<typeof createEmptyContentProperty> &
  ReturnType<typeof createFooterStatusProperty> &
  ReturnType<typeof createFooterVisibilityProperties> &
  ReturnType<typeof createRailStartProperty> &
  ReturnType<typeof createSortProperties> &
  ReturnType<typeof createTableProperties>;

const { useAllNotesTableController } = allNotesTableControllerModule,
  {
    createColumnDataProperties,
    createConditionProperties,
    createDataProperties,
    createEmptyContentProperty,
    createFooterStatusProperty,
    createFooterVisibilityProperties,
    createModelProperties,
    createNoteProperties,
    createRailStartProperty,
    createSortProperties,
    createStaticProperties,
    createTableProperties,
  } = allNotesTablePropertiesModule,
  createTableBaseProperties = function createTableBaseProperties(
    arguments_: Readonly<{
      readonly model: ReturnType<typeof useAllNotesTableController>;
      readonly properties: Rows;
    }>,
  ): TableBaseProperties {
    return merge(
      createStaticProperties(),
      createModelProperties(arguments_),
      createDataProperties(arguments_),
      createConditionProperties(arguments_),
      createNoteProperties(arguments_),
      createColumnDataProperties(arguments_),
    );
  },
  createTableDisplayProperties = function createTableDisplayProperties(
    arguments_: Readonly<{
      readonly model: ReturnType<typeof useAllNotesTableController>;
      readonly properties: Rows;
    }>,
  ): TableDisplayProperties {
    return merge(
      createEmptyContentProperty(arguments_),
      createFooterStatusProperty(arguments_),
      createFooterVisibilityProperties(arguments_),
      createRailStartProperty(arguments_),
      createSortProperties(arguments_),
      createTableProperties(arguments_),
    );
  },
  AllNotesTable = function AllNotesTable(properties: Rows): JSX.Element {
    const model = useAllNotesTableController(properties),
      arguments_ = { model, properties },
      viewProperties = merge(
        createTableBaseProperties(arguments_),
        createTableDisplayProperties(arguments_),
      );
    return <NotesTableView {...viewProperties} />;
  };

export default AllNotesTable;
