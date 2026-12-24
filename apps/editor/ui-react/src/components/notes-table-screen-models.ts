import notesTableScreenHeadingModelModule from "./notes-table-screen-heading-model";
import notesTableScreenModelPartsModule from "./notes-table-screen-models-parts";

const { headingModelFor } = notesTableScreenHeadingModelModule,
  { bulkModelFor, containerModelFor, panelsModelFor } =
    notesTableScreenModelPartsModule,
  notesTableScreenModelsModule = {
    bulkModelFor,
    containerModelFor,
    headingModelFor,
    panelsModelFor,
  };

export default notesTableScreenModelsModule;
