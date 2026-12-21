import { describe, expect, test } from "vitest";
import catalogLayoutModule from "../../src/lib/catalog-layout";

const { DEFAULT_CATALOG_LAYOUT, normalizeCatalogLayout } = catalogLayoutModule;

describe("the catalog layout preference", () => {
  test("defaults to the Library label and rejects unknown values", () => {
    expect.hasAssertions();
    expect(DEFAULT_CATALOG_LAYOUT).toBe("labels");
    expect(normalizeCatalogLayout(undefined)).toBe("labels");
    expect(normalizeCatalogLayout("gallery")).toBe("labels");
    expect(normalizeCatalogLayout("rail")).toBe("rail");
  });
});
