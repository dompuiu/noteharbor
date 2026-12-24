import type AllNotesTableTypes from "./all-notes-table.types";
import AllNotesTableView from "./all-notes-table-view";
import type { JSX } from "react";
import useAllNotesTableController from "./all-notes-table-controller";

const AllNotesTable = function AllNotesTable(
  properties: AllNotesTableTypes["AllNotesTableProperties"],
): JSX.Element {
  const controller = useAllNotesTableController(properties);
  return <AllNotesTableView controller={controller} />;
};

export default AllNotesTable;
