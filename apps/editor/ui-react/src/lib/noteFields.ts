// The two list projections the screens ask for. The server builds its SELECT
// From the requested names, so a field listed here is the only kind of note
// Data that travels with a list. Both lists keep the full image array (the
// Table paints a thumbnail from it and the showcase picker previews from it);
// The scraped payload never travels with either.

// The All notes table paints these columns, sorts on `display_order`, and its
// Slideshow reads watermark. The note text stays behind too: the slideshow
// Fetches the full note when a row is opened.
const allNotesListFields = [
    "id",
    "collection_id",
    "display_order",
    "catalog_number",
    "denomination",
    "issue_date",
    "grading_company",
    "grade",
    "watermark",
    "serial",
    "url",
    "images",
    "updated_at",
    "tags",
  ],
  // The showcase picker paints a card per note: image, label, description and
  // Tags, and filters/sorts on the same fields the Table's filter bar offers. It
  // Never reads the scraped payload.
  showcasePickerFields = [
    "id",
    "collection_id",
    "display_order",
    "catalog_number",
    "denomination",
    "issue_date",
    "grading_company",
    "grade",
    "serial",
    "owned",
    "images",
    "updated_at",
    "notes",
    "tags",
  ],
  noteFieldsModule = {
    allNotesListFields,
    showcasePickerFields,
  };

export default noteFieldsModule;
