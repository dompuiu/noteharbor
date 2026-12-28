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
  ] as const,
  noteFieldsModule = { allNotesListFields };

export default noteFieldsModule;
