import { describe, expect, test } from "vitest";
import archiveFilesModule from "../../src/lib/archive-files";

const {
    exportedPath,
    formatFileSize,
    formatOperationLabel,
    getDroppedArchiveFile,
    isArchiveFile,
  } = archiveFilesModule,
  KILOBYTE_BYTES = 1024,
  MEGABYTE_BYTES = KILOBYTE_BYTES * KILOBYTE_BYTES,
  SUB_KILOBYTE_SAMPLE_BYTES = 512,
  TWO_KILOBYTE_SAMPLE_BYTES = 2 * KILOBYTE_BYTES,
  LARGE_KILOBYTE_COUNT = 900,
  LARGE_KILOBYTE_SAMPLE_BYTES = LARGE_KILOBYTE_COUNT * KILOBYTE_BYTES,
  MEGABYTE_SAMPLE_COUNT = 1.5,
  ONE_AND_HALF_MEGABYTE_SAMPLE_BYTES = MEGABYTE_BYTES * MEGABYTE_SAMPLE_COUNT,
  file = function file(name: string, type = ""): File {
    return new File(["data"], name, { type });
  },
  dropEvent = function dropEvent(
    files: File[],
  ): Parameters<typeof getDroppedArchiveFile>[0] {
    return {
      dataTransfer: { files },
    } as unknown as Parameters<typeof getDroppedArchiveFile>[0];
  };

describe("isArchiveFile", () => {
  test("accepts a zip by MIME type or by extension, in any case", () => {
    expect.hasAssertions();
    expect(isArchiveFile(file("archive", "application/zip"))).toBe(true);
    expect(isArchiveFile(file("archive.zip"))).toBe(true);
    expect(isArchiveFile(file("ARCHIVE.ZIP"))).toBe(true);
  });

  test("rejects other files and a missing file", () => {
    expect.hasAssertions();
    expect(isArchiveFile(file("archive.rar", "application/vnd.rar"))).toBe(
      false,
    );
    expect(isArchiveFile(file("notes.txt", "text/plain"))).toBe(false);
    expect(isArchiveFile(undefined)).toBe(false);
    expect(isArchiveFile(undefined)).toBe(false);
  });
});

describe("getDroppedArchiveFile", () => {
  test("takes the first archive in the drop", () => {
    expect.hasAssertions();

    const dropped = file("archive.zip"),
      drop = dropEvent([file("photo.png", "image/png"), dropped]);

    expect(getDroppedArchiveFile(drop)).toBe(dropped);
  });

  test("returns undefined when the drop holds no archive", () => {
    expect.hasAssertions();

    const nonArchiveDrop = dropEvent([file("photo.png")]),
      emptyDrop = dropEvent([]);

    expect(getDroppedArchiveFile(nonArchiveDrop)).toBeUndefined();
    expect(getDroppedArchiveFile(emptyDrop)).toBeUndefined();
  });
});

describe("formatOperationLabel", () => {
  test("reads a server operation as words", () => {
    expect.hasAssertions();
    expect(formatOperationLabel("import_archive")).toBe("import archive");
    expect(formatOperationLabel("idle")).toBe("idle");
  });

  test("falls back to idle for an empty operation", () => {
    expect.hasAssertions();
    expect(formatOperationLabel("")).toBe("idle");
  });
});

describe("formatFileSize", () => {
  test("reads whole kilobytes under a megabyte, with a 1 KB floor", () => {
    expect.hasAssertions();
    expect(formatFileSize(SUB_KILOBYTE_SAMPLE_BYTES)).toBe("1 KB");
    expect(formatFileSize(TWO_KILOBYTE_SAMPLE_BYTES)).toBe("2 KB");
    expect(formatFileSize(LARGE_KILOBYTE_SAMPLE_BYTES)).toBe("900 KB");
  });

  test("reads megabytes to one decimal", () => {
    expect.hasAssertions();
    expect(formatFileSize(MEGABYTE_BYTES)).toBe("1.0 MB");
    expect(formatFileSize(ONE_AND_HALF_MEGABYTE_SAMPLE_BYTES)).toBe("1.5 MB");
  });

  test("has no label for a missing or impossible size", () => {
    expect.hasAssertions();
    expect(formatFileSize(undefined)).toBe("");
    expect(formatFileSize(undefined)).toBe("");
    expect(formatFileSize(-1)).toBe("");
    expect(formatFileSize(Number.NaN)).toBe("");
  });
});

describe("exportedPath", () => {
  test("reports the saved path when there is one and an empty string otherwise", () => {
    expect.hasAssertions();
    expect(
      exportedPath({
        filename: "archive.zip",
        omittedShowcases: [],
        path: "/downloads/archive.zip",
      }),
    ).toBe("/downloads/archive.zip");
    expect(
      exportedPath({ filename: "archive.zip", omittedShowcases: [] }),
    ).toBe("");
  });
});
