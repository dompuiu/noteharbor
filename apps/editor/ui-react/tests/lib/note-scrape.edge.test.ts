import { describe, expect, test } from "vitest";
import noteScrapeModule from "../../src/lib/note-scrape";

const { mapScrapedFields } = noteScrapeModule;

describe("noteScrape edge cases", () => {
  test("the PCGS grade mapping handles missing, non-numeric, and PPQ values", () => {
    expect.hasAssertions();
    expect(
      mapScrapedFields({}, "https://www.pcgs.com/banknotes/cert/1"),
    ).not.toHaveProperty("grade");
    expect(
      mapScrapedFields(
        { grade: "AU Details" },
        "https://www.pcgs.com/banknotes/cert/1",
      ).grade,
    ).toBe("AU Details");
    expect(
      mapScrapedFields(
        { grade: "65", grade_desc: "PPQ" },
        "https://www.pcgs.com/banknotes/cert/1",
      ).grade,
    ).toBe("65 PPQ");
  });
});

describe("noteScrape edge cases part 2", () => {
  test("issue dates fall back to year and then date fields", () => {
    expect.hasAssertions();
    expect(
      mapScrapedFields({ year: "1877" }, "https://example.com").issue_date,
    ).toBe("1877");
    expect(
      mapScrapedFields({ date: "1877-01-01" }, "https://example.com")
        .issue_date,
    ).toBe("1877-01-01");
  });
});
