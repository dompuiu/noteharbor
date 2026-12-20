import { textValue } from "./text";
// Reads the catalog number out of PMG's note reference. PMG lists the note
// As the region code followed by the catalog number ("ROMM8" is Romanian
// M8, "ROM112a1" is Romanian 112a1), so the region has to come off before
// The catalog number is returned; a catalog prefix or a digit after the
// Suffix letter would otherwise be dropped.
const extractCatalogNumberFromPmNote = function extractCatalogNumberFromPmNote(
  noteValue: unknown,
  regionValue?: unknown,
): string | undefined {
  const normalized = textValue(noteValue ?? "").trim();
  if (!normalized) {
    return undefined;
  }

  {
    const region = textValue(regionValue ?? "").trim();
    if (region && normalized.toUpperCase().startsWith(region.toUpperCase())) {
      const catalogNumber = normalized.slice(region.length).trim();
      if (catalogNumber) {
        return catalogNumber;
      }
    }
  }

  // Pages without a region keep the historical digit-run read.
  {
    const compact = normalized.replaceAll(/[\s_-]+/g, ""),
      match = /(\d+[A-Za-z]*)/.exec(compact);
    if (match) {
      return match[1];
    }
    return undefined;
  }
};

export { extractCatalogNumberFromPmNote };
