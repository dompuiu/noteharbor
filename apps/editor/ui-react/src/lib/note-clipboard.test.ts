import { afterEach, describe, expect, test, vi } from "vitest";
import type { Note } from "../types/domain";
import fixturesModule from "../test/fixtures";
import noteClipboardModule from "./note-clipboard";

let {
    copyTextToClipboard,
    formatNoteAsTsvRow,
    parseNoteDetailsFromClipboardText,
    readTextFromClipboard,
  } = noteClipboardModule,
  { makeNote } = fixturesModule;

const TAGS_CELL_INDEX = 8,
  originalExecCommandDescriptor = Object.getOwnPropertyDescriptor(
    document,
    "execCommand",
  ),
  setClipboard = function setClipboard(value: Partial<Clipboard> | undefined) {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value,
    });
  },
  setupFallbackClipboard = function setupFallbackClipboard() {
    const execCommand = vi.fn(() => true);
    Object.defineProperty(document, "execCommand", {
      configurable: true,
      value: execCommand,
    });
    setClipboard(undefined);
    {
      const appendChild = vi.spyOn(document.body, "appendChild"),
        removeChild = vi.spyOn(document.body, "removeChild");
      return { appendChild, execCommand, removeChild };
    }
  },
  registerTestHooks = function registerTestHooks(): void {
    afterEach(() => {
      setClipboard(undefined);
      if (originalExecCommandDescriptor) {
        Object.defineProperty(
          document,
          "execCommand",
          originalExecCommandDescriptor,
        );
      } else {
        delete (document as unknown as { execCommand?: unknown }).execCommand;
      }
      vi.restoreAllMocks();
    });
  };

describe("formatNoteAsTsvRow", () => {
  registerTestHooks();

  test("joins fields with tabs and flattens whitespace", () => {
    expect.hasAssertions();

    const row = formatNoteAsTsvRow(
      makeNote({
        catalog_number: "",
        denomination: "  20\tlei ",
        grade: "",
        grading_company: "",
        issue_date: "1877\n",
        notes: "line one\r\nline two",
        serial: "",
        tags: [
          { id: 1, name: "silver" },
          { id: 2, name: "rare" },
        ],
        url: "",
        watermark: "",
      }),
    );

    expect(row).toBe(
      [
        "20 lei",
        "1877",
        "",
        "",
        "",
        "",
        "",
        "",
        "silver, rare",
        "line one line two",
      ].join("\t"),
    );
  });

  test("normalizes mixed tag shapes and skips empty ones", () => {
    expect.hasAssertions();

    const row = formatNoteAsTsvRow(
        makeNote({
          tags: [
            "plain",
            undefined,
            { id: 3, name: "named" },
            { id: 4 },
            { id: 5, name: undefined },
          ] as unknown as Note["tags"],
        }),
      ),
      tagsCell = row.split("\t")[TAGS_CELL_INDEX];

    expect(tagsCell).toBe("plain, named");
  });

  test("writes an empty tags cell when the value is not an array", () => {
    expect.hasAssertions();

    const row = formatNoteAsTsvRow(
      makeNote({
        tags: "silver" as unknown as Note["tags"],
      }),
    );

    expect(row.split("\t")[TAGS_CELL_INDEX]).toBe("");
  });
});

describe("parseNoteDetailsFromClipboardText", () => {
  registerTestHooks();

  test("parses a single tab-separated row and trims fields", () => {
    expect.hasAssertions();

    const parsed = parseNoteDetailsFromClipboardText(
      " 20 lei \t1877\tFr. 1\tPMG\t65\t\t123\turl\tone, two , ,three\t note \r\n",
    );

    expect(parsed).toStrictEqual({
      catalog_number: "Fr. 1",
      denomination: "20 lei",
      grade: "65",
      grading_company: "PMG",
      issue_date: "1877",
      notes: "note",
      serial: "123",
      tags: ["one", "two", "three"],
      url: "url",
      watermark: "",
    });
  });

  test("rejects empty, multi-line, and wrong-width text", () => {
    expect.hasAssertions();
    expect(() => parseNoteDetailsFromClipboardText("")).toThrow(
      "expected format",
    );
    expect(() => parseNoteDetailsFromClipboardText(undefined)).toThrow(
      "expected format",
    );
    expect(() => parseNoteDetailsFromClipboardText("a\nb")).toThrow(
      "expected format",
    );
    expect(() => parseNoteDetailsFromClipboardText("a\tb")).toThrow(
      "expected format",
    );
  });

  test("parses an empty tags cell as an empty list", () => {
    expect.hasAssertions();

    const parsed = parseNoteDetailsFromClipboardText("\t\t\t\t\t\t\t\t\t");

    expect(parsed.tags).toStrictEqual([]);
  });
});

describe("clipboard helpers", () => {
  registerTestHooks();

  test("copyTextToClipboard uses the async clipboard when available", async () => {
    expect.hasAssertions();

    const writeText = vi.fn(async () => {});
    setClipboard({ writeText });

    await copyTextToClipboard("hello");

    expect(writeText).toHaveBeenCalledWith("hello");
  });

  test("copyTextToClipboard falls back to a hidden textarea and execCommand", async () => {
    expect.hasAssertions();

    const copySetup = setupFallbackClipboard();

    await copyTextToClipboard("fallback text");

    expect(copySetup.appendChild).toHaveBeenCalled();

    {
      const textArea = copySetup.appendChild.mock
        .calls[0][0] as HTMLTextAreaElement;

      expect(textArea.value).toBe("fallback text");
      expect(textArea.getAttribute("readonly")).toBe("");
      expect(textArea.style.left).toBe("-9999px");
      expect(copySetup.execCommand).toHaveBeenCalledWith("copy");
    }
  });

  test("copyTextToClipboard removes the hidden textarea after copying", async () => {
    expect.hasAssertions();

    const copySetup = setupFallbackClipboard();

    await copyTextToClipboard("fallback text");

    {
      const textArea = copySetup.appendChild.mock
        .calls[0][0] as HTMLTextAreaElement;

      expect(copySetup.removeChild).toHaveBeenCalledWith(textArea);
    }
  });

  test("readTextFromClipboard reads when supported and throws otherwise", async () => {
    expect.hasAssertions();

    const readText = vi.fn(async () => "clip");
    setClipboard({ readText });

    await expect(readTextFromClipboard()).resolves.toBe("clip");

    setClipboard(undefined);

    await expect(readTextFromClipboard()).rejects.toThrow(
      "Clipboard read is not supported.",
    );
  });
});
