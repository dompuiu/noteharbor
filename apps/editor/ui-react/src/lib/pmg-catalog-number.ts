import textValue from "./text";

// Reads the catalog number out of PMG's note reference. PMG lists the note
// As the region code followed by the catalog number ("ROMM8" is Romanian
// M8, "ROM112a1" is Romanian 112a1), so the region has to come off before
// The catalog number is returned; a catalog prefix or a digit after the
// Suffix letter would otherwise be dropped.
const catalogNumberWithoutRegion = function catalogNumberWithoutRegion(
    normalized: string,
    regionValue?: unknown,
  ): string | undefined {
    const region = textValue(regionValue ?? "").trim();
    if (!region || !normalized.toUpperCase().startsWith(region.toUpperCase())) {
      return undefined;
    }

    {
      const catalogNumber = normalized.slice(region.length).trim();
      if (!catalogNumber) {
        return undefined;
      }

      return catalogNumber;
    }
  },
  catalogNumberFromDigitRun = function catalogNumberFromDigitRun(
    normalized: string,
  ): string | undefined {
    const compact = normalized.replaceAll(/[\s_-]+/g, ""),
      match = /(?<catalogNumber>\d+[A-Za-z]*)/.exec(compact);
    if (!match) {
      return undefined;
    }
    return match[1];
  },
  extractCatalogNumberFromPmNote = function extractCatalogNumberFromPmNote(
    noteValue: unknown,
    regionValue?: unknown,
  ): string | undefined {
    const normalized = textValue(noteValue ?? "").trim();
    if (!normalized) {
      return undefined;
    }

    return (
      catalogNumberWithoutRegion(normalized, regionValue) ??
      catalogNumberFromDigitRun(normalized)
    );
  };

export default extractCatalogNumberFromPmNote;
