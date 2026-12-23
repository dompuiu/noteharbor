import type NotesTableProperties from "./notes-table.types";
import type useNotesTableController from "./notes-table-controller-hook";
import type useNotesTableData from "./notes-table-data-hook";
import type useNotesTableInteractions from "./notes-table-interactions-hook";
import type useNotesTableRowState from "./notes-table-row-hook";
import type useNotesTableUiState from "./notes-table-ui-hook";

export default interface NotesTableScreenProperties extends NotesTableProperties {
  readonly controller: Readonly<ReturnType<typeof useNotesTableController>>;
  readonly data: Readonly<ReturnType<typeof useNotesTableData>>;
  readonly interactions: Readonly<ReturnType<typeof useNotesTableInteractions>>;
  readonly rowState: Readonly<ReturnType<typeof useNotesTableRowState>>;
  readonly ui: Readonly<ReturnType<typeof useNotesTableUiState>>;
}
