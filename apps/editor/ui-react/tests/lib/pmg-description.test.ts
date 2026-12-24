import { describe, expect, test } from "vitest";
import extractPmgDescriptionFields from "../../src/lib/pmg-description";

describe("extractPmgDescriptionFields", () => {
  test("keeps thousands separators in the denomination", () => {
    expect.hasAssertions();
    expect(
      extractPmgDescriptionFields(
        "Romania, Banca Nationala, 500,000 Lei 2000-04 - Wmk: A. Vlaicu",
      ),
    ).toStrictEqual({ denomination: "500,000 Lei", issueDate: "2000-04" });
  });
});

describe("extractPmgDescriptionFields part 2", () => {
  test("parses plain denominations and years", () => {
    expect.hasAssertions();
    expect(extractPmgDescriptionFields("China, 1 Yuan 1936")).toStrictEqual({
      denomination: "1 Yuan",
      issueDate: "1936",
    });
    expect(
      extractPmgDescriptionFields("Romania, Banca Nationala, 500 Lei 2000"),
    ).toStrictEqual({ denomination: "500 Lei", issueDate: "2000" });
  });
});

describe("extractPmgDescriptionFields part 3", () => {
  test("parses ND dates and strips SPECIMEN", () => {
    expect.hasAssertions();
    expect(
      extractPmgDescriptionFields("Germany, Reichsbank, 100 Mark ND (1935)"),
    ).toStrictEqual({ denomination: "100 Mark", issueDate: "1935" });
    expect(
      extractPmgDescriptionFields('Turkey, 1000 Lire "SPECIMEN" 1970'),
    ).toStrictEqual({ denomination: "1000 Lire", issueDate: "1970" });
  });

  test("parses denominations with a trailing sheet qualifier", () => {
    expect.hasAssertions();
    expect(
      extractPmgDescriptionFields(
        "Romania, Banca Nationala, 10,000 Lei 2000 - Sheet of 4",
      ),
    ).toStrictEqual({ denomination: "10,000 Lei", issueDate: "2000" });
  });
});

describe("extractPmgDescriptionFields part 4", () => {
  test("parses denominations with a trailing catalog reference", () => {
    expect.hasAssertions();
    expect(
      extractPmgDescriptionFields(
        "Romania / Russian Occupation WWII, 500 Lei SB445 1944",
      ),
    ).toStrictEqual({ denomination: "500 Lei", issueDate: "1944" });
    expect(
      extractPmgDescriptionFields(
        "Romania, Banca Nationala, 1000 Lei P-98 1998",
      ),
    ).toStrictEqual({ denomination: "1000 Lei", issueDate: "1998" });
  });
});

describe("extractPmgDescriptionFields part 5", () => {
  test("parses a denomination with an unlisted Pick number and a trailing qualifier", () => {
    expect.hasAssertions();
    expect(
      extractPmgDescriptionFields(
        "Romania / Foreign Exchange Certificate, 0.10 Lei Pick Unlisted ND (ca. 1970s) - Navrom",
      ),
    ).toStrictEqual({ denomination: "0.10 Lei", issueDate: "ca. 1970s" });
  });

  test("parses a centi denomination with an unlisted Pick number and a trailing qualifier", () => {
    expect.hasAssertions();
    expect(
      extractPmgDescriptionFields(
        "Romania / Foreign Exchange Certificate, 10 Centi Pick Unlisted    ND (ca. 1970s) - Navrom",
      ),
    ).toStrictEqual({ denomination: "10 Centi", issueDate: "ca. 1970s" });
  });
});

describe("extractPmgDescriptionFields part 6", () => {
  test("keeps a spaced date range instead of treating it as a qualifier", () => {
    expect.hasAssertions();
    expect(
      extractPmgDescriptionFields(
        "Romania, Banca Nationala, 500 Lei 1944 - 1945",
      ),
    ).toStrictEqual({ denomination: "500 Lei", issueDate: "1944-1945" });
  });

  test("parses denominations with a trailing printer qualifier", () => {
    expect.hasAssertions();
    expect(
      extractPmgDescriptionFields(
        'Romania, Banca Nationala "Commemorative", 5000 Lei 1940 - Printer: BWC',
      ),
    ).toStrictEqual({ denomination: "5000 Lei", issueDate: "1940" });
  });
});

describe("extractPmgDescriptionFields part 7", () => {
  test("returns empty fields for blank input", () => {
    expect.hasAssertions();
    expect(extractPmgDescriptionFields("")).toStrictEqual({});
    expect(extractPmgDescriptionFields()).toStrictEqual({});
  });
});
