import { describe, expect, test } from "vitest";
import showcaseNoteLabelsModule from "../../src/lib/showcase-note-labels";

const {
  formatShowcaseCatalogNumber,
  showcaseNoteDisplayParts,
  showcaseNoteTitleParts,
} = showcaseNoteLabelsModule;

describe("formatShowcaseCatalogNumber", () => {
  test("prefixes a bare number with Pick", () => {
    expect.hasAssertions();
    expect(formatShowcaseCatalogNumber({ value: "17" })).toBe("Pick 17");
  });

  test("keeps the family suffix after the prefix", () => {
    expect.hasAssertions();
    expect(formatShowcaseCatalogNumber({ value: "22a" })).toBe("Pick 22a");
  });

  test("normalizes an existing prefix instead of doubling it", () => {
    expect.hasAssertions();
    expect(formatShowcaseCatalogNumber({ value: "P17" })).toBe("Pick 17");
    expect(formatShowcaseCatalogNumber({ value: "p22a" })).toBe("Pick 22a");
    expect(formatShowcaseCatalogNumber({ value: "Pick 17" })).toBe("Pick 17");
    expect(formatShowcaseCatalogNumber({ value: "Pick17" })).toBe("Pick 17");
  });
});

describe("formatShowcaseCatalogNumber part 2", () => {
  test("trims and drops empty values", () => {
    expect.hasAssertions();
    expect(formatShowcaseCatalogNumber({ value: "  17  " })).toBe("Pick 17");
    expect(formatShowcaseCatalogNumber({ value: "" })).toBe("");
    expect(formatShowcaseCatalogNumber({})).toBe("");
  });
});

describe("formatShowcaseCatalogNumber part 3", () => {
  test("compact shortens the prefix for a small card", () => {
    expect.hasAssertions();
    expect(formatShowcaseCatalogNumber({ compact: true, value: "17" })).toBe(
      "P17",
    );
    expect(formatShowcaseCatalogNumber({ compact: true, value: "22a" })).toBe(
      "P22a",
    );
    expect(
      formatShowcaseCatalogNumber({ compact: true, value: "Pick 22a" }),
    ).toBe("P22a");
    expect(formatShowcaseCatalogNumber({ compact: true, value: "p22a" })).toBe(
      "P22a",
    );
    expect(formatShowcaseCatalogNumber({ compact: true, value: "" })).toBe("");
  });
});

describe("showcaseNoteDisplayParts", () => {
  test("orders denomination, catalog, and date", () => {
    expect.hasAssertions();
    expect(
      showcaseNoteDisplayParts({
        catalog_number: "17",
        denomination: "1 leu",
        issue_date: "1917",
      }),
    ).toStrictEqual(["1 leu", "Pick 17", "1917"]);
  });

  test("omits missing parts", () => {
    expect.hasAssertions();
    expect(
      showcaseNoteDisplayParts({ denomination: "1 leu", issue_date: "1917" }),
    ).toStrictEqual(["1 leu", "1917"]);
  });
});

describe("showcaseNoteTitleParts", () => {
  test("leads with the catalog number, then the date, then the denomination", () => {
    expect.hasAssertions();
    expect(
      showcaseNoteTitleParts({
        catalog_number: "17",
        denomination: "1 Leu",
        issue_date: "03/12/1915",
      }),
    ).toStrictEqual(["Pick 17", "03/12/1915", "1 Leu"]);
  });
});

describe("showcaseNoteTitleParts part 2", () => {
  test("compacts the Pick prefix to P for a small card", () => {
    expect.hasAssertions();
    expect(
      showcaseNoteTitleParts(
        {
          catalog_number: "17",
          denomination: "1 Leu",
          issue_date: "03/12/1915",
        },
        { compact: true },
      ),
    ).toStrictEqual(["P17", "03/12/1915", "1 Leu"]);
  });
});

describe("showcaseNoteTitleParts part 3", () => {
  test("omits missing parts and needs no catalog value", () => {
    expect.hasAssertions();
    expect(
      showcaseNoteTitleParts({ denomination: "1 leu", issue_date: "1917" }),
    ).toStrictEqual(["1917", "1 leu"]);
    expect(showcaseNoteTitleParts({ denomination: "1 leu" })).toStrictEqual([
      "1 leu",
    ]);
  });
});
