import collectionsModule from "./api-collections";
import showcasesModule from "./api-showcases";

const apiModule = { ...collectionsModule, ...showcasesModule };

export default apiModule;
