import archiveModule from "./api-archive";
import categoriesModule from "./api-categories";
import collectionsModule from "./api-collections";
import notesModule from "./api-notes";
import scrapeModule from "./api-scrape";
import showcasesModule from "./api-showcases";

const apiModule = {
  ...archiveModule,
  ...categoriesModule,
  ...collectionsModule,
  ...notesModule,
  ...scrapeModule,
  ...showcasesModule,
};

export default apiModule;
