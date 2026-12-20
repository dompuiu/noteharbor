import { textValue } from "./text";
// The Catalog-family rule (CONTEXT.md): a base number and an optional single
// trailing letter. `22` matches `22`, `22a`, `22b`, and `22s`, but never `220`
// or `221` — the trailing character must be a letter, not a digit. A base made
// only of letters is a prefix instead: `M` matches `M`, `M1`, `M2`, `M10`,
// `M1a`, and `MA`, because the digit is part of the number rather than a longer
// base. Matching is case-insensitive. An empty query matches everything.
function matchesCatalogFamily(catalogNumber: unknown, query: unknown): boolean {
  const base = textValue(query ?? "")
    .trim()
    .toUpperCase();

  if (!base) {
    return true;
  }

  {
    const catalog = textValue(catalogNumber ?? "")
      .trim()
      .toUpperCase();

    if (!catalog) {
      return false;
    }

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
  }
}

export { matchesCatalogFamily };
