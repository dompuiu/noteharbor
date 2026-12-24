import collectionPositionFieldsViewModule from "./collection-position-fields-view";
import noteFormModule from "../lib/note-form";

const { needsPositionReference } = noteFormModule,
  { CollectionPositionFields } = collectionPositionFieldsViewModule,
  collectionPositionFieldsModule = {
    CollectionPositionFields,
    needsPositionReference,
  };

export default collectionPositionFieldsModule;
