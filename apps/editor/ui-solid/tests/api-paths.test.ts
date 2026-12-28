/* oxlint-disable eslint/max-lines-per-function, vitest/max-expects -- Path branch cases assert each base and query together. */
import { describe, expect, test } from "vitest";
import apiPathsModule from "../src/lib/api-paths";

const { fieldsQuery, notesBasePath, tagsBasePath } = apiPathsModule,
  COLLECTION_ID = 4,
  FRACTIONAL_ID = 1.5;

describe("api paths", () => {
  test("builds optional projected field queries", () => {
    expect.hasAssertions();

    expect(fieldsQuery()).toBe("");
    expect(fieldsQuery([])).toBe("");
    expect(fieldsQuery(["id", "", "name"])).toBe("?fields=id,name");
  });

  test("prefers collection-scoped bases only for integer ids", () => {
    expect.hasAssertions();

    expect(notesBasePath()).toBe("/api/notes");
    expect(notesBasePath(COLLECTION_ID)).toBe(
      `/api/collections/${COLLECTION_ID}/notes`,
    );
    expect(notesBasePath(FRACTIONAL_ID)).toBe("/api/notes");
    expect(tagsBasePath()).toBe("/api/tags");
    expect(tagsBasePath(COLLECTION_ID)).toBe(
      `/api/collections/${COLLECTION_ID}/tags`,
    );
    expect(tagsBasePath(FRACTIONAL_ID)).toBe("/api/tags");
  });
});
