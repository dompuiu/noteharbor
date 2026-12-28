import collectionsModule from "./api-collections";
import notesModule from "./api-notes";
import showcasesModule from "./api-showcases";

const apiModule = { ...collectionsModule, ...notesModule, ...showcasesModule };

export default apiModule;
