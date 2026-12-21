import textValue from "./text";
// The Catalog-family rule (CONTEXT.md): a base number and an optional single
// Trailing letter. `22` matches `22`, `22a`, `22b`, and `22s`, but never `220`
// Or `221` — the trailing character must be a letter, not a digit. A base made
// Only of letters is a prefix instead: `M` matches `M`, `M1`, `M2`, `M10`,
// `M1a`, and `MA`, because the digit is part of the number rather than a longer
// Base. Matching is case-insensitive. An empty query matches everything.
const normalizedCatalogText = function normalizedCatalogText(
    value: unknown,
  ): string {
    return textValue(value ?? "")
      .trim()
      .toUpperCase();
  },
  doesMatchNormalizedCatalogFamily = function doesMatchNormalizedCatalogFamily(
    catalog: string,
    base: string,
  ): boolean {
    if (catalog === base) {
      return true;
    }

    if (/^[A-Z]+$/.test(base)) {
      return catalog.startsWith(base);
    }

    return (
      catalog.length === base.length + 1 &&
      catalog.startsWith(base) &&
      /[A-Z]/.test(catalog.slice(-1))
    );
  },
  doesMatchCatalogForBase = function doesMatchCatalogForBase(
    catalogNumber: unknown,
    base: string,
  ): boolean {
    const catalog = normalizedCatalogText(catalogNumber);

    if (!catalog) {
      return false;
    }

    return doesMatchNormalizedCatalogFamily(catalog, base);
  },
  doesMatchCatalogFamily = function doesMatchCatalogFamily(
    catalogNumber: unknown,
    query: unknown,
  ): boolean {
    const base = normalizedCatalogText(query);

    if (!base) {
      return true;
    }

    return doesMatchCatalogForBase(catalogNumber, base);
  };

export default doesMatchCatalogFamily;
